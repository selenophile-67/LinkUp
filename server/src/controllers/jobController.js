import mongoose from 'mongoose';
import { Job, JobApplication, Company } from '../models/Career.js';
import { User } from '../models/User.js';
import { SavedItem } from '../models/Misc.js';
import { ApiError, escapeRegex, paginate } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const jobPopulate = [
  { path: 'company', select: 'name slug logo industry size headquarters website followerCount verified' },
  { path: 'recruiter', select: 'name avatar headline username' },
];

const decorateJobs = async (jobs, userId) => {
  if (!userId) return jobs.map((j) => ({ ...j.toObject(), isSaved: false }));
  const saved = await SavedItem.find({ user: userId, itemType: 'job', item: { $in: jobs.map((j) => j._id) } });
  const set = new Set(saved.map((s) => String(s.item)));
  return jobs.map((j) => ({ ...j.toObject(), isSaved: set.has(String(j._id)) }));
};

export const listJobs = async (req, res) => {
  const { q, location, workplace, employmentType, experienceLevel, industry, salaryMin, datePosted, easyApply, company, sort = 'recent' } = req.query;
  const query = { status: 'open' };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    const companyIds = await Company.find({ name: pattern }).select('_id');
    query.$or = [{ title: pattern }, { description: pattern }, { skills: pattern }, { location: pattern }, { company: { $in: companyIds.map((c) => c._id) } }];
  }
  if (location) query.location = new RegExp(escapeRegex(location), 'i');
  if (workplace) query.workplace = workplace;
  if (employmentType) query.employmentType = employmentType;
  if (experienceLevel) query.experienceLevel = experienceLevel;
  if (industry) query.industry = new RegExp(escapeRegex(industry), 'i');
  if (salaryMin) query.salaryMax = { $gte: Number(salaryMin) };
  if (easyApply === 'true') query.easyApply = true;
  if (company) query.company = company;
  if (datePosted && datePosted !== 'any') {
    const days = datePosted === '24h' ? 1 : datePosted === '7d' ? 7 : datePosted === '30d' ? 30 : 0;
    if (days) query.createdAt = { $gte: new Date(Date.now() - days * 86400000) };
  }

  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 10);
  let sortSpec = { createdAt: -1 };
  if (sort === 'salary') sortSpec = { salaryMax: -1 };
  if (sort === 'applicants') sortSpec = { applicantCount: -1 };
  const [jobs, total] = await Promise.all([
    Job.find(query).sort(sortSpec).skip(skip).limit(limit).populate(jobPopulate),
    Job.countDocuments(query),
  ]);
  const data = await decorateJobs(jobs, req.user?._id);
  const filters = {
    workplace: ['On-site', 'Remote', 'Hybrid'],
    employmentType: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'],
    experienceLevel: ['Entry level', 'Associate', 'Mid-Senior level', 'Director', 'Executive'],
  };
  res.json({ success: true, data, meta: { page, total, hasMore: skip + data.length < total, filters } });
};

export const getJob = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid job id');
  const job = await Job.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }, { new: true }).populate(jobPopulate);
  if (!job) throw new ApiError(404, 'Job not found');
  const [isSaved, myApplication, related] = await Promise.all([
    req.user ? SavedItem.exists({ user: req.user._id, itemType: 'job', item: job._id }) : null,
    req.user ? JobApplication.findOne({ job: job._id, applicant: req.user._id }).select('status createdAt history') : null,
    Job.find({ _id: { $ne: job._id }, status: 'open', $or: [{ company: job.company?._id }, { industry: job.industry }] })
      .sort({ createdAt: -1 })
      .limit(4)
      .populate('company', 'name logo slug industry'),
  ]);
  res.json({ success: true, data: { ...job.toObject(), isSaved: Boolean(isSaved), myApplication, relatedJobs: related } });
};

export const trackClick = async (req, res) => {
  await Job.updateOne({ _id: req.params.id }, { $inc: { clickCount: 1 } });
  res.json({ success: true });
};

export const createJob = async (req, res) => {
  if (!['recruiter', 'company_admin', 'admin'].includes(req.user.role)) throw new ApiError(403, 'Only recruiters and company admins can post jobs');
  const companyId = req.body.companyId || req.user.companyId;
  const company = await Company.findById(companyId);
  if (!company) throw new ApiError(404, 'Company not found. Create or join a company first.');
  if (req.user.role !== 'admin' && String(company.admin) !== String(req.user._id)) throw new ApiError(403, 'You can only post jobs for your company');
  const job = await Job.create({
    ...req.body,
    company: company._id,
    recruiter: req.user._id,
    status: req.body.status || 'open',
  });
  const populated = await Job.findById(job._id).populate(jobPopulate);
  res.status(201).json({ success: true, data: populated });
};

