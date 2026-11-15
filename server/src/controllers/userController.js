import { User } from '../models/User.js';
import { Connection } from '../models/Social.js';
import { Follow } from '../models/Social.js';
import { Post } from '../models/Post.js';
import { ProfileView } from '../models/Post.js';
import { ApiError, publicUser, slugify } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const connectionInfo = async (meId, otherId) => {
  if (!meId || !otherId) return { state: 'none', following: false, blocked: false };
  if (String(meId) === String(otherId)) return { state: 'self', following: false, blocked: false };
  const [conn, following, me, other] = await Promise.all([
    Connection.findOne({
      $or: [
        { requester: meId, recipient: otherId },
        { requester: otherId, recipient: meId },
      ],
      status: { $in: ['pending', 'accepted'] },
    }),
    Follow.exists({ follower: meId, following: otherId }),
    User.findById(meId).select('settings.blockedUsers'),
    User.findById(otherId).select('settings.blockedUsers'),
  ]);
  let state = 'none';
  if (conn?.status === 'accepted') state = 'connected';
  else if (conn?.status === 'pending') state = String(conn.requester) === String(meId) ? 'pending_sent' : 'pending_received';
  return {
    state,
    connectionId: conn?._id,
    following: Boolean(following),
    blocked: Boolean(me?.settings?.blockedUsers?.some((id) => String(id) === String(otherId))),
    blockedMe: Boolean(other?.settings?.blockedUsers?.some((id) => String(id) === String(meId))),
  };
};

export const getProfile = async (req, res) => {
  const { username } = req.params;
  const isId = /^[a-f0-9]{24}$/i.test(username);
  const user = await User.findOne(isId ? { _id: username } : { username: username.toLowerCase() }).populate('companyId', 'name slug logo');
  if (!user || user.status === 'deleted') throw new ApiError(404, 'Profile not found');

  const me = req.user;
  const isOwn = me && String(me._id) === String(user._id);
  const info = await connectionInfo(me?._id, user._id);
  const isConnection = info.state === 'connected';
  const canViewFull =
    isOwn ||
    user.settings.profileVisibility === 'public' ||
    (user.settings.profileVisibility === 'connections' && isConnection) ||
    me?.role === 'admin';

  if (!isOwn && !info.blocked) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const viewedToday = me ? await ProfileView.exists({ profile: user._id, viewer: me._id, createdAt: { $gte: startOfDay } }) : null;
    if (!viewedToday) {
      await ProfileView.create({ profile: user._id, viewer: me?._id, source: req.query.source || 'direct' });
      await User.updateOne({ _id: user._id }, { $inc: { 'stats.profileViews': 1 } });
    }
  }

  const profile = publicUser(user);
  if (!canViewFull) {
    return res.json({
      success: true,
      data: {
        user: { id: user.id, name: user.name, username: user.username, avatar: user.avatar, headline: user.headline, location: user.location },
        limited: true,
        connection: info,
        isOwn,
        posts: [],
      },
    });
  }

  if (!user.settings.showConnections && !isOwn) delete profile.experience;
  delete profile.resetToken;

  const posts = await Post.find({ author: user._id, isDraft: false })
    .sort({ createdAt: -1 })
    .limit(6)
    .populate('author', 'name avatar headline username');

  res.json({ success: true, data: { user: profile, limited: false, connection: info, isOwn, canViewFull, posts } });
};

export const updateProfile = async (req, res) => {
  const allowed = ['name', 'headline', 'about', 'location', 'country', 'industry', 'website', 'phone', 'avatar', 'cover', 'openTo', 'interests', 'profileType'];
  allowed.forEach((key) => {
    if (req.body[key] !== undefined) req.user[key] = req.body[key];
  });
  if (req.body.username) {
    const username = slugify(req.body.username).replace(/-/g, '');
    if (username.length < 3) throw new ApiError(400, 'Custom URL must be at least 3 characters');
    const taken = await User.exists({ username, _id: { $ne: req.user._id } });
    if (taken) throw new ApiError(409, 'That custom profile URL is already taken');
    req.user.username = username;
  }
  await req.user.save();
  res.json({ success: true, data: publicUser(req.user) });
};

