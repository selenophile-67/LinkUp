import { formatDistanceToNowStrict, format, isToday, isThisYear } from 'date-fns';
import clsx from 'clsx';

export { clsx };

export const cn = (...args) => clsx(...args);

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export const avatarUrl = (user) => user?.avatar || '';
export const profilePath = (user) => (user?.username ? `/profile/${user.username}` : '#');

export const timeAgo = (date) => {
  if (!date) return '';
  try {
    return formatDistanceToNowStrict(new Date(date), { addSuffix: true });
  } catch {
    return '';
  }
};

export const shortDate = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (isToday(d)) return format(d, 'h:mm a');
  if (isThisYear(d)) return format(d, 'MMM d');
  return format(d, 'MMM d, yyyy');
};

export const fullDate = (date, fmt = 'MMM d, yyyy') => {
  if (!date) return '';
  try {
    return format(new Date(date), fmt);
  } catch {
    return '';
  }
};

export const monthYear = (date) => (date ? format(new Date(date), 'MMM yyyy') : '');

export const dateInput = (date) => {
  if (!date) return '';
  try {
    return format(new Date(date), 'yyyy-MM-dd');
  } catch {
    return '';
  }
};

export const rangeLabel = (start, end, current) =>
  `${monthYear(start) || '—'} – ${current ? 'Present' : monthYear(end) || 'Present'}`;

export const compactNumber = (n = 0) => {
  const value = Number(n) || 0;
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}K`;
  return String(value);
};

export const salaryLabel = (job) => {
  if (!job?.salaryMin && !job?.salaryMax) return 'Salary not disclosed';
  const fmt = (n) => `${job.currency === 'USD' ? '$' : `${job.currency || ''} `}${compactNumber(n)}`;
  if (job.salaryMin && job.salaryMax) return `${fmt(job.salaryMin)} – ${fmt(job.salaryMax)} / yr`;
  return `${fmt(job.salaryMin || job.salaryMax)} / yr`;
};

export const readingTime = (html = '') => {
  const words = String(html).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
};

export const stripHtml = (html = '') => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export const reactionMeta = {
  like: { label: 'Like', emoji: '👍', color: 'text-brand-600' },
  celebrate: { label: 'Celebrate', emoji: '👏', color: 'text-emerald-600' },
  support: { label: 'Support', emoji: '🤝', color: 'text-violet-600' },
  love: { label: 'Love', emoji: '❤️', color: 'text-rose-600' },
  insightful: { label: 'Insightful', emoji: '💡', color: 'text-amber-600' },
  funny: { label: 'Funny', emoji: '😄', color: 'text-cyan-600' },
};

export const notificationIcon = {
  connection_request: '👋',
  connection_accepted: '🤝',
  new_follower: '＋',
  reaction: '👍',
  comment: '💬',
  comment_reply: '↩️',
  mention: '@',
  repost: '🔁',
  message: '✉️',
  job: '💼',
  company_update: '🏢',
  event: '📅',
  group_invite: '👥',
  application_status: '📄',
  system: '🔔',
};

export const range = (n) => Array.from({ length: n }, (_, i) => i);

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export const totalReactions = (counts = {}) => Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);

export const downloadText = (filename, text, type = 'text/plain') => {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const roleLabel = {
  user: 'Member',
  recruiter: 'Recruiter',
  company_admin: 'Company admin',
  admin: 'Platform admin',
};