export const updateJob = async (req, res) => {
  const job = await Job.findById(req.params.id).populate('company');
  if (!job) throw new ApiError(404, 'Job not found');
  const canEdit = req.user.role === 'admin' || String(job.recruiter) === String(req.user._id) || String(job.company?.admin) === String(req.user._id);
  if (!canEdit) throw new ApiError(403, 'You cannot edit this job');
  const allowed = ['title', 'description', 'responsibilities', 'qualifications', 'skills', 'location', 'workplace', 'employmentType', 'experienceLevel', 'industry', 'salaryMin', 'salaryMax', 'currency', 'easyApply', 'status', 'deadline', 'questions'];
  allowed.forEach((k) => {
    if (req.body[k] !== undefined) job[k] = req.body[k];
  });
  await job.save();
  const populated = await Job.findById(job._id).populate(jobPopulate);
  res.json({ success: true, data: populated });
};

export const deleteJob = async (req, res) => {
  const job = await Job.findById(req.params.id).populate('company');
  if (!job) throw new ApiError(404, 'Job not found');
  const canDelete = req.user.role === 'admin' || String(job.recruiter) === String(req.user._id) || String(job.company?.admin) === String(req.user._id);
  if (!canDelete) throw new ApiError(403, 'You cannot delete this job');
  await JobApplication.deleteMany({ job: job._id });
  await SavedItem.deleteMany({ itemType: 'job', item: job._id });
  await job.deleteOne();
  res.json({ success: true, message: 'Job deleted' });
};

export const applyToJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new ApiError(404, 'Job not found');
  if (job.status !== 'open') throw new ApiError(400, 'This job is no longer accepting applications');
  if (job.deadline && new Date(job.deadline) < new Date()) throw new ApiError(400, 'The application deadline has passed');
  if (String(job.recruiter) === String(req.user._id)) throw new ApiError(400, 'You cannot apply to your own job posting');
  const existing = await JobApplication.findOne({ job: job._id, applicant: req.user._id });
  if (existing) throw new ApiError(409, 'You have already applied to this job');

  const { coverLetter = '', resumeUrl, resumeName, answers = [] } = req.body;
  const finalResume = resumeUrl || req.user.resume?.url;
  if (!finalResume) throw new ApiError(422, 'Attach a resume before applying');
  if (job.questions?.length) {
    const missing = job.questions.filter((q) => q.required && !answers.some((a) => a.question === q.question && a.answer?.trim()));
    if (missing.length) throw new ApiError(422, `Please answer: ${missing[0].question}`);
  }
  const application = await JobApplication.create({
    job: job._id,
    applicant: req.user._id,
    resumeUrl: finalResume,
    resumeName: resumeName || req.user.resume?.name || 'Resume',
    coverLetter,
    answers,
    status: 'Applied',
    history: [{ status: 'Applied' }],
  });
  job.applicantCount += 1;
  await job.save();
  await notify({
    recipient: job.recruiter,
    actor: req.user._id,
    type: 'application_status',
    text: `${req.user.name} applied for ${job.title}`,
    entityType: 'job',
    entityId: job._id,
    link: '/recruiter',
  });
  res.status(201).json({ success: true, data: application });
};

export const myApplications = async (req, res) => {
  const apps = await JobApplication.find({ applicant: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'job', populate: { path: 'company', select: 'name logo slug industry' } });
  res.json({ success: true, data: apps });
};

export const withdrawApplication = async (req, res) => {
  const app = await JobApplication.findOne({ _id: req.params.id, applicant: req.user._id });
  if (!app) throw new ApiError(404, 'Application not found');
  if (['Offered', 'Withdrawn'].includes(app.status)) throw new ApiError(400, `This application is ${app.status.toLowerCase()}`);
  app.status = 'Withdrawn';
  app.history.push({ status: 'Withdrawn' });
  await app.save();
  res.json({ success: true, data: app });
};

const assertJobManager = async (jobId, user) => {
  const job = await Job.findById(jobId).populate('company');
  if (!job) throw new ApiError(404, 'Job not found');
  const canManage = user.role === 'admin' || String(job.recruiter) === String(user._id) || String(job.company?.admin) === String(user._id);
  if (!canManage) throw new ApiError(403, 'You cannot manage applicants for this job');
  return job;
};