export const updateOnboarding = async (req, res) => {
  const { step, data = {}, complete } = req.body;
  const fields = ['headline', 'about', 'location', 'country', 'industry', 'avatar', 'cover', 'openTo', 'interests', 'profileType'];
  fields.forEach((key) => {
    if (data[key] !== undefined) req.user[key] = data[key];
  });
  if (data.username) req.user.username = slugify(data.username).replace(/-/g, '');
  if (Array.isArray(data.skills)) {
    req.user.skills = data.skills
      .filter((s) => s?.name)
      .map((s) => ({ name: s.name, level: s.level || 'Intermediate', category: s.category || 'Professional' }));
  }
  if (Array.isArray(data.experience)) req.user.experience.push(...data.experience);
  if (Array.isArray(data.education)) req.user.education.push(...data.education);
  req.user.onboardingStep = complete ? 8 : Math.min(8, Number(step) || req.user.onboardingStep + 1);
  if (complete || req.user.onboardingStep >= 8) req.user.onboardingComplete = true;
  await req.user.save();
  res.json({ success: true, data: publicUser(req.user) });
};

const sectionModels = {
  experience: 'experience',
  education: 'education',
  certifications: 'certifications',
  projects: 'projects',
  achievements: 'achievements',
};

export const addSectionItem = async (req, res) => {
  const key = sectionModels[req.params.section];
  if (!key) throw new ApiError(404, 'Unknown profile section');
  req.user[key].push(req.body);
  await req.user.save();
  res.status(201).json({ success: true, data: req.user[key] });
};

export const updateSectionItem = async (req, res) => {
  const key = sectionModels[req.params.section];
  if (!key) throw new ApiError(404, 'Unknown profile section');
  const item = req.user[key].id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Item not found');
  Object.assign(item, req.body);
  await req.user.save();
  res.json({ success: true, data: req.user[key] });
};

export const deleteSectionItem = async (req, res) => {
  const key = sectionModels[req.params.section];
  if (!key) throw new ApiError(404, 'Unknown profile section');
  req.user[key].pull({ _id: req.params.itemId });
  await req.user.save();
  res.json({ success: true, data: req.user[key] });
};

export const addSkill = async (req, res) => {
  const { name, level, category } = req.body;
  if (!name?.trim()) throw new ApiError(422, 'Skill name is required');
  const exists = req.user.skills.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  if (exists) throw new ApiError(409, 'Skill already added');
  req.user.skills.push({ name: name.trim(), level: level || 'Intermediate', category: category || 'Professional' });
  await req.user.save();
  res.status(201).json({ success: true, data: req.user.skills });
};

export const removeSkill = async (req, res) => {
  req.user.skills.pull({ _id: req.params.skillId });
  await req.user.save();
  res.json({ success: true, data: req.user.skills });
};

export const endorseSkill = async (req, res) => {
  const { skillName } = req.body;
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  if (String(target._id) === String(req.user._id)) throw new ApiError(400, 'You cannot endorse your own skill');
  const conn = await Connection.exists({
    status: 'accepted',
    $or: [
      { requester: req.user._id, recipient: target._id },
      { requester: target._id, recipient: req.user._id },
    ],
  });
  if (!conn) throw new ApiError(403, 'You can only endorse skills of your connections');
  const skill = target.skills.find((s) => s.name.toLowerCase() === String(skillName || '').toLowerCase());
  if (!skill) throw new ApiError(404, 'Skill not found');
  if (skill.endorsements.some((id) => String(id) === String(req.user._id))) throw new ApiError(409, 'You already endorsed this skill');
  skill.endorsements.push(req.user._id);
  await target.save();
  await notify({
    recipient: target._id,
    actor: req.user._id,
    type: 'reaction',
    text: `${req.user.name} endorsed you for ${skill.name}`,
    entityType: 'user',
    entityId: target._id,
    link: `/profile/${target.username}`,
  });
  res.json({ success: true, data: target.skills });
};

