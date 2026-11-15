import mongoose from 'mongoose';
import { Conversation, Message } from '../models/Messaging.js';
import { User } from '../models/User.js';
import { Connection } from '../models/Social.js';
import { ApiError, paginate } from '../utils/helpers.js';
import { notify, emitToUser } from '../utils/notify.js';

const participantSel = 'name avatar headline username';

const isParticipant = (conv, userId) => conv.participants.some((p) => String(p._id || p) === String(userId));

const serializeConversation = async (conv, meId) => {
  const obj = conv.toObject();
  const unread = conv.unread?.get ? conv.unread.get(String(meId)) || 0 : 0;
  return {
    ...obj,
    id: String(conv._id),
    unread,
    muted: conv.mutedBy.some((id) => String(id) === String(meId)),
    archived: conv.archivedBy.some((id) => String(id) === String(meId)),
    other: conv.isGroup ? null : conv.participants.find((p) => String(p._id) !== String(meId)) || null,
  };
};

export const listConversations = async (req, res) => {
  const convs = await Conversation.find({ participants: req.user._id })
    .populate('participants', participantSel)
    .populate('lastMessage.sender', participantSel)
    .sort({ 'lastMessage.at': -1, updatedAt: -1 });
  const data = await Promise.all(convs.map((c) => serializeConversation(c, req.user._id)));
  res.json({ success: true, data });
};

export const getOrCreateConversation = async (req, res) => {
  const { participantId, participants, name, isGroup } = req.body;
  const me = req.user;

  if (isGroup || (Array.isArray(participants) && participants.length > 1)) {
    const ids = [...new Set([String(me._id), ...(participants || []).map(String)])];
    if (!name?.trim()) throw new ApiError(422, 'Group name is required');
    const users = await User.find({ _id: { $in: ids } }).select('_id settings.blockedUsers');
    if (users.length !== ids.length) throw new ApiError(404, 'One or more participants were not found');
    const conv = await Conversation.create({
      participants: ids,
      isGroup: true,
      name,
      image: req.body.image || '',
      admins: [me._id],
      createdBy: me._id,
    });
    const populated = await Conversation.findById(conv._id).populate('participants', participantSel);
    return res.status(201).json({ success: true, data: await serializeConversation(populated, me._id) });
  }

  if (!participantId) throw new ApiError(422, 'participantId is required');
  const target = await User.findById(participantId).select('name settings.whoCanMessage settings.blockedUsers status');
  if (!target || target.status !== 'active') throw new ApiError(404, 'User not found');
  if (target.settings.blockedUsers.some((id) => String(id) === String(me._id))) throw new ApiError(403, 'You cannot message this person');
  if (me.settings.blockedUsers.some((id) => String(id) === String(participantId))) throw new ApiError(403, 'Unblock this person before messaging');
  if (target.settings.whoCanMessage === 'connections') {
    const connected = await Connection.exists({
      status: 'accepted',
      $or: [
        { requester: me._id, recipient: target._id },
        { requester: target._id, recipient: me._id },
      ],
    });
    if (!connected) throw new ApiError(403, 'This person only accepts messages from connections');
  }

  let conv = await Conversation.findOne({ isGroup: false, participants: { $all: [me._id, target._id], $size: 2 } });
  if (!conv) {
    conv = await Conversation.create({ participants: [me._id, target._id], createdBy: me._id });
  }
  const populated = await Conversation.findById(conv._id).populate('participants', participantSel);
  res.json({ success: true, data: await serializeConversation(populated, me._id) });
};

export const getMessages = async (req, res) => {
  const conv = await Conversation.findById(req.params.id).populate('participants', participantSel);
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) throw new ApiError(403, 'You are not in this conversation');
  const { limit = 40, before } = req.query;
  const query = { conversation: conv._id };
  if (before) query.createdAt = { $lt: new Date(before) };
  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(100, Number(limit)))
    .populate('sender', participantSel)
    .populate({ path: 'replyTo', select: 'content sender deleted', populate: { path: 'sender', select: 'name username' } });
  messages.reverse();
  await Message.updateMany({ conversation: conv._id, readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  if (conv.unread?.set) {
    conv.unread.set(String(req.user._id), 0);
    await conv.save();
  }
  messages.forEach((m) => emitToUser(m.sender?._id || m.sender, 'messages:read', { conversationId: String(conv._id), readerId: String(req.user._id) }));
  res.json({
    success: true,
    data: { conversation: await serializeConversation(conv, req.user._id), messages, hasMore: messages.length === Number(limit) },
  });
};

export const sendMessage = async (req, res) => {
  const conv = await Conversation.findById(req.params.id).populate('participants', participantSel);
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) throw new ApiError(403, 'You are not in this conversation');
  const { content = '', attachments = [], replyTo } = req.body;
  if (!content.trim() && !attachments.length) throw new ApiError(422, 'Message cannot be empty');
  for (const other of conv.participants) {
    if (String(other._id) === String(req.user._id)) continue;
    if (other.settings?.blockedUsers?.some?.((id) => String(id) === String(req.user._id))) throw new ApiError(403, 'You cannot send messages to this conversation');
  }
  const message = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    content,
    attachments,
    replyTo: replyTo || undefined,
    readBy: [req.user._id],
  });
  conv.lastMessage = { text: content || (attachments.length ? 'Attachment' : ''), sender: req.user._id, at: new Date() };
  for (const p of conv.participants) {
    if (String(p._id) === String(req.user._id)) continue;
    const current = conv.unread?.get ? conv.unread.get(String(p._id)) || 0 : 0;
    if (conv.unread?.set) conv.unread.set(String(p._id), current + 1);
  }
  await conv.save();

  const populated = await Message.findById(message._id)
    .populate('sender', participantSel)
    .populate({ path: 'replyTo', select: 'content sender deleted', populate: { path: 'sender', select: 'name username' } });

  for (const p of conv.participants) {
    emitToUser(p._id, 'message:new', { conversationId: String(conv._id), message: populated.toObject() });
    if (String(p._id) !== String(req.user._id) && !conv.mutedBy.some((id) => String(id) === String(p._id))) {
      await notify({
        recipient: p._id,
        actor: req.user._id,
        type: 'message',
        text: `${req.user.name}: ${content.slice(0, 80) || 'Sent an attachment'}`,
        entityType: 'conversation',
        entityId: conv._id,
        link: `/messaging?c=${conv._id}`,
      });
    }
  }
  res.status(201).json({ success: true, data: populated });
};

