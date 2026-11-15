import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  FileText,
  Globe2,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Newspaper,
  Repeat2,
  Send,
  Smile,
  Trash2,
  Trophy,
  Users,
  X,
  Video,
  Flag,
  BarChart3,
  Loader2,
  Plus,
  Sparkles,
  EyeOff,
  UploadCloud,
  FileUp,
  MapPin,
  Lock,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import { Avatar, Badge, Button, Card, Dropdown, IconButton, Input, MenuItem, Modal, Textarea } from './ui';
import {
  cn,
  compactNumber,
  copyToClipboard,
  fullDate,
  profilePath,
  reactionMeta,
  timeAgo,
  totalReactions,
} from '../lib/utils';

export const RichText = ({ content = '', className }) => {
  const parts = useMemo(() => content.split(/(@[\w-]+|#[\p{L}\p{N}_]+|https?:\/\/[^\s]+)/gu), [content]);
  return (
    <div className={cn('prose-linkup', className)}>
      {parts.map((part, i) => {
        if (/^@[\w-]+$/.test(part)) {
          return (
            <Link key={i} to={`/profile/${part.slice(1).toLowerCase()}`} className="font-semibold text-brand-700 hover:underline">
              {part}
            </Link>
          );
        }
        if (/^#[\p{L}\p{N}_]+$/u.test(part)) {
          return (
            <Link key={i} to={`/search?q=${encodeURIComponent(part)}`} className="font-semibold text-brand-700 hover:underline">
              {part}
            </Link>
          );
        }
        if (/^https?:\/\//.test(part)) {
          return (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-500">
              {part}
            </a>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </div>
  );
};

const MediaGrid = ({ media = [], onPreview }) => {
  if (!media.length) return null;
  const docs = media.filter((m) => m.type === 'application/pdf' || m.type === 'document' || m.type?.includes('word') || m.type === 'text/plain');
  const videos = media.filter((m) => m.type?.startsWith('video'));
  const images = media.filter((m) => !docs.includes(m) && !videos.includes(m));
  return (
    <div className="mt-3 space-y-2">
      {videos.map((m) => (
        <video key={m.url} src={m.url} controls className="max-h-[420px] w-full rounded-xl border border-line bg-black" />
      ))}
      {images.length > 0 && (
        <div
          className={cn(
            'grid overflow-hidden rounded-xl border border-line',
            images.length === 1 ? 'grid-cols-1' : images.length === 2 ? 'grid-cols-2 gap-0.5' : 'grid-cols-2 gap-0.5'
          )}
        >
          {images.map((m, i) => (
            <button
              key={m.url}
              type="button"
              onClick={() => onPreview?.(m)}
              className={cn('group relative overflow-hidden bg-ink-100', images.length === 3 && i === 0 && 'row-span-2', images.length >= 4 && i > 3 && 'hidden')}
            >
              <img
                src={m.url}
                alt={m.name || 'Post attachment'}
                loading="lazy"
                className={cn('w-full object-cover transition duration-300 group-hover:scale-[1.01]', images.length === 1 ? 'max-h-[440px]' : 'h-56')}
              />
              {images.length > 4 && i === 3 && (
                <span className="absolute inset-0 flex items-center justify-center bg-ink-900/50 text-lg font-bold text-white">+{images.length - 4}</span>
              )}
            </button>
          ))}
        </div>
      )}
      {docs.map((m) => (
        <a
          key={m.url}
          href={m.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl border border-line bg-ink-50 px-3.5 py-3 transition hover:border-brand-200 hover:bg-brand-50/50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm">
            <FileText size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink-800">{m.name || 'Document'}</span>
            <span className="text-[11px] text-ink-400">Open attachment</span>
          </span>
        </a>
      ))}
    </div>
  );
};

const PollCard = ({ post, onVoted }) => {
  const { user } = useAuth();
  const [poll, setPoll] = useState(post.poll);
  const [busy, setBusy] = useState(false);
  useEffect(() => setPoll(post.poll), [post.poll]);
  const options = poll?.options || [];
  const total = options.reduce((a, o) => a + (o.votes?.length || 0), 0);
  const myIndex = options.findIndex((o) => o.votes?.some((v) => String(v._id || v) === String(user?._id)));
  const ended = poll?.endsAt && new Date(poll.endsAt) < new Date();
  const vote = async (index) => {
    if (busy || ended) return;
    setBusy(true);
    try {
      const res = await api.post(`/posts/${post._id}/vote`, { optionIndex: index });
      setPoll(res.data);
      onVoted?.();
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 rounded-xl border border-line p-3.5">
      {poll?.question && <p className="mb-2.5 text-sm font-semibold text-ink-900">{poll.question}</p>}
      <div className="space-y-2">
        {options.map((o, i) => {
          const votes = o.votes?.length || 0;
          const pct = total ? Math.round((votes / total) * 100) : 0;
          const mine = i === myIndex;
          return (
            <button
              key={i}
              type="button"
              disabled={busy || ended}
              onClick={() => vote(i)}
              className={cn(
                'relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-sm transition',
                mine ? 'border-brand-300 bg-brand-50/60' : 'border-line hover:border-brand-200 hover:bg-brand-50/30',
                ended && 'cursor-default'
              )}
            >
              {total > 0 && (
                <span
                  className={cn('absolute inset-y-0 left-0 transition-all duration-500', mine ? 'bg-brand-100/80' : 'bg-ink-100/70')}
                  style={{ width: `${pct}%` }}
                />
              )}
              <span className="relative flex items-center justify-between gap-3">
                <span className={cn('flex items-center gap-1.5 font-medium', mine ? 'text-brand-800' : 'text-ink-700')}>
                  {mine && <Check size={13} />}
                  {o.text}
                </span>
                <span className="text-xs tabular-nums text-ink-500">{total ? `${pct}%` : ''}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-400">
        <Clock size={11} />
        {total} vote{total === 1 ? '' : 's'} {ended ? '· Poll closed' : poll?.endsAt ? `· Ends ${timeAgo(poll.endsAt).replace('in ', 'in ')}` : ''}
      </p>
    </div>
  );
};

const JobAttachment = ({ job }) =>
  job ? (
    <Link to={`/jobs/${job._id}`} className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-ink-50/70 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/40">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm">
        <Briefcase size={20} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink-900">{job.title}</p>
        <p className="truncate text-xs text-ink-500">{job.location || 'Location not specified'}</p>
      </div>
      <span className="ml-auto text-xs font-semibold text-brand-600">View job</span>
    </Link>
  ) : null;

const EventAttachment = ({ event }) =>
  event ? (
    <Link to={`/events/${event.slug || event._id}`} className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-ink-50/70 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/40">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-violet-600 shadow-sm">
        <CalendarDays size={20} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink-900">{event.title}</p>
        <p className="truncate text-xs text-ink-500">{event.startsAt ? fullDate(event.startsAt, 'EEE, MMM d · h:mm a') : ''}</p>
      </div>
      <span className="ml-auto text-xs font-semibold text-brand-600">View event</span>
    </Link>
  ) : null;

const ReactionButton = ({ myReaction, onReact }) => {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 180);
  };
  const current = myReaction ? reactionMeta[myReaction] : null;
  return (
    <div className="relative" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        onClick={() => onReact(myReaction ? myReaction : 'like')}
        className={cn(
          'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition hover:bg-ink-100',
          current ? current.color : 'text-ink-500'
        )}
      >
        {current ? <span className="text-[15px] leading-none">{current.emoji}</span> : <Smile size={16} />}
        {current ? current.label : 'Like'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            className="absolute bottom-full left-0 z-30 mb-1 flex gap-1 rounded-full border border-line bg-white p-1.5 shadow-lift"
          >
            {Object.entries(reactionMeta).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onReact(key);
                  setOpen(false);
                }}
                title={meta.label}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg transition hover:-translate-y-1 hover:bg-ink-50"
              >
                {meta.emoji}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CommentItem = ({ comment, postId, ownerId, onChanged, replies = [], depth = 0 }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [liked, setLiked] = useState(comment.liked);
  const [likeCount, setLikeCount] = useState(comment.likeCount || 0);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const isMine = String(comment.author?._id) === String(user?._id);
  const canDelete = isMine || String(ownerId) === String(user?._id) || user?.role === 'admin';

  const toggleLike = async () => {
    try {
      const res = await api.post(`/comments/${comment._id}/react`);
      setLiked(res.data.liked);
      setLikeCount(res.data.likeCount);
    } catch (err) {
      toastError(err.message);
    }
  };

  const submitReply = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await api.post(`/posts/${postId}/comments`, { content: text.trim(), parent: comment._id });
      setText('');
      setReplying(false);
      await qc.invalidateQueries({ queryKey: ['comments', postId] });
      onChanged?.(1);
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await api.del(`/comments/${comment._id}`);
      await qc.invalidateQueries({ queryKey: ['comments', postId] });
      onChanged?.(-1 - replies.length);
    } catch (err) {
      toastError(err.message);
    }
  };

  return (
    <div className={cn('flex gap-2.5', depth > 0 && 'ml-9')}>
      <Link to={profilePath(comment.author)} className="shrink-0">
        <Avatar user={comment.author} size={depth ? 30 : 34} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="rounded-xl rounded-tl-sm bg-ink-50 px-3.5 py-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Link to={profilePath(comment.author)} className="text-[13px] font-bold text-ink-900 hover:underline">
              {comment.author?.name}
            </Link>
            <span className="text-[11px] text-ink-400">{comment.author?.headline?.split('·')[0]}</span>
            <span className="text-[11px] text-ink-400">· {timeAgo(comment.createdAt)}</span>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-700">{comment.content}</p>
        </div>
        <div className="mt-1 flex items-center gap-1 pl-1 text-[11px] font-semibold text-ink-500">
          <button onClick={toggleLike} className={cn('rounded px-1.5 py-1 transition hover:bg-ink-100', liked && 'text-brand-700')}>
            Like{likeCount ? ` · ${likeCount}` : ''}
          </button>
          <button onClick={() => setReplying((v) => !v)} className="rounded px-1.5 py-1 transition hover:bg-ink-100">
            Reply
          </button>
          {canDelete && (
            <button onClick={remove} className="rounded px-1.5 py-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600">
              Delete
            </button>
          )}
        </div>
        {replying && (
          <form onSubmit={submitReply} className="mt-2 flex items-center gap-2">
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Reply to ${comment.author?.name?.split(' ')[0]}…`}
              className="field h-9 rounded-full py-1.5"
            />
            <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>
              Reply
            </Button>
          </form>
        )}
        {replies.length > 0 && (
          <div className="mt-3 space-y-3">
            {replies.map((r) => (
              <CommentItem key={r._id} comment={r} postId={postId} onChanged={onChanged} replies={[]} depth={1} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CommentSection = ({ postId, ownerId, onCountChange, compact = false }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ['comments', postId],
    queryFn: async () => (await api.get(`/posts/${postId}/comments`)).data,
  });
  const comments = data || [];
  const top = comments.filter((c) => !c.parent);
  const repliesOf = (id) => comments.filter((c) => String(c.parent) === String(id));
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await api.post(`/posts/${postId}/comments`, { content: text.trim() });
      setText('');
      await qc.invalidateQueries({ queryKey: ['comments', postId] });
      onCountChange?.(1);
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 border-t border-line pt-3">
      {user && (
        <form onSubmit={submit} className="mb-4 flex items-start gap-2.5">
          <Avatar user={user} size={34} />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a comment…"
            aria-label="Add a comment"
            className="h-9 flex-1 rounded-full border border-line bg-white px-4 text-sm placeholder:text-ink-400 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-50"
          />
          <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>
            Post
          </Button>
        </form>
      )}
      {isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 size={18} className="animate-spin text-brand-500" />
        </div>
      ) : top.length === 0 ? (
        <p className="pb-2 text-center text-xs text-ink-400">No comments yet. Start the conversation.</p>
      ) : (
        <div className="space-y-4">
          {(compact ? top.slice(0, 3) : top).map((c) => (
            <CommentItem key={c._id} comment={c} postId={postId} ownerId={ownerId} onChanged={onCountChange} replies={repliesOf(c._id)} />
          ))}
        </div>
      )}
    </div>
  );
};

const ReportModal = ({ open, onClose, postId }) => {
  const [reason, setReason] = useState('Spam or misleading');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const reasons = ['Spam or misleading', 'Harassment or hate speech', 'False information', 'Nudity or violence', 'Intellectual property', 'Something else'];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report this post"
      description="Reports are reviewed by platform administrators."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.post(`/posts/${postId}/report`, { reason, details });
                toastSuccess('Report submitted for review');
                onClose();
              } catch (err) {
                toastError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Submit report
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="label">Reason</label>
        <div className="space-y-1.5">
          {reasons.map((r) => (
            <label key={r} className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm', reason === r ? 'border-brand-300 bg-brand-50/60' : 'border-line hover:bg-ink-50')}>
              <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-brand-600" />
              {r}
            </label>
          ))}
        </div>
        <Textarea label="Additional details (optional)" value={details} onChange={(e) => setDetails(e.target.value)} rows={3} placeholder="Help moderators understand the issue." />
      </div>
    </Modal>
  );
};

export const PostCard = ({ post, detail = false, onDeleted }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [showComments, setShowComments] = useState(detail);
  const [state, setState] = useState({
    counts: post.counts || {},
    myReaction: post.myReaction,
    reactionTotal: post.reactionTotal || totalReactions(post.counts),
    bookmarked: post.isBookmarked,
    commentCount: post.commentCount || 0,
    shareCount: post.shareCount || 0,
  });
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState(post.content || '');
  const [editBusy, setEditBusy] = useState(false);
  const [repostOpen, setRepostOpen] = useState(false);
  const [repostText, setRepostText] = useState('');
  const [repostBusy, setRepostBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setState({
      counts: post.counts || {},
      myReaction: post.myReaction,
      reactionTotal: post.reactionTotal || totalReactions(post.counts),
      bookmarked: post.isBookmarked,
      commentCount: post.commentCount || 0,
      shareCount: post.shareCount || 0,
    });
    setShowComments(detail);
  }, [post._id, detail]);

  const isOwn = String(post.author?._id) === String(user?._id) || user?.role === 'admin';
  const original = post.repostOf;
  const display = original || post;
  const displayAuthor = display.author;
  const react = async (type) => {
    const prev = state;
    const counts = { ...state.counts };
    let myReaction = state.myReaction;
    if (myReaction === type) {
      counts[myReaction] = Math.max(0, (counts[myReaction] || 0) - 1);
      myReaction = null;
    } else {
      if (myReaction) counts[myReaction] = Math.max(0, (counts[myReaction] || 0) - 1);
      counts[type] = (counts[type] || 0) + 1;
      myReaction = type;
    }
    const reactionTotal = totalReactions(counts);
    setState((s) => ({ ...s, counts, myReaction, reactionTotal }));
    try {
      const res = await api.post(`/posts/${post._id}/react`, { type });
      setState((s) => ({ ...s, counts: res.data.counts, myReaction: res.data.myReaction, reactionTotal: res.data.reactionTotal }));
    } catch (err) {
      setState(prev);
      toastError(err.message);
    }
  };

  const bookmark = async () => {
    const prev = state.bookmarked;
    setState((s) => ({ ...s, bookmarked: !prev }));
    try {
      const res = await api.post(`/posts/${post._id}/bookmark`);
      setState((s) => ({ ...s, bookmarked: res.data.bookmarked }));
      toastSuccess(res.data.bookmarked ? 'Saved to your items' : 'Removed from saved items');
      qc.invalidateQueries({ queryKey: ['saved'] });
    } catch (err) {
      setState((s) => ({ ...s, bookmarked: prev }));
      toastError(err.message);
    }
  };

  const share = async () => {
    const url = post._id ? `${window.location.origin}/post/${post._id}` : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'LINKUP post', text: display.content?.slice(0, 120), url });
      } else {
        const ok = await copyToClipboard(url);
        toastSuccess(ok ? 'Link copied to clipboard' : 'Could not copy link');
      }
      const res = await api.post(`/posts/${post._id}/share`);
      setState((s) => ({ ...s, shareCount: s.shareCount + 1 }));
    } catch (err) {
      if (err?.name !== 'AbortError') toastError(err.message || 'Could not share');
    }
  };

  const copyLink = async () => {
    const ok = await copyToClipboard(`${window.location.origin}/post/${post._id}`);
    toastSuccess(ok ? 'Link copied' : 'Could not copy link');
  };

  const remove = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await api.del(`/posts/${post._id}`);
      toastSuccess('Post deleted');
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['post', post._id] });
      onDeleted?.();
      if (detail) navigate('/');
    } catch (err) {
      toastError(err.message);
    }
  };

  const saveEdit = async () => {
    if (!editText.trim()) return;
    setEditBusy(true);
    try {
      await api.put(`/posts/${post._id}`, { content: editText });
      toastSuccess('Post updated');
      setEditOpen(false);
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['post', post._id] });
    } catch (err) {
      toastError(err.message);
    } finally {
      setEditBusy(false);
    }
  };

  const submitRepost = async () => {
    setRepostBusy(true);
    try {
      await api.post(`/posts/${post._id}/repost`, { commentary: repostText });
      toastSuccess('Reposted to your feed');
      setRepostOpen(false);
      setRepostText('');
      qc.invalidateQueries({ queryKey: ['feed'] });
    } catch (err) {
      toastError(err.message);
    } finally {
      setRepostBusy(false);
    }
  };

  const topReactions = Object.entries(state.counts)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const long = (post.content || '').length > 520;
  const content = long && !expanded ? `${post.content.slice(0, 520)}…` : post.content;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Link to={profilePath(displayAuthor)} className="shrink-0">
          <Avatar user={displayAuthor} size={44} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <Link to={profilePath(displayAuthor)} className="text-sm font-bold text-ink-900 hover:underline">
              {displayAuthor?.name}
            </Link>
            {displayAuthor?.premium?.plan === 'premium' && <Badge tone="warning">PREMIUM</Badge>}
            {displayAuthor?.role === 'admin' && <Badge tone="brand">ADMIN</Badge>}
            {post.company && (
              <>
                <span className="text-xs text-ink-400">·</span>
                <Link to={`/companies/${post.company.slug}`} className="flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-brand-700 hover:underline">
                  <Briefcase size={11} />
                  {post.company.name}
                </Link>
              </>
            )}
            {post.group && (
              <>
                <span className="text-xs text-ink-400">·</span>
                <Link to={`/groups/${post.group.slug}`} className="flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-brand-700 hover:underline">
                  <Users size={11} />
                  {post.group.name}
                </Link>
              </>
            )}
          </div>
          <p className="line-clamp-1 text-xs text-ink-500">{displayAuthor?.headline}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-ink-400">
            <span>{timeAgo(post.createdAt)}</span>
            {post.editedAt && <span>· edited</span>}
            <span className="flex items-center gap-1">
              · {post.visibility === 'connections' ? <Lock size={10} /> : <Globe2 size={10} />}
              {post.visibility === 'connections' ? 'Connections' : 'Anyone'}
            </span>
            {post.type === 'achievement' && (
              <Badge tone="warning" className="ml-1">
                <Trophy size={10} /> Achievement
              </Badge>
            )}
            {post.isDraft && <Badge tone="outline" className="ml-1">Draft</Badge>}
          </div>
        </div>
        <Dropdown
          trigger={
            <IconButton label="Post options" className="-mr-1 -mt-1">
              <MoreHorizontal size={19} />
            </IconButton>
          }
        >
          {isOwn ? (
            <>
              <MenuItem icon={Edit3} onClick={() => setEditOpen(true)}>Edit post</MenuItem>
              <MenuItem icon={Trash2} danger onClick={remove}>Delete post</MenuItem>
              <MenuItem icon={BarChart3} onClick={() => navigate(`/analytics?post=${post._id}`)}>View analytics</MenuItem>
            </>
          ) : (
            <MenuItem icon={Flag} onClick={() => setReportOpen(true)}>Report post</MenuItem>
          )}
          <MenuItem icon={Link2} onClick={copyLink}>Copy link to post</MenuItem>
          <MenuItem icon={Bookmark} onClick={bookmark}>{state.bookmarked ? 'Remove from saved' : 'Save post'}</MenuItem>
        </Dropdown>
      </div>

      {post.repostOf && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-500">
          <Repeat2 size={13} /> {post.content?.trim() ? `${post.author?.name} reposted this` : `${post.author?.name} reposted`}
        </p>
      )}

      <div className={cn('mt-2.5', post.repostOf && 'rounded-xl border border-line p-3.5')}>
        {post.repostOf && (
          <div className="mb-2 flex items-center gap-2">
            <Link to={profilePath(displayAuthor)}>
              <Avatar user={displayAuthor} size={30} />
            </Link>
            <div>
              <Link to={profilePath(displayAuthor)} className="text-[13px] font-bold text-ink-900 hover:underline">
                {displayAuthor?.name}
              </Link>
              <p className="line-clamp-1 text-[11px] text-ink-400">{displayAuthor?.headline}</p>
            </div>
            <span className="ml-auto text-[11px] text-ink-400">{timeAgo(display.createdAt)}</span>
          </div>
        )}
        {post.content?.trim() && post.repostOf && <RichText content={post.content} className="mb-2 text-[14px]" />}
        {!post.repostOf && content?.trim() && (
          <div>
            <RichText content={content} />
            {long && (
              <button onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs font-semibold text-ink-500 hover:text-brand-700">
                {expanded ? 'Show less' : 'Read more'}
              </button>
            )}
          </div>
        )}
        {post.repostOf && (!display.content?.trim() ? null : <RichText content={display.content} />)}

        <MediaGrid media={post.repostOf ? display.media : post.media} onPreview={setPreview} />
        {post.type === 'poll' && <PollCard post={post} onVoted={() => qc.invalidateQueries({ queryKey: ['feed'] })} />}
        {post.type === 'job' && <JobAttachment job={post.job} />}
        {post.type === 'event' && <EventAttachment event={post.event} />}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-h-[22px] items-center gap-1">
          {topReactions.length > 0 ? (
            <>
              <span className="flex -space-x-1">
                {topReactions.map(([type]) => (
                  <span key={type} className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[12px] ring-1 ring-white" title={reactionMeta[type]?.label}>
                    {reactionMeta[type]?.emoji}
                  </span>
                ))}
              </span>
              <span className="text-xs text-ink-500">{compactNumber(state.reactionTotal)}</span>
            </>
          ) : (
            <span className="text-xs text-ink-400">Be the first to react</span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-500">
          <button onClick={() => setShowComments((v) => !v)} className="hover:text-brand-700 hover:underline">
            {state.commentCount} comment{state.commentCount === 1 ? '' : 's'}
          </button>
          <span>{state.shareCount} repost{state.shareCount === 1 ? '' : 's'}</span>
          {isOwn && <span className="hidden sm:inline">{compactNumber(post.impressions || 0)} impressions</span>}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-line pt-1">
        <ReactionButton myReaction={state.myReaction} onReact={react} />
        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-ink-500 transition hover:bg-ink-100"
        >
          <MessageCircle size={16} /> Comment
        </button>
        <button
          type="button"
          onClick={() => setRepostOpen(true)}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-ink-500 transition hover:bg-ink-100"
        >
          <Repeat2 size={16} /> Repost
        </button>
        <button type="button" onClick={share} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-ink-500 transition hover:bg-ink-100">
          <Send size={15} /> Send
        </button>
        <button
          type="button"
          onClick={bookmark}
          className={cn('flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition hover:bg-ink-100', state.bookmarked ? 'text-brand-700' : 'text-ink-500')}
          aria-pressed={state.bookmarked}
        >
          <Bookmark size={16} fill={state.bookmarked ? 'currentColor' : 'none'} />
          <span className="hidden sm:inline">Save</span>
        </button>
      </div>

      {showComments && (
        <CommentSection
          postId={post._id}
          ownerId={String(post.author?._id)}
          onCountChange={(delta) => setState((s) => ({ ...s, commentCount: Math.max(0, s.commentCount + delta) }))}
        />
      )}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit post"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button loading={editBusy} onClick={saveEdit} disabled={!editText.trim()}>Save changes</Button>
          </>
        }
      >
        <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={7} maxLength={5000} />
        <p className="mt-1 text-right text-xs text-ink-400">{editText.length}/5000</p>
      </Modal>

      <Modal
        open={repostOpen}
        onClose={() => setRepostOpen(false)}
        title="Repost to your feed"
        description="Add your perspective, or repost as-is."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRepostOpen(false)}>Cancel</Button>
            <Button loading={repostBusy} onClick={submitRepost} className="gap-1.5">
              <Repeat2 size={15} /> Repost
            </Button>
          </>
        }
      >
        <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-line bg-ink-50/60 p-3">
          <Avatar user={displayAuthor} size={34} />
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink-800">{displayAuthor?.name}</p>
            <p className="line-clamp-2 text-xs text-ink-500">{display.content || 'Media post'}</p>
          </div>
        </div>
        <Textarea value={repostText} onChange={(e) => setRepostText(e.target.value)} placeholder="Add your commentary (optional)…" rows={3} maxLength={3000} />
      </Modal>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} postId={post._id} />

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.name || 'Attachment'} size="xl">
        {preview && <img src={preview.url} alt={preview.name || ''} className="max-h-[75vh] w-full rounded-lg object-contain" />}
      </Modal>
    </Card>
  );
};

const uploadKind = (file) => {
  if (file.type.startsWith('video')) return 'video';
  if (file.type === 'application/pdf' || file.type.includes('word') || file.type === 'text/plain') return 'document';
  return 'image';
};

export const Composer = ({ groupId, company, placeholder = 'Share an update, a question, or a win…', onPosted, compact = false, autoFocus = false }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [media, setMedia] = useState([]);
  const [visibility, setVisibility] = useState('public');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [attachOpen, setAttachOpen] = useState(false);
  const [achievement, setAchievement] = useState(false);
  const [job, setJob] = useState(null);
  const [event, setEvent] = useState(null);
  const [jobPicker, setJobPicker] = useState(false);
  const [eventPicker, setEventPicker] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [suggest, setSuggest] = useState(null);
  const fileRef = useRef(null);
  const [accept, setAccept] = useState('image/*,video/*,.pdf,.doc,.docx,.txt');

  const tokenMatch = /(^|\s)([@#])([\w-]*)$/.exec(text);
  const token = tokenMatch ? { type: tokenMatch[2], q: tokenMatch[3] } : null;
  const { data: suggestions } = useQuery({
    queryKey: ['suggest', token?.type, token?.q],
    queryFn: async () => (await api.get('/search/suggestions', { q: token.q || 'a' })).data,
    enabled: Boolean(token || suggest),
    staleTime: 30000,
  });
  const { data: drafts } = useQuery({
    queryKey: ['drafts'],
    queryFn: async () => (await api.get('/posts/drafts')).data,
    enabled: draftsOpen,
  });
  const { data: recruiter } = useQuery({
    queryKey: ['recruiter', 'overview', 'composer'],
    queryFn: async () => (await api.get('/jobs/recruiter/overview')).data,
    enabled: jobPicker,
  });
  const { data: allEvents } = useQuery({
    queryKey: ['events', 'composer'],
    queryFn: async () => (await api.get('/events', { limit: 20 })).data,
    enabled: eventPicker,
  });

  const insertToken = (value) => {
    if (!tokenMatch) return;
    const start = text.length - tokenMatch[3].length - 1;
    setText(`${text.slice(0, start)}${value} `);
    setSuggest(null);
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toastError('Files must be 15 MB or smaller');
      return;
    }
    setUploading(true);
    try {
      const res = await api.upload(file, uploadKind(file));
      setMedia((m) => [...m, { url: res.data.url, name: res.data.name, type: res.data.type }]);
      toastSuccess('Attachment uploaded');
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setText('');
    setMedia([]);
    setPollOpen(false);
    setPollQ('');
    setPollOpts(['', '']);
    setAchievement(false);
    setJob(null);
    setEvent(null);
    setVisibility('public');
  };

  const submit = async (isDraft = false) => {
    if (!isDraft && !text.trim() && !media.length && !pollQ.trim() && !job && !event) {
      toastError('Write something before posting');
      return;
    }
    if (!isDraft && pollOpen && (!pollQ.trim() || pollOpts.filter((o) => o.trim()).length < 2)) {
      toastError('Add a poll question and at least two options');
      return;
    }
    setBusy(true);
    try {
      const body = {
        content: text.trim(),
        media,
        visibility,
        isDraft,
        ...(groupId ? { groupId } : {}),
        ...(company?._id ? { companyId: company._id } : {}),
        ...(pollOpen && !isDraft ? { poll: { question: pollQ, options: pollOpts.filter((o) => o.trim()) } } : {}),
        ...(achievement ? { postType: 'achievement' } : {}),
        ...(job ? { jobId: job._id } : {}),
        ...(event ? { eventId: event._id } : {}),
      };
      const res = await api.post('/posts', body);
      toastSuccess(isDraft ? 'Draft saved' : 'Post published');
      reset();
      await qc.invalidateQueries({ queryKey: ['feed'] });
      await qc.invalidateQueries({ queryKey: ['drafts'] });
      await qc.invalidateQueries({ queryKey: ['profile-posts'] });
      onPosted?.(res.data);
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const publishDraft = async (draft) => {
    try {
      await api.put(`/posts/${draft._id}`, { isDraft: false });
      toastSuccess('Draft published');
      setDraftsOpen(false);
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['drafts'] });
    } catch (err) {
      toastError(err.message);
    }
  };

  const deleteDraft = async (id) => {
    try {
      await api.del(`/posts/${id}`);
      toastSuccess('Draft deleted');
      qc.invalidateQueries({ queryKey: ['drafts'] });
    } catch (err) {
      toastError(err.message);
    }
  };

  const canShareJobs = ['recruiter', 'company_admin', 'admin'].includes(user?.role);
  return (
    <Card className={cn('p-3.5 sm:p-4', compact && 'shadow-none')}>
      <div className="flex items-start gap-3">
        <Avatar user={user} size={44} />
        <div className="min-w-0 flex-1">
          <textarea
            value={text}
            autoFocus={autoFocus}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit(false);
            }}
            placeholder={placeholder}
            rows={text.length > 120 ? 5 : 2}
            maxLength={5000}
            className="w-full resize-none rounded-xl border-0 bg-transparent px-1 py-2 text-[15px] leading-relaxed text-ink-800 placeholder:text-ink-400 focus:outline-none focus:ring-0"
          />
          {company && (
            <div className="mb-2 flex items-center gap-1.5 text-xs text-ink-500">
              <Briefcase size={13} /> Posting as <span className="font-semibold text-ink-800">{company.name}</span>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {token && suggestions && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="ml-12 overflow-hidden">
            <div className="mb-2 rounded-xl border border-line bg-white p-1.5 shadow-soft">
              {token.type === '@' && suggestions.people?.slice(0, 4).map((p) => (
                <button key={p._id} type="button" onClick={() => insertToken(`@${p.username}`)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ink-50">
                  <Avatar user={p} size={26} />
                  <span className="font-medium text-ink-800">{p.name}</span>
                  <span className="truncate text-xs text-ink-400">{p.headline}</span>
                </button>
              ))}
              {token.type === '#' && suggestions.hashtags?.slice(0, 5).map((h) => (
                <button key={h.tag} type="button" onClick={() => insertToken(`#${h.tag}`)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ink-50">
                  <span className="font-medium text-ink-800">#{h.tag}</span>
                  <span className="text-xs text-ink-400">{h.count} posts</span>
                </button>
              ))}
              {token.type === '@' && !suggestions.people?.length && <p className="px-2 py-1.5 text-xs text-ink-400">No people found.</p>}
              {token.type === '#' && !suggestions.hashtags?.length && <p className="px-2 py-1.5 text-xs text-ink-400">No matching hashtags yet.</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(media.length > 0 || job || event) && (
        <div className="ml-12 mt-2 space-y-2">
          {job && (
            <div className="flex items-center gap-2 rounded-lg border border-brand-100 bg-brand-50/50 px-3 py-2 text-xs">
              <Briefcase size={14} className="text-brand-600" />
              <span className="truncate font-semibold text-ink-800">{job.title}</span>
              <button onClick={() => setJob(null)} className="ml-auto text-ink-400 hover:text-ink-700" aria-label="Remove job attachment"><X size={13} /></button>
            </div>
          )}
          {event && (
            <div className="flex items-center gap-2 rounded-lg border border-violet-100 bg-violet-50/50 px-3 py-2 text-xs">
              <CalendarDays size={14} className="text-violet-600" />
              <span className="truncate font-semibold text-ink-800">{event.title}</span>
              <button onClick={() => setEvent(null)} className="ml-auto text-ink-400 hover:text-ink-700" aria-label="Remove event attachment"><X size={13} /></button>
            </div>
          )}
          {media.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {media.map((m, i) => (
                <div key={i} className="relative h-20 w-24 overflow-hidden rounded-lg border border-line bg-ink-100">
                  {m.type?.startsWith('image') ? (
                    <img src={m.url} alt={m.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full flex-col items-center justify-center gap-1 px-1 text-ink-500">
                      {m.type?.startsWith('video') ? <Video size={18} /> : <FileText size={18} />}
                      <span className="w-full truncate text-center text-[9px]">{m.name}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setMedia(media.filter((_, idx) => idx !== i))}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink-900/70 text-white hover:bg-ink-900"
                    aria-label="Remove attachment"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pollOpen && (
        <div className="ml-12 mt-3 space-y-2 rounded-xl border border-line bg-ink-50/50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-500">Poll</span>
            <button onClick={() => setPollOpen(false)} className="text-ink-400 hover:text-ink-700" aria-label="Remove poll"><X size={14} /></button>
          </div>
          <Input value={pollQ} onChange={(e) => setPollQ(e.target.value)} placeholder="Ask a question…" maxLength={140} />
          {pollOpts.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input value={o} onChange={(e) => setPollOpts(pollOpts.map((x, idx) => (idx === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} maxLength={100} />
              {pollOpts.length > 2 && (
                <IconButton label="Remove option" onClick={() => setPollOpts(pollOpts.filter((_, idx) => idx !== i))}>
                  <X size={14} />
                </IconButton>
              )}
            </div>
          ))}
          {pollOpts.length < 4 && (
            <Button variant="ghost" size="xs" onClick={() => setPollOpts([...pollOpts, ''])}>
              <Plus size={13} /> Add option
            </Button>
          )}
        </div>
      )}

      {uploading && (
        <div className="ml-12 mt-2 flex items-center gap-2 text-xs text-ink-500">
          <Loader2 size={13} className="animate-spin" /> Uploading attachment…
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <div className="flex items-center gap-0.5">
          <input ref={fileRef} type="file" accept={accept} className="hidden" onChange={pickFile} />
          {[
            { icon: ImageIcon, label: 'Photo', onClick: () => { setAccept('image/*'); setTimeout(() => fileRef.current?.click(), 0); }, tone: 'text-brand-600' },
            { icon: Video, label: 'Video', onClick: () => { setAccept('video/*'); setTimeout(() => fileRef.current?.click(), 0); }, tone: 'text-violet-600' },
            { icon: FileUp, label: 'Document', onClick: () => { setAccept('.pdf,.doc,.docx,.txt'); setTimeout(() => fileRef.current?.click(), 0); }, tone: 'text-amber-600' },
          ].map((tool) => (
            <button
              key={tool.label}
              type="button"
              onClick={tool.onClick}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-500 transition hover:bg-ink-100 hover:text-ink-800"
            >
              <tool.icon size={16} className={tool.tone} />
              <span className="hidden sm:inline">{tool.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPollOpen(true)}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-500 transition hover:bg-ink-100 hover:text-ink-800"
          >
            <BarChart3 size={16} className="text-emerald-600" />
            <span className="hidden sm:inline">Poll</span>
          </button>
          <Dropdown
            align="left"
            trigger={
              <button type="button" className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-500 transition hover:bg-ink-100 hover:text-ink-800">
                <MoreHorizontal size={17} />
              </button>
            }
          >
            {canShareJobs && <MenuItem icon={Briefcase} onClick={() => setJobPicker(true)}>Share a job</MenuItem>}
            <MenuItem icon={CalendarDays} onClick={() => setEventPicker(true)}>Share an event</MenuItem>
            <MenuItem icon={Trophy} onClick={() => setAchievement((v) => !v)}>
              {achievement ? 'Remove achievement tag' : 'Mark as achievement'}
            </MenuItem>
            <MenuItem icon={FileText} onClick={() => setDraftsOpen(true)}>View drafts</MenuItem>
          </Dropdown>
        </div>
        <div className="flex items-center gap-2">
          <Dropdown
            trigger={
              <button type="button" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-500 hover:bg-ink-100">
                {visibility === 'public' ? <Globe2 size={14} /> : <Lock size={14} />}
                {visibility === 'public' ? 'Anyone' : 'Connections'}
                <ChevronDown size={12} />
              </button>
            }
            width="w-48"
          >
            <MenuItem icon={Globe2} onClick={() => setVisibility('public')}>Anyone</MenuItem>
            <MenuItem icon={Lock} onClick={() => setVisibility('connections')}>Connections only</MenuItem>
          </Dropdown>
          <Button variant="ghost" size="sm" onClick={() => submit(true)} disabled={busy || (!text.trim() && !media.length)}>
            Draft
          </Button>
          <Button size="sm" loading={busy} onClick={() => submit(false)} disabled={uploading}>
            Post
          </Button>
        </div>
      </div>
      {achievement && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
          <Trophy size={12} /> This update will be labeled as an achievement.
        </div>
      )}

      <Modal open={jobPicker} onClose={() => setJobPicker(false)} title="Share a job" description="Select one of the jobs you manage.">
        <div className="space-y-2">
          {recruiter?.jobs?.map((j) => (
            <button
              key={j._id}
              onClick={() => {
                setJob(j);
                setJobPicker(false);
                if (!text.trim()) setText(`We are hiring: ${j.title}. ${j.location ? `Location: ${j.location}. ` : ''}Know someone who would be a great fit?`);
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/40"
            >
              <Briefcase size={18} className="text-brand-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{j.title}</p>
                <p className="text-xs text-ink-500">{j.location} · {j.status}</p>
              </div>
            </button>
          ))}
          {!recruiter?.jobs?.length && <p className="py-4 text-center text-sm text-ink-400">No jobs available. Create a job in the recruiter hub first.</p>}
        </div>
      </Modal>

      <Modal open={eventPicker} onClose={() => setEventPicker(false)} title="Share an event" description="Attach an upcoming LINKUP event to your update.">
        <div className="space-y-2">
          {(allEvents || []).map((e) => (
            <button
              key={e._id}
              onClick={() => {
                setEvent(e);
                setEventPicker(false);
                if (!text.trim()) setText(`Join me at ${e.title}.`);
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:border-violet-200 hover:bg-violet-50/40"
            >
              <CalendarDays size={18} className="text-violet-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{e.title}</p>
                <p className="text-xs text-ink-500">{fullDate(e.startsAt, 'MMM d · h:mm a')} · {e.online ? 'Online' : e.location}</p>
              </div>
            </button>
          ))}
          {!allEvents?.length && <p className="py-4 text-center text-sm text-ink-400">No upcoming events found.</p>}
        </div>
      </Modal>

      <Modal open={draftsOpen} onClose={() => setDraftsOpen(false)} title="Your drafts" description="Drafts are private until you publish them." size="lg">
        <div className="space-y-2">
          {(drafts || []).map((d) => (
            <div key={d._id} className="rounded-xl border border-line p-3">
              <p className="whitespace-pre-wrap text-sm text-ink-700">{d.content || `${d.media?.length || 0} attachment(s)`}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] text-ink-400">Edited {timeAgo(d.updatedAt)}</span>
                <div className="flex gap-2">
                  <Button size="xs" variant="secondary" onClick={() => deleteDraft(d._id)}>Delete</Button>
                  <Button size="xs" onClick={() => publishDraft(d)}>Publish</Button>
                </div>
              </div>
            </div>
          ))}
          {!drafts?.length && <p className="py-6 text-center text-sm text-ink-400">No drafts saved.</p>}
        </div>
      </Modal>
    </Card>
  );
};

export const FeedPostSkeleton = () => (
  <Card className="space-y-4 p-5">
    <div className="flex items-center gap-3">
      <div className="skeleton h-11 w-11 rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-3.5 w-40" />
        <div className="skeleton h-3 w-28" />
      </div>
    </div>
    <div className="space-y-2">
      <div className="skeleton h-3.5 w-full" />
      <div className="skeleton h-3.5 w-4/5" />
    </div>
  </Card>
);
