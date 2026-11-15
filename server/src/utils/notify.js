import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { getIO } from '../sockets/index.js';

const prefMap = {
  connection_request: 'connections',
  connection_accepted: 'connections',
  new_follower: 'connections',
  reaction: 'reactions',
  comment: 'comments',
  comment_reply: 'comments',
  mention: 'comments',
  repost: 'reactions',
  message: 'messages',
  job: 'jobs',
  application_status: 'jobs',
  company_update: 'jobs',
  event: 'events',
  group_invite: 'events',
};

export const notify = async ({ recipient, actor, type, text, entityType = '', entityId = null, link = '', meta = {} }) => {
  try {
    if (!recipient || String(recipient) === String(actor)) return null;
    const user = await User.findById(recipient).select('settings.blockedUsers settings.notificationTypes status');
    if (!user || user.status !== 'active') return null;
    if (actor && user.settings?.blockedUsers?.some((id) => String(id) === String(actor))) return null;
    const pref = prefMap[type];
    if (pref && user.settings?.notificationTypes?.[pref] === false) return null;

    const notification = await Notification.create({
      recipient,
      actor: actor || null,
      type,
      text,
      entityType,
      entityId: entityId || undefined,
      link,
      meta,
    });
    const populated = await notification.populate('actor', 'name avatar headline username');
    const io = getIO();
    if (io) io.to(`user:${recipient}`).emit('notification:new', populated.toObject());
    return populated;
  } catch (err) {
    console.error('[notify] failed', err.message);
    return null;
  }
};

export const emitToUser = (userId, event, payload) => {
  const io = getIO();
  if (io) io.to(`user:${userId}`).emit(event, payload);
};