export const updateSettings = async (req, res) => {
  const allowed = [
    'profileVisibility',
    'showConnections',
    'showActivity',
    'whoCanMessage',
    'whoCanSeeEmail',
    'whoCanConnect',
    'emailNotifications',
    'pushNotifications',
    'notificationTypes',
  ];
  allowed.forEach((key) => {
    if (req.body[key] !== undefined) req.user.settings[key] = req.body[key];
  });
  await req.user.save();
  res.json({ success: true, data: req.user.settings });
};

export const blockUser = async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  if (String(target._id) === String(req.user._id)) throw new ApiError(400, 'You cannot block yourself');
  if (!req.user.settings.blockedUsers.some((id) => String(id) === String(target._id))) {
    req.user.settings.blockedUsers.push(target._id);
    await req.user.save();
  }
  await Connection.deleteMany({
    $or: [
      { requester: req.user._id, recipient: target._id },
      { requester: target._id, recipient: req.user._id },
    ],
  });
  await Follow.deleteMany({
    $or: [
      { follower: req.user._id, following: target._id },
      { follower: target._id, following: req.user._id },
    ],
  });
  await refreshCounts(req.user._id);
  await refreshCounts(target._id);
  res.json({ success: true, message: `${target.name} has been blocked` });
};

export const unblockUser = async (req, res) => {
  req.user.settings.blockedUsers.pull({ _id: req.params.id });
  await req.user.save();
  res.json({ success: true, message: 'User unblocked' });
};

export const blockedUsers = async (req, res) => {
  const user = await User.findById(req.user._id).populate('settings.blockedUsers', 'name avatar headline username');
  res.json({ success: true, data: user.settings.blockedUsers });
};

export const refreshCounts = async (userId) => {
  const [connectionCount, followerCount, followingCount] = await Promise.all([
    Connection.countDocuments({ status: 'accepted', $or: [{ requester: userId }, { recipient: userId }] }),
    Follow.countDocuments({ following: userId }),
    Follow.countDocuments({ follower: userId }),
  ]);
  await User.updateOne({ _id: userId }, { $set: { 'stats.connectionCount': connectionCount, 'stats.followerCount': followerCount, 'stats.followingCount': followingCount } });
};

export const suggestions = async (req, res) => {
  const limit = Math.min(20, Number(req.query.limit) || 8);
  const myConnections = await Connection.find({ status: 'accepted', $or: [{ requester: req.user._id }, { recipient: req.user._id }] }).select('requester recipient');
  const connectedIds = myConnections.map((c) => (String(c.requester) === String(req.user._id) ? c.recipient : c.requester));
  const pending = await Connection.find({ status: 'pending', $or: [{ requester: req.user._id }, { recipient: req.user._id }] }).select('requester recipient');
  const pendingIds = pending.map((c) => (String(c.requester) === String(req.user._id) ? c.recipient : c.requester));
  const blocked = req.user.settings.blockedUsers || [];
  const exclude = [req.user._id, ...connectedIds, ...pendingIds, ...blocked];

  let candidates = await User.find({ _id: { $nin: exclude }, status: 'active' })
    .select('name username avatar cover headline location industry skills profileType stats')
    .limit(40);

  const scored = await Promise.all(
    candidates.map(async (c) => {
      const mutual = myConnections.length
        ? await Connection.countDocuments({
            status: 'accepted',
            $or: [
              { requester: { $in: connectedIds }, recipient: c._id },
              { recipient: { $in: connectedIds }, requester: c._id },
            ],
          })
        : 0;
      const sharedSkills = c.skills?.filter((s) => req.user.skills?.some((my) => my.name.toLowerCase() === s.name.toLowerCase())).length || 0;
      const sameIndustry = c.industry && req.user.industry && c.industry.toLowerCase() === req.user.industry.toLowerCase() ? 1 : 0;
      const sameProfile = c.profileType === req.user.profileType ? 1 : 0;
      return { user: c, mutual, score: mutual * 10 + sharedSkills * 3 + sameIndustry * 2 + sameProfile + Math.random() };
    })
  );

  scored.sort((a, b) => b.score - a.score);
  const data = scored.slice(0, limit).map((s) => ({
    ...publicUser(s.user),
    mutualConnections: s.mutual,
    sharedSkills: s.user.skills?.slice(0, 3).map((x) => x.name) || [],
    connection: { state: 'none', following: false, blocked: false },
  }));
  res.json({ success: true, data });
};

