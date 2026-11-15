import mongoose from 'mongoose';
import { Post } from '../models/Post.js';
import { Comment, Reaction } from '../models/Post.js';
import { User } from '../models/User.js';
import { Connection, Follow } from '../models/Social.js';
import { SavedItem } from '../models/Misc.js';
import { Report } from '../models/Misc.js';
import { Company } from '../models/Career.js';
import { ApiError, paginate, reactionTotal } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const authorFields = 'name avatar headline username role premium verificationBadge companyId';

const postPopulate = [
  { path: 'author', select: authorFields },
  { path: 'repostOf', populate: { path: 'author', select: authorFields } },
  { path: 'company', select: 'name slug logo' },
  { path: 'group', select: 'name slug' },
  { path: 'job', select: 'title location' },
  { path: 'event', select: 'title startsAt' },
];

const extractHashtags = (content = '') => [...new Set((content.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.slice(1).toLowerCase()))];

const decorate = async (posts, userId) => {
  const ids = posts.map((p) => p._id);
  let reactionMap = new Map();
  let savedSet = new Set();
  if (userId) {
    const [reactions, saved] = await Promise.all([
      Reaction.find({ user: userId, targetType: 'post', target: { $in: ids } }),
      SavedItem.find({ user: userId, itemType: 'post', item: { $in: ids } }),
    ]);
    reactionMap = new Map(reactions.map((r) => [String(r.target), r.type]));
    savedSet = new Set(saved.map((s) => String(s.item)));
  }
  return posts.map((post) => {
    const obj = post.toObject ? post.toObject() : post;
    obj.id = String(obj._id);
    obj.myReaction = reactionMap.get(String(obj._id)) || null;
    obj.isBookmarked = savedSet.has(String(obj._id));
    obj.reactionTotal = Object.values(obj.counts || {}).reduce((a, b) => a + b, 0);
    return obj;
  });
};

const networkContext = async (userId) => {
  if (!userId) return { connections: [], following: [], companies: [] };
  const [conns, follows, companies] = await Promise.all([
    Connection.find({ status: 'accepted', $or: [{ requester: userId }, { recipient: userId }] }).select('requester recipient'),
    Follow.find({ follower: userId }).select('following'),
    Company.find({ followers: userId }).select('_id'),
  ]);
  return {
    connections: conns.map((c) => String(c.requester) === String(userId) ? String(c.recipient) : String(c.requester)),
    following: follows.map((f) => String(f.following)),
    companies: companies.map((c) => String(c._id)),
  };
};

