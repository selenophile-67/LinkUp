export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80) || 'item';

export const paginate = (query, page = 1, limit = 10) => {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(50, Math.max(1, Number(limit) || 10));
  return { skip: (p - 1) * l, limit: l, page: p };
};

export const publicUser = (user) => {
  if (!user) return null;
  const u = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete u.passwordHash;
  delete u.verificationToken;
  delete u.resetToken;
  delete u.resetTokenExpires;
  delete u.twoFactorSecret;
  u.id = String(u._id);
  return u;
};

const REACTION_TYPES = ['like', 'celebrate', 'support', 'love', 'insightful', 'funny'];
export const reactionTotal = (counts) => {
  if (!counts) return 0;
  const plain = typeof counts.toObject === 'function' ? counts.toObject() : counts;
  return REACTION_TYPES.reduce((sum, key) => sum + (Number(plain[key]) || 0), 0);
};

export const initialsAvatar = (name) => {
  const initials = String(name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
  return initials;
};

export const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const idOr = (value) => {
  if (!value) return null;
  return String(value);
};