export const editMessage = async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) throw new ApiError(404, 'Message not found');
  if (String(message.sender) !== String(req.user._id)) throw new ApiError(403, 'You can only edit your own messages');
  if (message.deleted) throw new ApiError(400, 'This message was deleted');
  if (req.body.content !== undefined) message.content = req.body.content;
  message.editedAt = new Date();
  await message.save();
  const conv = await Conversation.findById(message.conversation);
  for (const p of conv.participants) emitToUser(p, 'message:updated', { conversationId: String(conv._id), message: message.toObject() });
  res.json({ success: true, data: message });
};

export const deleteMessage = async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) throw new ApiError(404, 'Message not found');
  if (String(message.sender) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only delete your own messages');
  message.deleted = true;
  message.content = '';
  message.attachments = [];
  await message.save();
  const conv = await Conversation.findById(message.conversation);
  for (const p of conv.participants) emitToUser(p, 'message:updated', { conversationId: String(conv._id), message: message.toObject() });
  res.json({ success: true, message: 'Message deleted' });
};

export const reactToMessage = async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) throw new ApiError(404, 'Message not found');
  const conv = await Conversation.findById(message.conversation);
  if (!isParticipant(conv, req.user._id)) throw new ApiError(403, 'Not your conversation');
  const emoji = req.body.emoji || '👍';
  const existing = message.reactions.find((r) => String(r.user) === String(req.user._id) && r.emoji === emoji);
  if (existing) message.reactions = message.reactions.filter((r) => !(String(r.user) === String(req.user._id) && r.emoji === emoji));
  else message.reactions.push({ user: req.user._id, emoji });
  await message.save();
  for (const p of conv.participants) emitToUser(p, 'message:updated', { conversationId: String(conv._id), message: message.toObject() });
  res.json({ success: true, data: message.reactions });
};

export const toggleFlag = async (req, res) => {
  const { flag } = req.params;
  if (!['mute', 'archive'].includes(flag)) throw new ApiError(400, 'Unknown flag');
  const conv = await Conversation.findById(req.params.id);
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) throw new ApiError(403, 'Not your conversation');
  const list = flag === 'mute' ? conv.mutedBy : conv.archivedBy;
  const has = list.some((id) => String(id) === String(req.user._id));
  if (has) conv[flag === 'mute' ? 'mutedBy' : 'archivedBy'] = list.filter((id) => String(id) !== String(req.user._id));
  else conv[flag === 'mute' ? 'mutedBy' : 'archivedBy'].push(req.user._id);
  await conv.save();
  res.json({ success: true, data: { flag, active: !has } });
};

export const updateGroup = async (req, res) => {
  const conv = await Conversation.findById(req.params.id);
  if (!conv?.isGroup) throw new ApiError(404, 'Group conversation not found');
  if (!conv.admins.some((id) => String(id) === String(req.user._id))) throw new ApiError(403, 'Only group admins can edit the group');
  if (req.body.name) conv.name = req.body.name;
  if (req.body.image !== undefined) conv.image = req.body.image;
  if (req.body.addParticipant) {
    if (!conv.participants.some((id) => String(id) === String(req.body.addParticipant))) conv.participants.push(req.body.addParticipant);
  }
  if (req.body.removeParticipant) {
    conv.participants = conv.participants.filter((id) => String(id) !== String(req.body.removeParticipant));
    conv.admins = conv.admins.filter((id) => String(id) !== String(req.body.removeParticipant));
  }
  await conv.save();
  const populated = await Conversation.findById(conv._id).populate('participants', participantSel);
  res.json({ success: true, data: await serializeConversation(populated, req.user._id) });
};

export const leaveConversation = async (req, res) => {
  const conv = await Conversation.findById(req.params.id);
  if (!conv) throw new ApiError(404, 'Conversation not found');
  if (!isParticipant(conv, req.user._id)) throw new ApiError(403, 'Not your conversation');
  if (conv.isGroup) {
    conv.participants = conv.participants.filter((id) => String(id) !== String(req.user._id));
    conv.admins = conv.admins.filter((id) => String(id) !== String(req.user._id));
    if (!conv.participants.length) await conv.deleteOne();
    else await conv.save();
    return res.json({ success: true, message: 'Left group' });
  }
  if (!conv.archivedBy.some((id) => String(id) === String(req.user._id))) conv.archivedBy.push(req.user._id);
  await conv.save();
  res.json({ success: true, message: 'Conversation archived' });
};