export const jobApplicants = async (req, res) => {
  const job = await assertJobManager(req.params.id, req.user);
  const query = { job: job._id };
  if (req.query.status && req.query.status !== 'All') query.status = req.query.status;
  const apps = await JobApplication.find(query)
    .sort({ createdAt: -1 })
    .populate('applicant', 'name avatar headline username location skills experience education email settings.whoCanSeeEmail');
  const counts = await JobApplication.aggregate([{ $match: { job: job._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  res.json({
    success: true,
    data: apps.map((a) => {
      const obj = a.toObject();
      if (obj.applicant?.settings?.whoCanSeeEmail === 'nobody') delete obj.applicant.email;
      return obj;
    }),
    meta: { job: { title: job.title, id: job._id }, counts: Object.fromEntries(counts.map((c) => [c._id, c.count])) },
  });
};

export const updateApplicationStatus = async (req, res) => {
  const app = await JobApplication.findById(req.params.id).populate('job');
  if (!app) throw new ApiError(404, 'Application not found');
  await assertJobManager(app.job._id, req.user);
  const allowed = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Rejected', 'Offered'];
  if (!allowed.includes(req.body.status)) throw new ApiError(400, 'Invalid application status');
  app.status = req.body.status;
  app.history.push({ status: req.body.status, note: req.body.note });
  await app.save();
  await notify({
    recipient: app.applicant,
    actor: req.user._id,
    type: 'application_status',
    text: `Your application for ${app.job.title} moved to ${app.status}`,
    entityType: 'job',
    entityId: app.job._id,
    link: '/jobs/applications',
  });
  res.json({ success: true, data: app });
};

export const recruiterOverview = async (req, res) => {
  const companyIds = req.user.companyId ? [req.user.companyId] : (await Company.find({ admin: req.user._id }).select('_id')).map((c) => c._id);
  const jobQuery = req.user.role === 'admin' ? {} : { $or: [{ recruiter: req.user._id }, { company: { $in: companyIds } }] };
  const jobs = await Job.find(jobQuery).sort({ createdAt: -1 }).populate('company', 'name logo slug');
  const jobIds = jobs.map((j) => j._id);
  const [apps, statusCounts] = await Promise.all([
    JobApplication.find({ job: { $in: jobIds } })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate('applicant', 'name avatar headline username location')
      .populate('job', 'title company'),
    JobApplication.aggregate([{ $match: { job: { $in: jobIds } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const appCounts = await JobApplication.aggregate([
    { $match: { job: { $in: jobIds } } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(appCounts.map((c) => [String(c._id), c.count]));
  const decorated = jobs.map((j) => ({ ...j.toObject(), applicationsCount: countMap.get(String(j._id)) || 0 }));
  const totals = {
    jobs: jobs.length,
    openJobs: jobs.filter((j) => j.status === 'open').length,
    views: jobs.reduce((s, j) => s + (j.viewCount || 0), 0),
    clicks: jobs.reduce((s, j) => s + (j.clickCount || 0), 0),
    applications: statusCounts.reduce((s, c) => s + c.count, 0),
  };
  res.json({
    success: true,
    data: {
      totals,
      jobs: decorated,
      recentApplications: apps,
      statusBreakdown: Object.fromEntries(statusCounts.map((c) => [c._id, c.count])),
      conversionRate: totals.clicks ? Math.round((totals.applications / totals.clicks) * 1000) / 10 : 0,
    },
  });
};

export const jobAnalytics = async (req, res) => {
  const job = await assertJobManager(req.params.id, req.user);
  const apps = await JobApplication.find({ job: job._id }).populate('applicant', 'location industry profileType');
  const breakdown = apps.reduce((acc, a) => {
    acc[a.status] = (acc[a.status] || 0) + 1;
    return acc;
  }, {});
  const locations = apps.reduce((acc, a) => {
    const key = a.applicant?.location || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  res.json({
    success: true,
    data: {
      job: { id: job._id, title: job.title, views: job.viewCount, clicks: job.clickCount, postedAt: job.createdAt },
      applications: apps.length,
      breakdown,
      locations: Object.entries(locations).map(([name, value]) => ({ name, value })),
      conversionRate: job.viewCount ? Math.round((apps.length / job.viewCount) * 1000) / 10 : 0,
    },
  });
};
