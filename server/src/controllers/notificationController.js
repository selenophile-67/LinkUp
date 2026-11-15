import { Notification } from '../models/Notification.js';
import { ApiError, paginate } from '../utils/helpers.js';

const categoryMap = {
  connections: ['connection_request', 'connection_accepted', 'new_follower'],
  reactions: ['reaction', 'repost'],
  comments: ['comment', 'comment_reply', 'mention'],
  messages: ['message'],
  jobs: ['job', 'application_status', 'company_update'],
  events: ['event', 'group_invite'],
};

export const listNotifications = async (req, res) => {
  const { filter = 'all', page = 1, limit = 15 } = req.query;
  const query = { recipient: req.user._id };
  if (filter === 'unread') query.read = false;
  else if (categoryMap[filter]) query.type = { $in: categoryMap[filter] };
  else if (filter !== 'all') throw new ApiError(400, 'Unknown notification filter');

  const { skip, limit: l, page: p } = paginate(req.query, page, limit);
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(l).populate('actor', 'name avatar headline username'),
    Notification.countDocuments(query),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);
  const counts = await Promise.all(
    Object.entries(categoryMap).map(async ([key, types]) => [key, await Notification.countDocuments({ recipient: req.user._id, read: false, type: { $in: types } })])
  );
  res.json({
    success: true,
    data: items,
    meta: { page: p, total, hasMore: skip + items.length < total, unreadCount, categoryUnread: Object.fromEntries(counts) },
  });
};

export const unreadCount = async (req, res) => {
  const count = await Notification.countDocuments({ recipient: req.user._id, read: false });
  res.json({ success: true, data: { count } });
};

export const markRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { read: true }, { new: true });
  if (!notification) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, data: notification });
};

export const markAllRead = async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { read: true });
  res.json({ success: true, message: 'All notifications marked as read' });
};

export const deleteNotification = async (req, res) => {
  const result = await Notification.deleteOne({ _id: req.params.id, recipient: req.user._id });
  if (!result.deletedCount) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, message: 'Notification deleted' });
};
