import { Group, Event } from '../models/Community.js';
import { Post } from '../models/Post.js';
import { ApiError, escapeRegex, paginate, slugify } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const memberSel = 'name avatar headline username';
const membershipOf = (group, userId) => {
  if (!userId) return { isMember: false, status: null, role: null };
  const m = group.members.find((x) => String(x.user._id || x.user) === String(userId));
  return { isMember: m?.status === 'active', status: m?.status || null, role: m?.role || null };
};

export const listGroups = async (req, res) => {
  const { q, mine } = req.query;
  const query = {};
  const and = [];
  if (q) and.push({ $or: [{ name: new RegExp(escapeRegex(q), 'i') }, { description: new RegExp(escapeRegex(q), 'i') }] });
  if (mine === 'true') query['members.user'] = req.user._id;
  else if (req.user) and.push({ $or: [{ privacy: 'public' }, { 'members.user': req.user._id }] });
  else query.privacy = 'public';
  if (and.length) query.$and = and;
  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 12);
  const groups = await Group.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('owner', memberSel);
  const data = groups.map((g) => {
    const obj = g.toObject();
    const active = g.members.filter((m) => m.status === 'active');
    return { ...obj, memberCount: active.length, ...membershipOf(g, req.user?._id) };
  });
  res.json({ success: true, data, meta: { page, hasMore: data.length === limit } });
};

export const getGroup = async (req, res) => {
  const group = await Group.findOne({ slug: req.params.slug }).populate('owner', memberSel).populate('members.user', memberSel);
  if (!group) throw new ApiError(404, 'Group not found');
  const info = membershipOf(group, req.user?._id);
  const isModerator = ['owner', 'admin', 'moderator'].includes(info.role) || req.user?.role === 'admin';
  if (group.privacy === 'private' && !info.isMember && !isModerator) {
    return res.json({ success: true, data: { ...group.toObject(), limited: true, ...info, posts: [] } });
  }
  const posts = await Post.find({ group: group._id, isDraft: false })
    .sort({ pinned: -1, createdAt: -1 })
    .limit(30)
    .populate('author', 'name avatar headline username')
    .populate('repostOf');
  const activeMembers = group.members.filter((m) => m.status === 'active');
  const pendingMembers = isModerator ? group.members.filter((m) => m.status === 'pending') : [];
  res.json({
    success: true,
    data: {
      ...group.toObject(),
      ...info,
      isModerator,
      memberCount: activeMembers.length,
      posts,
      pendingMembers,
    },
  });
};

export const createGroup = async (req, res) => {
  const { name, description, privacy = 'public', rules = [], cover = '', category } = req.body;
  if (!name?.trim() || !description?.trim()) throw new ApiError(422, 'Group name and description are required');
  let slug = slugify(name);
  let i = 0;
  while (await Group.exists({ slug })) {
    i += 1;
    slug = `${slugify(name)}-${i + 1}`;
  }
  const group = await Group.create({
    name,
    slug,
    description,
    privacy,
    rules,
    cover,
    category,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner', status: 'active' }],
  });
  res.status(201).json({ success: true, data: group });
};

export const updateGroup = async (req, res) => {
  const group = await Group.findOne({ slug: req.params.slug });
  if (!group) throw new ApiError(404, 'Group not found');
  const role = membershipOf(group, req.user._id).role;
  if (!['owner', 'admin'].includes(role) && req.user.role !== 'admin') throw new ApiError(403, 'Only group admins can edit this group');
  ['name', 'description', 'privacy', 'rules', 'cover', 'category'].forEach((k) => {
    if (req.body[k] !== undefined) group[k] = req.body[k];
  });
  await group.save();
  res.json({ success: true, data: group });
};

export const joinGroup = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const existing = group.members.find((m) => String(m.user) === String(req.user._id));
  if (existing) {
    if (existing.status === 'active') throw new ApiError(409, 'You are already a member');
    return res.json({ success: true, data: { status: existing.status }, message: 'Your request is awaiting approval' });
  }
  const status = group.privacy === 'private' ? 'pending' : 'active';
  group.members.push({ user: req.user._id, role: 'member', status });
  await group.save();
  if (status === 'pending') {
    await notify({
      recipient: group.owner,
      actor: req.user._id,
      type: 'group_invite',
      text: `${req.user.name} requested to join ${group.name}`,
      entityType: 'group',
      entityId: group._id,
      link: `/groups/${group.slug}`,
    });
  }
  res.json({ success: true, data: { status } });
};