export const userConnections = async (req, res) => {
  const target = await User.findOne({ username: req.params.username });
  if (!target) throw new ApiError(404, 'User not found');
  const isOwn = req.user && String(req.user._id) === String(target._id);
  if (!isOwn && !target.settings.showConnections) throw new ApiError(403, 'This user keeps their connections private');
  if (!isOwn && target.settings.profileVisibility === 'private') throw new ApiError(403, 'This profile is private');
  const conns = await Connection.find({ status: 'accepted', $or: [{ requester: target._id }, { recipient: target._id }] })
    .populate('requester recipient', 'name avatar headline username location industry')
    .limit(100);
  const data = conns.map((c) => (String(c.requester._id) === String(target._id) ? c.recipient : c.requester));
  res.json({ success: true, data });
};

export const followUser = async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  if (String(target._id) === String(req.user._id)) throw new ApiError(400, 'You cannot follow yourself');
  const existing = await Follow.findOne({ follower: req.user._id, following: target._id });
  if (existing) {
    await existing.deleteOne();
    await refreshCounts(req.user._id);
    await refreshCounts(target._id);
    return res.json({ success: true, data: { following: false } });
  }
  await Follow.create({ follower: req.user._id, following: target._id });
  await refreshCounts(req.user._id);
  await refreshCounts(target._id);
  await notify({
    recipient: target._id,
    actor: req.user._id,
    type: 'new_follower',
    text: `${req.user.name} started following you`,
    entityType: 'user',
    entityId: req.user._id,
    link: `/profile/${req.user.username}`,
  });
  res.json({ success: true, data: { following: true } });
};

export const followerList = async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  const kind = req.originalUrl.includes('/following') ? 'following' : 'followers';
  const docs =
    kind === 'followers'
      ? await Follow.find({ following: target._id }).populate('follower', 'name avatar headline username industry')
      : await Follow.find({ follower: target._id }).populate('following', 'name avatar headline username industry');
  res.json({ success: true, data: docs.map((d) => (kind === 'followers' ? d.follower : d.following)).filter(Boolean) });
};

export const recommendUser = async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  if (String(target._id) === String(req.user._id)) throw new ApiError(400, 'You cannot recommend yourself');
  if (target.recommendations.some((r) => String(r.from) === String(req.user._id))) throw new ApiError(409, 'You already recommended this person');
  target.recommendations.push({ from: req.user._id, text: req.body.text, relationship: req.body.relationship });
  await target.save();
  await notify({
    recipient: target._id,
    actor: req.user._id,
    type: 'reaction',
    text: `${req.user.name} wrote you a recommendation`,
    entityType: 'user',
    entityId: target._id,
    link: `/profile/${target.username}`,
  });
  const populated = await target.populate('recommendations.from', 'name avatar headline username');
  res.status(201).json({ success: true, data: populated.recommendations });
};

export const recommendations = async (req, res) => {
  const target = await User.findOne({ username: req.params.username }).populate('recommendations.from', 'name avatar headline username');
  if (!target) throw new ApiError(404, 'User not found');
  res.json({ success: true, data: target.recommendations });
};

export const searchSkills = async (req, res) => {
  const rows = await User.aggregate([
    { $unwind: '$skills' },
    { $group: { _id: '$skills.name', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 20 },
  ]);
  res.json({ success: true, data: rows.map((r) => ({ name: r._id, count: r.count })) });
};
