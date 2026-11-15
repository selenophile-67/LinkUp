import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Post, Comment, Reaction } from '../models/Post.js';
import { Connection } from '../models/Social.js';
import { Company, Job, JobApplication } from '../models/Career.js';
import { Group, Event, Article } from '../models/Community.js';
import { Report, Subscription, AdminLog, SavedItem } from '../models/Misc.js';
import { Notification } from '../models/Notification.js';
import { Conversation, Message } from '../models/Messaging.js';
import { ApiError, escapeRegex, paginate, publicUser } from '../utils/helpers.js';

const log = (admin, action, targetType, targetId, meta = {}) => AdminLog.create({ admin, action, targetType, targetId, meta });

export const overview = async (req, res) => {
  const since7 = new Date(Date.now() - 7 * 86400000);
  const [users, activeUsers, posts, connections, companies, jobs, applications, pendingReports, newUsers, suspended, revenue, recentReports] = await Promise.all([
    User.countDocuments({ status: { $ne: 'deleted' } }),
    User.countDocuments({ lastActiveAt: { $gte: since7 }, status: 'active' }),
    Post.countDocuments({ isDraft: false }),
    Connection.countDocuments({ status: 'accepted' }),
    Company.countDocuments({ status: 'active' }),
    Job.countDocuments({ status: 'open' }),
    JobApplication.countDocuments(),
    Report.countDocuments({ status: 'pending' }),
    User.countDocuments({ createdAt: { $gte: since7 } }),
    User.countDocuments({ status: 'suspended' }),
    Subscription.countDocuments({ plan: 'premium', status: 'active' }),
    Report.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(5).populate('reporter', 'name avatar username'),
  ]);
  const postsByDay = await Post.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 14 * 86400000) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  const usersByDay = await User.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 14 * 86400000) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  res.json({
    success: true,
    data: {
      counts: { users, activeUsers, posts, connections, companies, jobs, applications, pendingReports, newUsers, suspended, premiumSubscribers: revenue },
      postsByDay: postsByDay.map((p) => ({ date: p._id, count: p.count })),
      usersByDay: usersByDay.map((p) => ({ date: p._id, count: p.count })),
      recentReports,
    },
  });
};

export const listUsers = async (req, res) => {
  const { q, role, status = 'all' } = req.query;
  const query = {};
  if (q) query.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }, { username: new RegExp(escapeRegex(q), 'i') }];
  if (role && role !== 'all') query.role = role;
  if (status !== 'all') query.status = status;
  else query.status = { $ne: 'deleted' };
  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 15);
  const [users, total] = await Promise.all([User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(query)]);
  res.json({ success: true, data: users.map(publicUser), meta: { page, total, hasMore: skip + users.length < total } });
};

export const updateUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (String(user._id) === String(req.user._id) && (req.body.status || req.body.role)) throw new ApiError(400, 'You cannot change your own role or status');
  if (req.body.status) {
    if (!['active', 'suspended'].includes(req.body.status)) throw new ApiError(400, 'Invalid status');
    user.status = req.body.status;
    await log(req.user._id, `user.${req.body.status}`, 'user', user._id);
    if (req.body.status === 'suspended') await Notification.create({ recipient: user._id, type: 'system', text: 'Your account has been suspended by an administrator.' });
  }
  if (req.body.role) {
    if (!['user', 'recruiter', 'company_admin', 'admin'].includes(req.body.role)) throw new ApiError(400, 'Invalid role');
    user.role = req.body.role;
    await log(req.user._id, `user.role.${req.body.role}`, 'user', user._id);
  }
  await user.save();
  res.json({ success: true, data: publicUser(user) });
};

export const deleteUser = async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot delete your own admin account');
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  const posts = await Post.find({ author: user._id }).select('_id');
  const postIds = posts.map((p) => p._id);
  await Promise.all([
    Post.deleteMany({ author: user._id }),
    Comment.deleteMany({ $or: [{ author: user._id }, { post: { $in: postIds } }] }),
    Reaction.deleteMany({ $or: [{ user: user._id }, { target: { $in: postIds } }] }),
    Connection.deleteMany({ $or: [{ requester: user._id }, { recipient: user._id }] }),
    SavedItem.deleteMany({ user: user._id }),
    JobApplication.deleteMany({ applicant: user._id }),
    Notification.deleteMany({ recipient: user._id }),
    Message.deleteMany({ sender: user._id }),
    Article.deleteMany({ author: user._id }),
    Company.updateMany({ admin: user._id }, { $unset: { admin: 1 } }),
  ]);
  user.status = 'deleted';
  user.email = `deleted-${user._id}@linkup.invalid`;
  user.username = `deleted-${user._id}`;
  user.name = 'Deleted member';
  user.avatar = '';
  user.headline = '';
  user.about = '';
  user.skills = [];
  user.experience = [];
  user.education = [];
  await user.save();
  await log(req.user._id, 'user.deleted', 'user', user._id);
  res.json({ success: true, message: 'User account and content deleted' });
};