export const getFeed = async (req, res) => {
  const { filter = 'for-you', page = 1, limit = 8 } = req.query;
  const user = req.user;
  const ctx = await networkContext(user?._id);
  const blocked = user?.settings?.blockedUsers?.map(String) || [];
  const visible = {
    isDraft: false,
    $or: [{ visibility: 'public' }, ...(user ? [{ author: user._id }] : []), ...(ctx.connections.length ? [{ author: { $in: ctx.connections } }] : [])],
  };
  if (blocked.length) visible.author = { $nin: blocked };

  if (filter === 'saved') {
    if (!user) return res.json({ success: true, data: [], meta: { page: 1, hasMore: false, total: 0 } });
    const saved = await SavedItem.find({ user: user._id, itemType: 'post' }).sort({ createdAt: -1 }).select('item');
    const ids = saved.map((s) => s.item);
    const posts = await Post.find({ _id: { $in: ids }, isDraft: false }).populate(postPopulate);
    const order = new Map(ids.map((id, i) => [String(id), i]));
    posts.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    const data = await decorate(posts, user._id);
    return res.json({ success: true, data, meta: { page: 1, hasMore: false, total: data.length, filter } });
  }

  if (filter === 'following') {
    if (!user) return res.json({ success: true, data: [], meta: { page: 1, hasMore: false, total: 0 } });
    const authors = [...new Set([...ctx.following, ...ctx.connections])];
    const total = await Post.countDocuments({ ...visible, author: { $in: authors } });
    const { skip, limit: l, page: p } = paginate(req.query, page, limit);
    const posts = await Post.find({ ...visible, author: { $in: authors } }).sort({ createdAt: -1 }).skip(skip).limit(l).populate(postPopulate);
    const data = await decorate(posts, user._id);
    return res.json({ success: true, data, meta: { page: p, hasMore: skip + data.length < total, total, filter } });
  }

  if (filter === 'recent') {
    const { skip, limit: l, page: p } = paginate(req.query, page, limit);
    const total = await Post.countDocuments(visible);
    const posts = await Post.find(visible).sort({ createdAt: -1 }).skip(skip).limit(l).populate(postPopulate);
    const data = await decorate(posts, user?._id);
    return res.json({ success: true, data, meta: { page: p, hasMore: skip + data.length < total, total, filter } });
  }

  // for-you: rank a recent window by relevance, recency, engagement and interests
  const window = await Post.find(visible).sort({ createdAt: -1 }).limit(250).populate(postPopulate);
  const interests = new Set((user?.interests || []).map((i) => i.toLowerCase()));
  const now = Date.now();
  const scored = window.map((post) => {
    const ageHours = (now - new Date(post.createdAt).getTime()) / 3600000;
    const recency = Math.max(0, 144 - ageHours) / 144 * 28;
    const authorId = String(post.author?._id || post.author);
    const isConn = ctx.connections.includes(authorId);
    const isFollowing = ctx.following.includes(authorId);
    const isCompany = post.company && ctx.companies.includes(String(post.company._id));
    const relevance = (isConn ? 26 : 0) + (!isConn && isFollowing ? 14 : 0) + (isCompany ? 8 : 0);
    const engagement = reactionTotal(post.counts) * 1.5 + post.commentCount * 3 + post.shareCount * 4;
    const interestMatch = post.hashtags?.some((h) => interests.has(h)) ? 10 : 0;
    return { post, score: recency + relevance + Math.min(24, engagement) + interestMatch + Math.random() * 2 };
  });
  scored.sort((a, b) => b.score - a.score);
  const { skip, limit: l, page: p } = paginate(req.query, page, limit);
  const data = await decorate(scored.slice(skip, skip + l).map((s) => s.post), user?._id);
  res.json({ success: true, data, meta: { page: p, hasMore: skip + data.length < scored.length, total: scored.length, filter } });
};

export const myDrafts = async (req, res) => {
  const posts = await Post.find({ author: req.user._id, isDraft: true }).sort({ updatedAt: -1 }).populate(postPopulate);
  const data = await decorate(posts, req.user._id);
  res.json({ success: true, data });
};

export const getPost = async (req, res) => {
  const post = await Post.findById(req.params.id).populate(postPopulate);
  if (!post || post.isDraft) throw new ApiError(404, 'Post not found');
  const viewerId = req.user?._id;
  if (viewerId && !post.viewers.some((id) => String(id) === String(viewerId))) {
    post.viewers.push(viewerId);
    post.impressions += 1;
    await post.save();
    await User.updateOne({ _id: post.author?._id || post.author }, { $inc: { 'stats.postImpressions': 1 } });
  } else if (!viewerId) {
    await Post.updateOne({ _id: post._id }, { $inc: { impressions: 1 } });
  }
  const [data] = await decorate([post], viewerId);
  res.json({ success: true, data });
};

