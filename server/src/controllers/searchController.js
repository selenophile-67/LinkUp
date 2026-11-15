import { User } from '../models/User.js';
import { Post, Reaction } from '../models/Post.js';
import { Company, Job } from '../models/Career.js';
import { Group, Event, Article } from '../models/Community.js';
import { Connection } from '../models/Social.js';
import { escapeRegex } from '../utils/helpers.js';

const rx = (q) => new RegExp(escapeRegex(q), 'i');

const decoratePosts = async (posts, userId) => {
  if (!userId) return posts.map((p) => ({ ...p.toObject(), myReaction: null }));
  const reactions = await Reaction.find({ user: userId, targetType: 'post', target: { $in: posts.map((p) => p._id) } });
  const map = new Map(reactions.map((r) => [String(r.target), r.type]));
  return posts.map((p) => ({ ...p.toObject(), myReaction: map.get(String(p._id)) || null }));
};

export const search = async (req, res) => {
  const q = String(req.query.q || '').trim();
  const type = req.query.type || 'all';
  if (q.length < 2) {
    return res.json({ success: true, data: { people: [], posts: [], companies: [], jobs: [], groups: [], events: [], articles: [], skills: [], q, type }, meta: { total: 0 } });
  }
  const pattern = rx(q);
  const limit = type === 'all' ? 5 : 20;
  const blocked = req.user?.settings?.blockedUsers || [];
  const data = { people: [], posts: [], companies: [], jobs: [], groups: [], events: [], articles: [], skills: [] };
  const jobs = [];

  if (type === 'all' || type === 'people') {
    jobs.push(
      (async () => {
        data.people = await User.find({
          _id: { $nin: [...blocked, ...(req.user ? [req.user._id] : [])] },
          status: 'active',
          $or: [{ name: pattern }, { headline: pattern }, { username: pattern }, { location: pattern }, { skills: { $elemMatch: { name: pattern } } }],
        })
          .select('name avatar headline username location industry skills stats profileType')
          .limit(limit);
        if (data.people.length) await User.updateMany({ _id: { $in: data.people.map((p) => p._id) } }, { $inc: { 'stats.searchAppearances': 1 } });
      })()
    );
  }
  if (type === 'all' || type === 'posts') {
    jobs.push(
      (async () => {
        const posts = await Post.find({ content: pattern, isDraft: false, visibility: 'public' })
          .sort({ createdAt: -1 })
          .limit(limit)
          .populate('author', 'name avatar headline username');
        data.posts = await decoratePosts(posts, req.user?._id);
      })()
    );
  }
  if (type === 'all' || type === 'companies') {
    jobs.push(
      (async () => {
        data.companies = await Company.find({ status: 'active', $or: [{ name: pattern }, { industry: pattern }, { description: pattern }, { specialties: pattern }] })
          .select('name slug logo industry size headquarters followerCount verified description')
          .limit(limit);
      })()
    );
  }
  if (type === 'all' || type === 'jobs') {
    jobs.push(
      (async () => {
        data.jobs = await Job.find({
          status: 'open',
          $or: [{ title: pattern }, { description: pattern }, { skills: pattern }, { location: pattern }],
        })
          .sort({ createdAt: -1 })
          .limit(limit)
          .populate('company', 'name logo slug industry')
          .populate('recruiter', 'name avatar username');
      })()
    );
  }
  if (type === 'all' || type === 'groups') {
    jobs.push(
      (async () => {
        data.groups = await Group.find({ privacy: 'public', $or: [{ name: pattern }, { description: pattern }] })
          .select('name slug cover description members category')
          .limit(limit);
      })()
    );
  }
  if (type === 'all' || type === 'events') {
    jobs.push(
      (async () => {
        data.events = await Event.find({ startsAt: { $gte: new Date() }, $or: [{ title: pattern }, { description: pattern }, { location: pattern }] })
          .sort({ startsAt: 1 })
          .limit(limit)
          .populate('organizer', 'name avatar username')
          .populate('company', 'name logo slug');
      })()
    );
  }
  if (type === 'all' || type === 'articles') {
    jobs.push(
      (async () => {
        data.articles = await Article.find({ status: 'published', $or: [{ title: pattern }, { subtitle: pattern }, { content: pattern }, { tags: pattern }] })
          .sort({ publishedAt: -1 })
          .limit(limit)
          .populate('author', 'name avatar headline username');
      })()
    );
  }
  if (type === 'all' || type === 'skills') {
    jobs.push(
      (async () => {
        const rows = await User.aggregate([
          { $unwind: '$skills' },
          { $match: { 'skills.name': pattern } },
          { $group: { _id: '$skills.name', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: limit },
        ]);
        data.skills = rows.map((r) => ({ name: r._id, count: r.count }));
      })()
    );
  }

  await Promise.all(jobs);
  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  res.json({ success: true, data: { ...data, q, type }, meta: { counts, total } });
};

export const suggestions = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 1) return res.json({ success: true, data: { people: [], companies: [], skills: [], hashtags: [] } });
  const pattern = rx(q);
  const [people, companies, skills, hashtags] = await Promise.all([
    User.find({ status: 'active', $or: [{ name: pattern }, { username: pattern }, { headline: pattern }] })
      .select('name avatar headline username')
      .limit(4),
    Company.find({ status: 'active', name: pattern }).select('name slug logo industry').limit(3),
    User.aggregate([{ $unwind: '$skills' }, { $match: { 'skills.name': pattern } }, { $group: { _id: '$skills.name', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 3 }]),
    Post.aggregate([
      { $match: { isDraft: false } },
      { $unwind: '$hashtags' },
      { $match: { hashtags: pattern } },
      { $group: { _id: '$hashtags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 3 },
    ]),
  ]);
  res.json({
    success: true,
    data: {
      people,
      companies,
      skills: skills.map((s) => ({ name: s._id, count: s.count })),
      hashtags: hashtags.map((h) => ({ tag: h._id, count: h.count })),
    },
  });
};

export const trending = async (req, res) => {
  const since = new Date(Date.now() - 7 * 86400000);
  const [hashtags, companies, articles] = await Promise.all([
    Post.aggregate([{ $match: { createdAt: { $gte: since } } }, { $unwind: '$hashtags' }, { $group: { _id: '$hashtags', posts: { $sum: 1 } } }, { $sort: { posts: -1 } }, { $limit: 6 }]),
    Company.find({ status: 'active' }).sort({ followerCount: -1 }).select('name slug logo industry followerCount').limit(4),
    Article.find({ status: 'published' }).sort({ views: -1 }).select('title slug views readMinutes cover').limit(4),
  ]);
  res.json({ success: true, data: { hashtags: hashtags.map((h) => ({ tag: h._id, posts: h.posts })), companies, articles } });
};

export const peopleAlsoViewed = async (req, res) => {
  const user = await User.findOne({ username: req.params.username });
  if (!user) return res.json({ success: true, data: [] });
  const conns = await Connection.find({ status: 'accepted', $or: [{ requester: user._id }, { recipient: user._id }] }).select('requester recipient').limit(20);
  const ids = conns.map((c) => (String(c.requester) === String(user._id) ? c.recipient : c.requester));
  const people = await User.find({ _id: { $in: ids, $ne: req.user?._id } }).select('name avatar headline username').limit(4);
  res.json({ success: true, data: people });
};