export const listReports = async (req, res) => {
  const query = {};
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;
  const reports = await Report.find(query).sort({ createdAt: -1 }).limit(100).populate('reporter', 'name avatar username').populate('reviewedBy', 'name');
  const populated = await Promise.all(
    reports.map(async (r) => {
      const obj = r.toObject();
      if (r.targetType === 'post') obj.target = await Post.findById(r.targetId).select('content author createdAt').populate('author', 'name username');
      if (r.targetType === 'user') obj.target = await User.findById(r.targetId).select('name username avatar status');
      if (r.targetType === 'comment') obj.target = await Comment.findById(r.targetId).select('content author');
      if (r.targetType === 'company') obj.target = await Company.findById(r.targetId).select('name slug');
      return obj;
    })
  );
  res.json({ success: true, data: populated });
};

export const resolveReport = async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found');
  const { action } = req.body;
  if (!['dismiss', 'remove_content', 'suspend_user', 'resolve'].includes(action)) throw new ApiError(400, 'Invalid moderation action');
  if (action === 'dismiss') report.status = 'dismissed';
  if (action === 'remove_content') {
    report.status = 'actioned';
    if (report.targetType === 'post') await Post.findByIdAndDelete(report.targetId);
    if (report.targetType === 'comment') await Comment.findByIdAndDelete(report.targetId);
    if (report.targetType === 'article') await Article.findByIdAndDelete(report.targetId);
  }
  if (action === 'suspend_user') {
    report.status = 'actioned';
    const userId = report.targetType === 'user' ? report.targetId : (await Post.findById(report.targetId))?.author;
    if (userId) {
      await User.updateOne({ _id: userId }, { status: 'suspended' });
      await Notification.create({ recipient: userId, type: 'system', text: 'Your account has been suspended following a moderation review.' });
    }
  }
  if (action === 'resolve') report.status = 'reviewed';
  report.reviewedBy = req.user._id;
  report.resolutionNote = req.body.note;
  await report.save();
  await log(req.user._id, `report.${action}`, report.targetType, report.targetId, { reportId: report._id });
  res.json({ success: true, data: report });
};

export const adminCompanies = async (req, res) => {
  const companies = await Company.find().sort({ createdAt: -1 }).populate('admin', 'name username email');
  res.json({ success: true, data: companies });
};

export const verifyCompany = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  if (req.body.status && ['active', 'suspended'].includes(req.body.status)) company.status = req.body.status;
  if (req.body.verified !== undefined) company.verified = Boolean(req.body.verified);
  await company.save();
  await log(req.user._id, 'company.updated', 'company', company._id, req.body);
  res.json({ success: true, data: company });
};

export const adminJobs = async (req, res) => {
  const jobs = await Job.find().sort({ createdAt: -1 }).limit(200).populate('company', 'name logo').populate('recruiter', 'name username');
  res.json({ success: true, data: jobs });
};

export const adminUpdateJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new ApiError(404, 'Job not found');
  if (req.body.status && ['open', 'closed', 'draft'].includes(req.body.status)) job.status = req.body.status;
  await job.save();
  await log(req.user._id, `job.${job.status}`, 'job', job._id);
  res.json({ success: true, data: job });
};

export const adminSubscriptions = async (req, res) => {
  const subs = await Subscription.find().sort({ createdAt: -1 }).limit(200).populate('user', 'name email username premium');
  res.json({ success: true, data: subs });
};

export const logs = async (req, res) => {
  const entries = await AdminLog.find().sort({ createdAt: -1 }).limit(100).populate('admin', 'name email');
  res.json({ success: true, data: entries });
};

export const adminStats = async (req, res) => {
  const [groups, events, articles, messages, conversations] = await Promise.all([Group.countDocuments(), Event.countDocuments(), Article.countDocuments(), Message.countDocuments(), Conversation.countDocuments()]);
  res.json({ success: true, data: { groups, events, articles, messages, conversations } });
};