export const createPost = async (req, res) => {
  const { content = '', media = [], visibility = 'public', poll, groupId, companyId, taggedUsers = [], isDraft = false, jobId, eventId, postType } = req.body;
  if (!content.trim() && !media.length && !poll?.options?.length && !jobId && !eventId) throw new ApiError(422, 'Write something or attach media to publish a post');
  let author = req.user;
  if (companyId) {
    const company = await Company.findById(companyId);
    if (!company) throw new ApiError(404, 'Company not found');
    const canPost = req.user.role === 'admin' || String(company.admin) === String(req.user._id);
    if (!canPost) throw new ApiError(403, 'Only company administrators can publish as this company');
    if (String(company.admin) === String(req.user._id)) author = req.user;
  }

  if (groupId) {
    const { Group } = await import('../models/Community.js');
    const group = await Group.findById(groupId);
    const member = group?.members.find((m) => String(m.user) === String(req.user._id) && m.status === 'active');
    if (!group || !member) throw new ApiError(403, 'Join this group before posting');
  }

  if (jobId) {
    const { Job } = await import('../models/Career.js');
    const job = await Job.findById(jobId);
    if (!job) throw new ApiError(404, 'Job not found');
    const company = await Company.findById(job.company);
    const allowed = req.user.role === 'admin' || String(job.recruiter) === String(req.user._id) || (company && String(company.admin) === String(req.user._id));
    if (!allowed) throw new ApiError(403, 'Only the recruiter or company admin can share this job');
  }
  if (eventId) {
    const { Event } = await import('../models/Community.js');
    const event = await Event.findById(eventId);
    if (!event) throw new ApiError(404, 'Event not found');
  }

  let mentions = [];
  const usernames = [...new Set((content.match(/@([a-zA-Z0-9_-]+)/g) || []).map((m) => m.slice(1).toLowerCase()))];
  if (usernames.length) {
    const mentioned = await User.find({ username: { $in: usernames } }).select('_id');
    mentions = mentioned.map((u) => u._id);
  }
  if (taggedUsers.length) mentions = [...new Set([...mentions, ...taggedUsers])];

  let type = postType === 'achievement' ? 'achievement' : 'text';
  if (jobId) type = 'job';
  else if (eventId) type = 'event';
  else if (poll?.options?.length) type = 'poll';
  else if (media.some((m) => m.type?.startsWith('video'))) type = 'video';
  else if (media.some((m) => m.type === 'application/pdf' || m.type === 'document')) type = 'document';
  else if (media.length) type = 'image';

  const post = await Post.create({
    author: author._id,
    content,
    type,
    media,
    visibility,
    hashtags: extractHashtags(content),
    mentions,
    poll: poll
      ? {
          question: poll.question || '',
          options: poll.options.map((o) => ({ text: typeof o === 'string' ? o : o.text, votes: [] })),
          endsAt: poll.endsAt ? new Date(poll.endsAt) : new Date(Date.now() + 7 * 86400000),
        }
      : undefined,
    company: companyId || undefined,
    group: groupId || undefined,
    job: jobId || undefined,
    event: eventId || undefined,
    isDraft,
  });

  if (!isDraft) {
    for (const mentionId of mentions) {
      await notify({
        recipient: mentionId,
        actor: req.user._id,
        type: 'mention',
        text: `${req.user.name} mentioned you in a post`,
        entityType: 'post',
        entityId: post._id,
        link: `/post/${post._id}`,
      });
    }
  }
  const populated = await Post.findById(post._id).populate(postPopulate);
  const [data] = await decorate([populated], req.user._id);
  res.status(201).json({ success: true, data });
};

export const updatePost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  if (String(post.author) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only edit your own posts');
  if (req.body.content !== undefined) {
    post.content = req.body.content;
    post.hashtags = extractHashtags(req.body.content);
    post.editedAt = new Date();
  }
  if (req.body.visibility) post.visibility = req.body.visibility;
  if (req.body.isDraft !== undefined) post.isDraft = Boolean(req.body.isDraft);
  await post.save();
  const populated = await Post.findById(post._id).populate(postPopulate);
  const [data] = await decorate([populated], req.user._id);
  res.json({ success: true, data });
};

export const deletePost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  if (String(post.author) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only delete your own posts');
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    Reaction.deleteMany({ targetType: 'post', target: post._id }),
    SavedItem.deleteMany({ itemType: 'post', item: post._id }),
    post.deleteOne(),
  ]);
  res.json({ success: true, message: 'Post deleted' });
};

