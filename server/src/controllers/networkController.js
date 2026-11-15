import { Connection } from '../models/Social.js';
import { User } from '../models/User.js';
import { ApiError, publicUser } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';
import { refreshCounts } from './userController.js';

const populateConn = [
  { path: 'requester', select: 'name avatar headline username location industry skills profileType' },
  { path: 'recipient', select: 'name avatar headline username location industry skills profileType' },
];

const pairQuery = (a, b) => ({
  $or: [
    { requester: a, recipient: b },
    { requester: b, recipient: a },
  ],
});

export const overview = async (req, res) => {
  const me = req.user._id;
  const [accepted, received, sent, followers] = await Promise.all([
    Connection.countDocuments({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] }),
    Connection.find({ recipient: me, status: 'pending' }).populate('requester', 'name avatar headline username location industry skills').sort({ createdAt: -1 }),
    Connection.find({ requester: me, status: 'pending' }).populate('recipient', 'name avatar headline username location industry skills').sort({ createdAt: -1 }),
    User.findById(me).select('stats'),
  ]);
  const recent = await Connection.find({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] })
    .sort({ respondedAt: -1, updatedAt: -1 })
    .limit(9)
    .populate(populateConn);
  const mapped = recent.map((c) => ({ ...(String(c.requester._id) === String(me) ? c.recipient.toObject() : c.requester.toObject()), connectedAt: c.respondedAt || c.updatedAt }));
  res.json({
    success: true,
    data: {
      counts: {
        connections: accepted,
        receivedInvitations: received.length,
        sentInvitations: sent.length,
        followers: followers?.stats?.followerCount || 0,
      },
      received,
      sent,
      recentConnections: mapped,
    },
  });
};

export const listConnections = async (req, res) => {
  const me = req.user._id;
  const conns = await Connection.find({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] })
    .sort({ updatedAt: -1 })
    .populate(populateConn);
  const data = conns.map((c) => (String(c.requester._id) === String(me) ? c.recipient : c.requester));
  res.json({ success: true, data, meta: { total: data.length } });
};

export const sendRequest = async (req, res) => {
  const me = req.user;
  const { userId, message = '' } = req.body;
  if (!userId) throw new ApiError(422, 'Choose someone to connect with');
  if (String(userId) === String(me._id)) throw new ApiError(400, 'You cannot connect with yourself');
  const target = await User.findById(userId);
  if (!target || target.status !== 'active') throw new ApiError(404, 'User not found');
  if (me.settings.blockedUsers.some((id) => String(id) === String(userId))) throw new ApiError(400, 'Unblock this person before connecting');
  if (target.settings.blockedUsers.some((id) => String(id) === String(me._id))) throw new ApiError(403, 'Unable to send a request to this person');
  if (target.settings.whoCanConnect === 'connections_of_connections') {
    const mutual = await Connection.countDocuments({
      status: 'accepted',
      $or: [
        { requester: me._id, recipient: { $ne: target._id } },
        { recipient: me._id, requester: { $ne: target._id } },
      ],
    });
    if (!mutual) throw new ApiError(403, 'This person only accepts requests from people with mutual connections');
  }

  const existing = await Connection.findOne(pairQuery(me._id, target._id));
  if (existing) {
    if (existing.status === 'accepted') throw new ApiError(409, 'You are already connected');
    if (existing.status === 'pending') {
      if (String(existing.recipient) === String(me._id)) {
        existing.status = 'accepted';
        existing.respondedAt = new Date();
        await existing.save();
        await refreshCounts(me._id);
        await refreshCounts(target._id);
        await notify({
          recipient: target._id,
          actor: me._id,
          type: 'connection_accepted',
          text: `${me.name} accepted your connection request`,
          entityType: 'user',
          entityId: me._id,
          link: `/profile/${me.username}`,
        });
        return res.json({ success: true, data: { status: 'accepted', connectionId: existing._id } });
      }
      throw new ApiError(409, 'A connection request is already pending');
    }
    existing.requester = me._id;
    existing.recipient = target._id;
    existing.status = 'pending';
    existing.message = message;
    existing.respondedAt = undefined;
    await existing.save();
  } else {
    await Connection.create({ requester: me._id, recipient: target._id, message });
  }
  await notify({
    recipient: target._id,
    actor: me._id,
    type: 'connection_request',
    text: `${me.name} sent you a connection request`,
    entityType: 'user',
    entityId: me._id,
    link: '/network',
    meta: { message },
  });
  res.status(201).json({ success: true, data: { status: 'pending', message } });
};

export const respondRequest = async (req, res) => {
  const { action } = req.body;
  const conn = await Connection.findById(req.params.id);
  if (!conn) throw new ApiError(404, 'Connection request not found');
  if (action === 'accept' || action === 'reject') {
    if (String(conn.recipient) !== String(req.user._id)) throw new ApiError(403, 'Only the recipient can respond to this request');
    if (conn.status !== 'pending') throw new ApiError(409, `This request is already ${conn.status}`);
    conn.status = action === 'accept' ? 'accepted' : 'rejected';
    conn.respondedAt = new Date();
    await conn.save();
    await refreshCounts(conn.requester);
    await refreshCounts(conn.recipient);
    if (action === 'accept') {
      await notify({
        recipient: conn.requester,
        actor: req.user._id,
        type: 'connection_accepted',
        text: `${req.user.name} accepted your connection request`,
        entityType: 'user',
        entityId: req.user._id,
        link: `/profile/${req.user.username}`,
      });
    }
    return res.json({ success: true, data: { status: conn.status } });
  }
  if (action === 'withdraw') {
    if (String(conn.requester) !== String(req.user._id)) throw new ApiError(403, 'Only the sender can withdraw this request');
    if (conn.status !== 'pending') throw new ApiError(409, 'Only pending requests can be withdrawn');
    conn.status = 'withdrawn';
    await conn.save();
    return res.json({ success: true, data: { status: 'withdrawn' } });
  }
  throw new ApiError(400, 'Unknown action');
};

export const removeConnection = async (req, res) => {
  const conn = await Connection.findById(req.params.id);
  if (!conn) throw new ApiError(404, 'Connection not found');
  const isParticipant = String(conn.requester) === String(req.user._id) || String(conn.recipient) === String(req.user._id);
  if (!isParticipant && req.user.role !== 'admin') throw new ApiError(403, 'Not your connection');
  const [a, b] = [conn.requester, conn.recipient];
  await conn.deleteOne();
  await refreshCounts(a);
  await refreshCounts(b);
  res.json({ success: true, message: 'Connection removed' });
};

export const mutualConnections = async (req, res) => {
  const me = req.user._id;
  const other = req.params.id;
  const myConns = await Connection.find({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] }).select('requester recipient');
  const theirs = await Connection.find({ status: 'accepted', $or: [{ requester: other }, { recipient: other }] }).select('requester recipient');
  const ids = (arr, self) => arr.map((c) => (String(c.requester) === String(self) ? String(c.recipient) : String(c.requester)));
  const mine = new Set(ids(myConns, me));
  const mutualIds = ids(theirs, other).filter((id) => mine.has(id) && id !== String(me));
  const users = await User.find({ _id: { $in: mutualIds } }).select('name avatar headline username');
  res.json({ success: true, data: { count: users.length, users } });
};

export const profileSummary = async (req, res) => {
  const user = await User.findById(req.params.id).select('name avatar headline username location industry stats');
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, data: publicUser(user) });
};
