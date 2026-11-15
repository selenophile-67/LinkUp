import { User } from '../models/User.js';
import { verifyToken } from '../utils/token.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/helpers.js';

const extractToken = (req) => {
  if (req.cookies?.[env.cookieName]) return req.cookies[env.cookieName];
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return null;
};

export const requireAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) throw new ApiError(401, 'Authentication required');
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select('+passwordHash');
    if (!user) throw new ApiError(401, 'Session no longer valid');
    if (user.status !== 'active') throw new ApiError(403, 'This account is suspended');
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, 'Invalid or expired session'));
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select('+passwordHash');
    if (user && user.status === 'active') req.user = user;
    next();
  } catch {
    next();
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to perform this action'));
  next();
};

export const requirePremium = (req, res, next) => {
  if (req.user?.premium?.plan !== 'premium') return next(new ApiError(403, 'This feature requires a Premium plan'));
  next();
};