export const reactToPost = async (req, res) => {
  const { type = 'like' } = req.body;
  const valid = ['like', 'celebrate', 'support', 'love', 'insightful', 'funny'];
  if (!valid.includes(type)) throw new ApiError(400, 'Invalid reaction type');
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  const existing = await Reaction.findOne({ user: req.user._id, targetType: 'post', target: post._id });
  let action;
  if (existing && existing.type === type) {
    await existing.deleteOne();
    post.counts[type] = Math.max(0, (post.counts[type] || 0) - 1);
    action = 'removed';
  } else if (existing) {
    post.counts[existing.type] = Math.max(0, (post.counts[existing.type] || 0) - 1);
    existing.type = type;
    await existing.save();
    post.counts[type] = (post.counts[type] || 0) + 1;
    action = 'changed';
  } else {
    await Reaction.create({ user: req.user._id, targetType: 'post', target: post._id, type });
    post.counts[type] = (post.counts[type] || 0) + 1;
    action = 'added';
  }
  await post.save();
  if (action !== 'removed') {
    await notify({
      recipient: post.author,
      actor: req.user._id,
      type: 'reaction',
      text: `${req.user.name} reacted to your post`,
      entityType: 'post',
      entityId: post._id,
      link: `/post/${post._id}`,
      meta: { reaction: type },
    });
  }
  const total = Object.values(post.counts.toObject ? post.counts.toObject() : post.counts).reduce((a, b) => a + b, 0);
  res.json({ success: true, data: { myReaction: action === 'removed' ? null : type, counts: post.counts, reactionTotal: total } });
};

export const getComments = async (req, res) => {
  const comments = await Comment.find({ post: req.params.id })
    .populate('author', 'name avatar headline username')
    .sort({ createdAt: 1 })
    .limit(300);
  let liked = new Set();
  if (req.user) {
    const reactions = await Reaction.find({ user: req.user._id, targetType: 'comment', target: { $in: comments.map((c) => c._id) } });
    liked = new Set(reactions.map((r) => String(r.target)));
  }
  const data = comments.map((c) => ({ ...c.toObject(), id: String(c._id), liked: liked.has(String(c._id)) }));
  res.json({ success: true, data });
};

export const addComment = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  const { content, parent } = req.body;
  if (!content?.trim()) throw new ApiError(422, 'Comment cannot be empty');
  let parentComment = null;
  if (parent) {
    parentComment = await Comment.findById(parent);
    if (!parentComment) throw new ApiError(404, 'Parent comment not found');
  }
  const comment = await Comment.create({ post: post._id, author: req.user._id, content, parent: parent || undefined });
  post.commentCount += 1;
  await post.save();
  if (parentComment) {
    parentComment.replyCount += 1;
    await parentComment.save();
    await notify({
      recipient: parentComment.author,
      actor: req.user._id,
      type: 'comment_reply',
      text: `${req.user.name} replied to your comment`,
      entityType: 'post',
      entityId: post._id,
      link: `/post/${post._id}`,
    });
  } else {
    await notify({
      recipient: post.author,
      actor: req.user._id,
      type: 'comment',
      text: `${req.user.name} commented on your post`,
      entityType: 'post',
      entityId: post._id,
      link: `/post/${post._id}`,
    });
  }
  await comment.populate('author', 'name avatar headline username');
  res.status(201).json({ success: true, data: { ...comment.toObject(), id: String(comment._id), liked: false } });
};

export const deleteComment = async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw new ApiError(404, 'Comment not found');
  const post = await Post.findById(comment.post);
  const canDelete = String(comment.author) === String(req.user._id) || req.user.role === 'admin' || (post && String(post.author) === String(req.user._id));
  if (!canDelete) throw new ApiError(403, 'You cannot delete this comment');
  const replies = await Comment.countDocuments({ parent: comment._id });
  await Comment.deleteMany({ $or: [{ _id: comment._id }, { parent: comment._id }] });
  if (post) {
    post.commentCount = Math.max(0, post.commentCount - 1 - replies);
    await post.save();
  }
  if (comment.parent) await Comment.updateOne({ _id: comment.parent }, { $inc: { replyCount: -1 } });
  res.json({ success: true, message: 'Comment deleted' });
};

export const reactToComment = async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw new ApiError(404, 'Comment not found');
  const existing = await Reaction.findOne({ user: req.user._id, targetType: 'comment', target: comment._id });
  if (existing) {
    await existing.deleteOne();
    comment.likeCount = Math.max(0, comment.likeCount - 1);
    await comment.save();
    return res.json({ success: true, data: { liked: false, likeCount: comment.likeCount } });
  }
  await Reaction.create({ user: req.user._id, targetType: 'comment', target: comment._id, type: 'like' });
  comment.likeCount += 1;
  await comment.save();
  res.json({ success: true, data: { liked: true, likeCount: comment.likeCount } });
};

