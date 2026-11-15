import { Company, Job, JobApplication } from '../models/Career.js';
import { User } from '../models/User.js';
import { Post } from '../models/Post.js';
import { ApiError, escapeRegex, paginate, publicUser, slugify } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const canManage = (company, user) => user.role === 'admin' || String(company.admin?._id || company.admin) === String(user._id);

export const listCompanies = async (req, res) => {
  const { q, industry } = req.query;
  const query = { status: 'active' };
  if (q) query.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { industry: new RegExp(escapeRegex(q), 'i') }, { specialties: new RegExp(escapeRegex(q), 'i') }];
  if (industry) query.industry = new RegExp(escapeRegex(industry), 'i');
  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 12);
  const [companies, total] = await Promise.all([
    Company.find(query).sort({ followerCount: -1, createdAt: 1 }).skip(skip).limit(limit),
    Company.countDocuments(query),
  ]);
  const jobCounts = await Job.aggregate([{ $match: { status: 'open', company: { $in: companies.map((c) => c._id) } } }, { $group: { _id: '$company', count: { $sum: 1 } } }]);
  const map = new Map(jobCounts.map((c) => [String(c._id), c.count]));
  const data = companies.map((c) => ({ ...c.toObject(), openJobs: map.get(String(c._id)) || 0, isFollowing: req.user ? c.followers.some((f) => String(f) === String(req.user._id)) : false }));
  res.json({ success: true, data, meta: { page, total, hasMore: skip + data.length < total } });
};

export const getCompany = async (req, res) => {
  const company = await Company.findOne({ slug: req.params.slug }).populate('admin', 'name avatar headline username');
  if (!company) throw new ApiError(404, 'Company not found');
  const [jobs, employees, posts, openJobs] = await Promise.all([
    Job.find({ company: company._id, status: 'open' }).sort({ createdAt: -1 }).limit(8).populate('company', 'name logo slug industry'),
    User.find({ companyId: company._id, status: 'active' }).select('name avatar headline username location industry').limit(12),
    Post.find({ company: company._id, isDraft: false })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate([
        { path: 'author', select: 'name avatar headline username role premium verificationBadge companyId' },
        { path: 'company', select: 'name slug logo' },
        { path: 'group', select: 'name slug' },
        { path: 'job', select: 'title location' },
        { path: 'event', select: 'title startsAt' },
      ]),
    Job.countDocuments({ company: company._id, status: 'open' }),
  ]);
  const reviews = await company.populate('reviews.user', 'name avatar headline username');
  const obj = reviews.toObject();
  obj.isFollowing = req.user ? company.followers.some((f) => String(f) === String(req.user._id)) : false;
  obj.canManage = req.user ? canManage(company, req.user) : false;
  res.json({ success: true, data: { ...obj, jobs, employees, posts, openJobs } });
};

export const createCompany = async (req, res) => {
  if (!['recruiter', 'company_admin', 'admin'].includes(req.user.role)) throw new ApiError(403, 'Only recruiters and company admins can create company pages');
  const { name } = req.body;
  if (!name?.trim()) throw new ApiError(422, 'Company name is required');
  let slug = slugify(name);
  let i = 0;
  while (await Company.exists({ slug })) {
    i += 1;
    slug = `${slugify(name)}-${i + 1}`;
  }
  const company = await Company.create({
    ...req.body,
    name,
    slug,
    admin: req.user._id,
    followers: [req.user._id],
    followerCount: 1,
  });
  req.user.role = 'company_admin';
  req.user.companyId = company._id;
  await req.user.save();
  res.status(201).json({ success: true, data: company });
};

export const updateCompany = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  if (!canManage(company, req.user)) throw new ApiError(403, 'Only company admins can edit this page');
  const allowed = ['name', 'logo', 'cover', 'industry', 'size', 'headquarters', 'website', 'founded', 'description', 'specialties', 'verified'];
  allowed.forEach((k) => {
    if (req.body[k] !== undefined && !(k === 'verified' && req.user.role !== 'admin')) company[k] = req.body[k];
  });
  await company.save();
  res.json({ success: true, data: company });
};

export const followCompany = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  const isFollowing = company.followers.some((f) => String(f) === String(req.user._id));
  if (isFollowing) {
    company.followers = company.followers.filter((f) => String(f) !== String(req.user._id));
    company.followerCount = Math.max(0, company.followerCount - 1);
  } else {
    company.followers.push(req.user._id);
    company.followerCount += 1;
    if (company.admin) {
      await notify({
        recipient: company.admin,
        actor: req.user._id,
        type: 'company_update',
        text: `${req.user.name} started following ${company.name}`,
        entityType: 'company',
        entityId: company._id,
        link: `/companies/${company.slug}`,
      });
    }
  }
  await company.save();
  res.json({ success: true, data: { following: !isFollowing, followerCount: company.followerCount } });
};

export const companyFollowers = async (req, res) => {
  const company = await Company.findById(req.params.id).populate('followers', 'name avatar headline username industry');
  if (!company) throw new ApiError(404, 'Company not found');
  res.json({ success: true, data: company.followers });
};

export const addReview = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  const rating = Number(req.body.rating);
  if (!rating || rating < 1 || rating > 5) throw new ApiError(422, 'Rating must be between 1 and 5');
  const existing = company.reviews.find((r) => String(r.user) === String(req.user._id));
  if (existing) {
    existing.rating = rating;
    existing.title = req.body.title;
    existing.body = req.body.body;
    existing.createdAt = new Date();
  } else {
    company.reviews.push({ user: req.user._id, rating, title: req.body.title, body: req.body.body });
  }
  await company.save();
  const populated = await Company.findById(company._id).populate('reviews.user', 'name avatar headline username');
  res.status(201).json({ success: true, data: populated.reviews, meta: { rating: populated.rating } });
};

export const manageCompany = async (req, res) => {
  const query = req.user.role === 'admin' ? {} : { admin: req.user._id };
  const companies = await Company.find(query);
  res.json({ success: true, data: companies });
};

export const addEmployee = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  if (!canManage(company, req.user)) throw new ApiError(403, 'Only company admins can manage employees');
  const user = await User.findById(req.body.userId);
  if (!user) throw new ApiError(404, 'User not found');
  user.companyId = company._id;
  if (user.role === 'user') user.role = 'recruiter';
  await user.save();
  res.json({ success: true, data: publicUser(user) });
};

export const removeEmployee = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  if (!canManage(company, req.user)) throw new ApiError(403, 'Only company admins can manage employees');
  await User.updateOne({ _id: req.params.userId, companyId: company._id }, { $unset: { companyId: 1 } });
  res.json({ success: true, message: 'Employee removed from the company page' });
};

export const companyAnalytics = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  if (!canManage(company, req.user)) throw new ApiError(403, 'Only company admins can view analytics');
  const [jobs, applications, employees] = await Promise.all([
    Job.find({ company: company._id }),
    JobApplication.countDocuments({ job: { $in: await Job.find({ company: company._id }).select('_id') } }),
    User.countDocuments({ companyId: company._id }),
  ]);
  const views = jobs.reduce((s, j) => s + j.viewCount, 0);
  const clicks = jobs.reduce((s, j) => s + j.clickCount, 0);
  res.json({
    success: true,
    data: {
      followers: company.followerCount,
      jobs: jobs.length,
      openJobs: jobs.filter((j) => j.status === 'open').length,
      applications,
      employees,
      views,
      clicks,
      rating: company.rating,
      reviews: company.reviews.length,
      conversionRate: views ? Math.round((applications / views) * 1000) / 10 : 0,
    },
  });
};