export const leaveGroup = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const member = group.members.find((m) => String(m.user) === String(req.user._id));
  if (!member) throw new ApiError(400, 'You are not a member of this group');
  if (member.role === 'owner') throw new ApiError(400, 'Group owners cannot leave. Transfer ownership or delete the group.');
  group.members = group.members.filter((m) => String(m.user) !== String(req.user._id));
  await group.save();
  res.json({ success: true, message: 'Left group' });
};

export const approveMember = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const role = membershipOf(group, req.user._id).role;
  if (!['owner', 'admin', 'moderator'].includes(role) && req.user.role !== 'admin') throw new ApiError(403, 'Only moderators can approve members');
  const member = group.members.find((m) => String(m.user) === String(req.params.userId));
  if (!member) throw new ApiError(404, 'Membership request not found');
  if (req.body.action === 'reject') {
    group.members = group.members.filter((m) => String(m.user) !== String(req.params.userId));
    await group.save();
    return res.json({ success: true, message: 'Request declined' });
  }
  member.status = 'active';
  await group.save();
  await notify({
    recipient: member.user,
    actor: req.user._id,
    type: 'group_invite',
    text: `You are now a member of ${group.name}`,
    entityType: 'group',
    entityId: group._id,
    link: `/groups/${group.slug}`,
  });
  res.json({ success: true, message: 'Member approved' });
};

export const removeMember = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const role = membershipOf(group, req.user._id).role;
  if (!['owner', 'admin'].includes(role) && req.user.role !== 'admin') throw new ApiError(403, 'Only group admins can remove members');
  const target = group.members.find((m) => String(m.user) === String(req.params.userId));
  if (!target) throw new ApiError(404, 'Member not found');
  if (target.role === 'owner') throw new ApiError(400, 'The group owner cannot be removed');
  group.members = group.members.filter((m) => String(m.user) !== String(req.params.userId));
  await group.save();
  res.json({ success: true, message: 'Member removed' });
};

export const setMemberRole = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  if (membershipOf(group, req.user._id).role !== 'owner' && req.user.role !== 'admin') throw new ApiError(403, 'Only the owner can assign roles');
  const member = group.members.find((m) => String(m.user) === String(req.params.userId));
  if (!member) throw new ApiError(404, 'Member not found');
  if (!['admin', 'moderator', 'member'].includes(req.body.role)) throw new ApiError(400, 'Invalid role');
  member.role = req.body.role;
  await group.save();
  res.json({ success: true, data: group });
};

export const groupPosts = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const info = membershipOf(group, req.user?._id);
  if (group.privacy === 'private' && !info.isMember) throw new ApiError(403, 'Join this group to view its posts');
  const posts = await Post.find({ group: group._id, isDraft: false }).sort({ pinned: -1, createdAt: -1 }).limit(50).populate('author', memberSel);
  res.json({ success: true, data: posts });
};

export const deleteGroupPost = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const role = membershipOf(group, req.user._id).role;
  if (!['owner', 'admin', 'moderator'].includes(role) && req.user.role !== 'admin') throw new ApiError(403, 'Only moderators can remove group posts');
  const post = await Post.findOne({ _id: req.params.postId, group: group._id });
  if (!post) throw new ApiError(404, 'Post not found');
  await post.deleteOne();
  res.json({ success: true, message: 'Post removed from group' });
};

export const pinPost = async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');
  const role = membershipOf(group, req.user._id).role;
  if (!['owner', 'admin', 'moderator'].includes(role) && req.user.role !== 'admin') throw new ApiError(403, 'Only moderators can pin posts');
  const post = await Post.findOne({ _id: req.params.postId, group: group._id });
  if (!post) throw new ApiError(404, 'Post not found');
  post.pinned = !post.pinned;
  await post.save();
  await Group.updateOne({ _id: group._id }, post.pinned ? { $addToSet: { pinnedPosts: post._id } } : { $pull: { pinnedPosts: post._id } });
  res.json({ success: true, data: { pinned: post.pinned } });
};

export const upcomingEventsForSidebar = async (req, res) => {
  const events = await Event.find({ startsAt: { $gte: new Date() } }).sort({ startsAt: 1 }).limit(3).populate('organizer', 'name avatar');
  res.json({ success: true, data: events });
};
