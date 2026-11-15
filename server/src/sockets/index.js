import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyToken } from '../utils/token.js';
import { User } from '../models/User.js';

let io = null;
const online = new Map();

export const getIO = () => io;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: [env.clientUrl, 'http://localhost:5173'], credentials: true },
    path: '/socket.io',
  });

  io.use(async (socket, next) => {
    try {
      const raw = socket.handshake.headers.cookie || '';
      const token = raw
        .split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith(`${env.cookieName}=`))
        ?.split('=')[1];
      if (!token) return next(new Error('Unauthorized'));
      const payload = verifyToken(decodeURIComponent(token));
      const user = await User.findById(payload.sub).select('name avatar');
      if (!user) return next(new Error('Unauthorized'));
      socket.userId = String(user._id);
      socket.userName = user.name;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    online.set(socket.userId, (online.get(socket.userId) || 0) + 1);
    io.emit('presence:update', { userId: socket.userId, online: true });

    socket.on('conversation:join', (conversationId) => {
      if (conversationId) socket.join(`conversation:${conversationId}`);
    });
    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });
    socket.on('typing', ({ conversationId, isTyping }) => {
      if (!conversationId) return;
      socket.to(`conversation:${conversationId}`).emit('typing', {
        conversationId,
        userId: socket.userId,
        name: socket.userName,
        isTyping: Boolean(isTyping),
      });
    });
    socket.on('presence:list', () => socket.emit('presence:list', [...online.keys()]));

    socket.on('disconnect', () => {
      const next = (online.get(socket.userId) || 1) - 1;
      if (next <= 0) online.delete(socket.userId);
      else online.set(socket.userId, next);
      if (!online.has(socket.userId)) io.emit('presence:update', { userId: socket.userId, online: false });
    });
  });

  return io;
};