export const repost = async (req, res) => {
  const original = await Post.findById(req.params.id);
  if (!original || original.isDraft) throw new ApiError(404, 'Post not found');
  const { commentary = '' } = req.body;
  const post = await Post.create({
    author: req.user._id,
    content: commentary,
    repostOf: original._id,
    visibility: 'public',
    hashtags: extractHashtags(commentary),
  });
  original.shareCount += 1;
  await original.save();
  await notify({
    recipient: original.author,
    actor: req.user._id,
    type: 'repost',
    text: `${req.user.name} reposted your post`,
    entityType: 'post',
    entityId: original._id,
    link: `/post/${original._id}`,
  });
  const populated = await Post.findById(post._id).populate(postPopulate);
  const [data] = await decorate([populated], req.user._id);
  res.status(201).json({ success: true, data });
};

export const sharePost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  const sharedBefore = await SavedItem.exists({ user: req.user._id, itemType: 'post', item: post._id });
  await Post.updateOne({ _id: post._id }, { $inc: { shareCount: 1 } });
  res.json({ success: true, data: { link: `${req.get('origin') || ''}/post/${post._id}`, sharedBefore: Boolean(sharedBefore) } });
};

export const toggleBookmark = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  const existing = await SavedItem.findOne({ user: req.user._id, itemType: 'post', item: post._id });
  if (existing) {
    await existing.deleteOne();
    await User.updateOne({ _id: req.user._id }, { $inc: { savedPostsCount: -1 } });
    return res.json({ success: true, data: { bookmarked: false } });
  }
  await SavedItem.create({ user: req.user._id, itemType: 'post', item: post._id, itemTypeModel: 'Post', collection: req.body.collectionId || undefined });
  await User.updateOne({ _id: req.user._id }, { $inc: { savedPostsCount: 1 } });
  res.json({ success: true, data: { bookmarked: true } });
};

export const votePoll = async (req, res) => {
  const { optionIndex } = req.body;
  const post = await Post.findById(req.params.id);
  if (!post?.poll) throw new ApiError(404, 'Poll not found');
  if (post.poll.endsAt && new Date(post.poll.endsAt) < new Date()) throw new ApiError(400, 'This poll has ended');
  const index = Number(optionIndex);
  if (!post.poll.options[index]) throw new ApiError(400, 'Invalid poll option');
  post.poll.options.forEach((opt) => {
    opt.votes = opt.votes.filter((v) => String(v) !== String(req.user._id));
  });
  post.poll.options[index].votes.push(req.user._id);
  await post.save();
  res.json({ success: true, data: post.poll });
};

export const reportPost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  const report = await Report.create({
    reporter: req.user._id,
    targetType: 'post',
    targetId: post._id,
    reason: req.body.reason || 'Inappropriate content',
    details: req.body.details,
  });
  res.status(201).json({ success: true, message: 'Report submitted for review', data: { id: report._id } });
};

export const trendingHashtags = async (req, res) => {
  const since = new Date(Date.now() - 14 * 86400000);
  const rows = await Post.aggregate([
    { $match: { createdAt: { $gte: since }, isDraft: false } },
    { $unwind: '$hashtags' },
    { $group: { _id: '$hashtags', posts: { $sum: 1 } } },
    { $sort: { posts: -1 } },
    { $limit: 8 },
  ]);
  const fallback = [
    { _id: 'careergrowth', posts: 42 },
    { _id: 'leadership', posts: 31 },
    { _id: 'remotework', posts: 27 },
    { _id: 'productdesign', posts: 18 },
  ];
  const data = rows.length >= 4 ? rows : [...rows, ...fallback.filter((f) => !rows.some((r) => r._id === f._id))].slice(0, 6);
  res.json({ success: true, data: data.map((r) => ({ tag: r._id, posts: r.posts })) });
};

export const userPosts = async (req, res) => {
  const user = await User.findOne({ username: req.params.username });
  if (!user) throw new ApiError(404, 'User not found');
  const limit = Math.min(20, Number(req.query.limit) || 6);
  const posts = await Post.find({ author: user._id, isDraft: false }).sort({ createdAt: -1 }).limit(limit).populate(postPopulate);
  res.json({ success: true, data: await decorate(posts, req.user?._id) });
};
