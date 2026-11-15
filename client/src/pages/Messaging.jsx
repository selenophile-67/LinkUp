import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  Edit3,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Send,
  Smile,
  Trash2,
  Users,
  X,
  LogOut,
} from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import { Avatar, Badge, Button, Card, Dropdown, EmptyState, IconButton, Input, MenuItem, Modal, Spinner, Textarea } from '../components/ui';
import { cn, compactNumber, profilePath, timeAgo, fullDate } from '../lib/utils';

const convTitle = (conv, me) => (conv.isGroup ? conv.name : conv.other?.name || 'Conversation');
const convAvatar = (conv) => (conv.isGroup ? { name: conv.name, avatar: conv.image } : conv.other);

const MessageBubble = ({ message, mine, onEdit, onDelete, onReact, showAvatar, other }) => {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(message.content || '');
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);
  const save = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      await onEdit(message, text.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };
  if (message.deleted) {
    return (
      <div className={cn('flex gap-2', mine ? 'flex-row-reverse' : '')}>
        <div className="max-w-[75%] rounded-2xl border border-dashed border-line px-3 py-2 text-xs italic text-ink-400">This message was deleted</div>
      </div>
    );
  }
  return (
    <div className={cn('group flex items-end gap-2', mine ? 'flex-row-reverse' : '')}>
      {!mine && showAvatar ? <Avatar user={other} size={26} /> : <span className="w-[26px] shrink-0" />}
      <div className={cn('relative max-w-[78%] sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm',
            mine ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md border border-line bg-white text-ink-800'
          )}
        >
          {editing ? (
            <div className="w-[220px] sm:w-[320px]">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className="w-full resize-none rounded-lg border-0 bg-white/95 p-2 text-[13px] text-ink-900 focus:outline-none" autoFocus />
              <div className="mt-1 flex justify-end gap-1.5">
                <button onClick={() => setEditing(false)} className="rounded px-2 py-1 text-[11px] font-semibold text-ink-600 hover:bg-ink-100">Cancel</button>
                <button onClick={save} className="rounded bg-white px-2 py-1 text-[11px] font-bold text-brand-700">Save</button>
              </div>
            </div>
          ) : (
            message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>
          )}
          {message.attachments?.length > 0 && (
            <div className="mt-1.5 space-y-1.5">
              {message.attachments.map((a) => (
                <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs', mine ? 'bg-white/15' : 'bg-ink-50')}>
                  {a.type?.startsWith('image') ? <ImageIcon size={13} /> : <FileText size={13} />}
                  <span className="max-w-[160px] truncate">{a.name}</span>
                </a>
              ))}
            </div>
          )}
          {message.reactions?.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {Object.entries(
                message.reactions.reduce((acc, r) => {
                  acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                  return acc;
                }, {})
              ).map(([emoji, count]) => (
                <span key={emoji} className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{emoji} {count}</span>
              ))}
            </div>
          )}
        </div>
        <div className={cn('mt-0.5 flex items-center gap-1 text-[10px] text-ink-400', mine ? 'justify-end' : 'justify-start')}>
          <span>{timeAgo(message.createdAt)}</span>
          {message.editedAt && <span>· edited</span>}
          {mine && <CheckCheck size={11} className={message.readBy?.length > 1 ? 'text-brand-500' : 'text-ink-300'} />}
          <button
            type="button"
            onClick={() => setPicker((v) => !v)}
            className="opacity-0 transition group-hover:opacity-100"
            aria-label="React to message"
          >
            <Smile size={11} />
          </button>
          {mine && (
            <button type="button" onClick={() => setMenu((v) => !v)} className="opacity-0 transition group-hover:opacity-100" aria-label="Message actions">
              <MoreHorizontal size={12} />
            </button>
          )}
        </div>
        {picker && (
          <div className={cn('absolute z-20 flex gap-1 rounded-full border border-line bg-white p-1 shadow-lift', mine ? 'right-0' : 'left-0', 'bottom-7')}>
            {['👍', '❤️', '😄', '🎉', '🙌'].map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  onReact(message, emoji);
                  setPicker(false);
                }}
                className="rounded-full px-1 text-sm hover:bg-ink-50"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {menu && (
          <div className={cn('absolute z-20 w-36 rounded-lg border border-line bg-white p-1 shadow-lift', mine ? 'right-0' : 'left-0', 'top-7')}>
            <button
              onClick={() => {
                setMenu(false);
                setEditing(true);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50"
            >
              <Edit3 size={12} /> Edit
            </button>
            <button
              onClick={() => {
                setMenu(false);
                onDelete(message);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 size={12} /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const NewConversationModal = ({ open, onClose, onCreated }) => {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [busy, setBusy] = useState(false);
  const isGroup = selected.length > 1;
  const { data } = useQuery({
    queryKey: ['people-search', q],
    queryFn: async () => (await api.get('/search', { q, type: 'people' })).data.people,
    enabled: open && q.trim().length >= 2,
  });
  const toggle = (p) => setSelected((s) => (s.some((x) => x._id === p._id) ? s.filter((x) => x._id !== p._id) : [...s, p]));
  const start = async () => {
    setBusy(true);
    try {
      const body = isGroup ? { isGroup: true, participants: selected.map((p) => p._id), name: groupName || 'New group' } : { participantId: selected[0]._id };
      const res = await api.post('/conversations', body);
      toastSuccess(isGroup ? 'Group created' : 'Conversation opened');
      onCreated(res.data);
      setSelected([]);
      setQ('');
      setGroupName('');
      onClose();
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New message"
      description="Search for people or select several to create a group conversation."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={start} disabled={!selected.length || (isGroup && !groupName.trim())} loading={busy}>
            {isGroup ? 'Create group' : 'Start conversation'}
          </Button>
        </>
      }
    >
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {selected.map((p) => (
            <span key={p._id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pl-1 pr-2 text-xs font-semibold text-brand-800">
              <Avatar user={p} size={20} />
              {p.name}
              <button onClick={() => toggle(p)} aria-label={`Remove ${p.name}`}><X size={11} /></button>
            </span>
          ))}
          {isGroup && <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name" className="h-8 rounded-full py-1 text-xs" />}
        </div>
      )}
      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people…" className="field pl-9" autoFocus />
      </div>
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {(isGroup ? data : data)?.map((p) => (
          <button
            key={p._id}
            onClick={() => toggle(p)}
            className={cn('flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition', selected.some((x) => x._id === p._id) ? 'bg-brand-50' : 'hover:bg-ink-50')}
          >
            <Avatar user={p} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink-800">{p.name}</span>
              <span className="block truncate text-xs text-ink-500">{p.headline}</span>
            </span>
            {selected.some((x) => x._id === p._id) && <Check size={15} className="text-brand-600" />}
          </button>
        ))}
        {q.trim().length >= 2 && !data?.length && <p className="py-6 text-center text-sm text-ink-400">No people found.</p>}
        {q.trim().length < 2 && <p className="py-6 text-center text-sm text-ink-400">Type at least two characters to search.</p>}
      </div>
    </Modal>
  );
};

const GroupModal = ({ open, onClose, conv, onUpdated, onLeft }) => {
  const [name, setName] = useState(conv?.name || '');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: people } = useQuery({
    queryKey: ['people-search', 'group', q],
    queryFn: async () => (await api.get('/search', { q, type: 'people' })).data.people,
    enabled: open && q.trim().length >= 2,
  });
  const add = async (p) => {
    setBusy(true);
    try {
      const res = await api.put(`/conversations/${conv._id}`, { addParticipant: p._id });
      onUpdated(res.data);
      toastSuccess(`${p.name} added`);
      setQ('');
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const rename = async () => {
    setBusy(true);
    try {
      const res = await api.put(`/conversations/${conv._id}`, { name });
      onUpdated(res.data);
      toastSuccess('Group renamed');
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Group conversation" description={`${conv?.participants?.length || 0} participants`}>
      <div className="space-y-4">
        <div className="flex items-end gap-2">
          <Input label="Group name" value={name} onChange={(e) => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={rename} disabled={!name.trim() || name === conv?.name} loading={busy}>Rename</Button>
        </div>
        <div>
          <span className="label">Participants</span>
          <div className="space-y-1.5">
            {conv?.participants?.map((p) => (
              <div key={p._id} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5">
                <Avatar user={p} size={28} />
                <span className="flex-1 truncate text-sm text-ink-800">{p.name}</span>
                {conv.admins?.some((a) => String(a) === String(p._id)) && <Badge tone="brand">Admin</Badge>}
              </div>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Add people</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name…" className="field" />
          {q.trim().length >= 2 && (
            <div className="mt-1.5 max-h-40 overflow-y-auto rounded-lg border border-line p-1">
              {(people || []).filter((p) => !conv?.participants?.some((x) => x._id === p._id)).map((p) => (
                <button key={p._id} onClick={() => add(p)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-ink-50">
                  <Avatar user={p} size={24} /><span className="flex-1">{p.name}</span><Plus size={13} />
                </button>
              ))}
            </div>
          )}
        </div>
        <Button
          variant="danger-soft"
          className="w-full"
          onClick={async () => {
            if (!window.confirm('Leave this group conversation?')) return;
            try {
              await api.del(`/conversations/${conv._id}`);
              toastSuccess('You left the group');
              onLeft();
            } catch (err) {
              toastError(err.message);
            }
          }}
        >
          <LogOut size={14} /> Leave group
        </Button>
      </div>
    </Modal>
  );
};

export default function Messaging() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [typingUser, setTypingUser] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);
  const typingTimer = useRef(null);

  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api.get('/conversations')).data,
    refetchInterval: 30000,
  });
  const list = conversations.data || [];
  const active = list.find((c) => c._id === id) || null;

  const messages = useQuery({
    queryKey: ['messages', id],
    queryFn: async () => (await api.get(`/conversations/${id}/messages`)).data,
    enabled: Boolean(id),
  });

  useEffect(() => {
    const compose = params.get('compose');
    if (compose && !id) {
      api.post('/conversations', { participantId: compose }).then((res) => {
        qc.invalidateQueries({ queryKey: ['conversations'] });
        navigate(`/messaging/${res.data._id}`, { replace: true });
      }).catch((err) => toastError(err.message));
    }
  }, [params, id, navigate, qc]);

  useEffect(() => {
    const queryId = params.get('c');
    if (queryId && !id) navigate(`/messaging/${queryId}`, { replace: true });
  }, [params, id, navigate]);

  useEffect(() => {
    const socket = getSocket();
    const onNew = ({ conversationId, message }) => {
      qc.invalidateQueries({ queryKey: ['conversations'] });
      if (conversationId === id) {
        qc.setQueryData(['messages', id], (old) => {
          if (!old) return old;
          if (old.messages.some((m) => m._id === message._id)) return old;
          return { ...old, messages: [...old.messages, message] };
        });
      }
    };
    const onUpdated = ({ conversationId, message }) => {
      if (conversationId === id) {
        qc.setQueryData(['messages', id], (old) => {
          if (!old) return old;
          return { ...old, messages: old.messages.map((m) => (m._id === message._id ? message : m)) };
        });
      }
    };
    const onTyping = ({ conversationId, name, userId, isTyping }) => {
      if (conversationId !== id || userId === user?._id) return;
      setTypingUser(isTyping ? name : '');
    };
    const onRead = ({ conversationId }) => {
      if (conversationId === id) qc.invalidateQueries({ queryKey: ['messages', id] });
    };
    socket.on('message:new', onNew);
    socket.on('message:updated', onUpdated);
    socket.on('typing', onTyping);
    socket.on('messages:read', onRead);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:updated', onUpdated);
      socket.off('typing', onTyping);
      socket.off('messages:read', onRead);
    };
  }, [id, qc, user?._id]);

  useEffect(() => {
    if (!id) return undefined;
    const socket = getSocket();
    socket.emit('conversation:join', id);
    return () => socket.emit('conversation:leave', id);
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.data?.messages?.length, id]);

  useEffect(() => {
    setTypingUser('');
    setAttachments([]);
    setText('');
  }, [id]);

  const filtered = list.filter((c) => {
    if (filter === 'unread' && !(c.unread > 0)) return false;
    if (filter === 'archived' && !c.archived) return false;
    if (filter !== 'archived' && c.archived) return false;
    if (filter === 'groups' && !c.isGroup) return false;
    if (search) {
      const title = convTitle(c, user).toLowerCase();
      return title.includes(search.toLowerCase()) || c.lastMessage?.text?.toLowerCase().includes(search.toLowerCase());
    }
    return true;
  });

  const open = (conv) => navigate(`/messaging/${conv._id}`);

  const send = async (e) => {
    e?.preventDefault();
    if ((!text.trim() && !attachments.length) || !id || sending) return;
    setSending(true);
    try {
      const res = await api.post(`/conversations/${id}/messages`, { content: text.trim(), attachments });
      setText('');
      setAttachments([]);
      qc.setQueryData(['messages', id], (old) => {
        if (!old) return old;
        if (old.messages.some((m) => m._id === res.data._id)) return old;
        return { ...old, messages: [...old.messages, res.data] };
      });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      getSocket().emit('typing', { conversationId: id, isTyping: false });
    } catch (err) {
      toastError(err.message);
    } finally {
      setSending(false);
    }
  };

  const onTyping = (value) => {
    setText(value);
    if (!id) return;
    const socket = getSocket();
    socket.emit('typing', { conversationId: id, isTyping: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socket.emit('typing', { conversationId: id, isTyping: false }), 1400);
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const kind = file.type.startsWith('image') ? 'image' : 'document';
      const res = await api.upload(file, kind);
      setAttachments((a) => [...a, { url: res.data.url, name: res.data.name, type: res.data.type }]);
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const editMessage = async (message, content) => {
    try {
      const res = await api.put(`/messages/${message._id}`, { content });
      qc.setQueryData(['messages', id], (old) => (old ? { ...old, messages: old.messages.map((m) => (m._id === message._id ? res.data : m)) } : old));
    } catch (err) {
      toastError(err.message);
    }
  };

  const deleteMessage = async (message) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await api.del(`/messages/${message._id}`);
      qc.setQueryData(['messages', id], (old) => (old ? { ...old, messages: old.messages.map((m) => (m._id === message._id ? { ...m, deleted: true, content: '', attachments: [] } : m)) } : old));
    } catch (err) {
      toastError(err.message);
    }
  };

  const reactMessage = async (message, emoji) => {
    try {
      await api.post(`/messages/${message._id}/react`, { emoji });
      qc.invalidateQueries({ queryKey: ['messages', id] });
    } catch (err) {
      toastError(err.message);
    }
  };

  const toggleFlag = async (flag) => {
    try {
      const res = await api.post(`/conversations/${id}/${flag}`);
      toastSuccess(`${flag === 'mute' ? 'Mute' : 'Archive'} ${res.data.active ? 'enabled' : 'disabled'}`);
      qc.invalidateQueries({ queryKey: ['conversations'] });
    } catch (err) {
      toastError(err.message);
    }
  };

  const msgList = messages.data?.messages || [];
  const other = active ? convAvatar(active) : null;

  return (
    <div className="mx-auto w-full max-w-[1300px] px-0 pb-20 sm:px-5 sm:pb-6 sm:pt-4">
      <div className="overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-line sm:shadow-soft">
        <div className="grid h-[calc(100vh-56px)] sm:h-[calc(100vh-104px)] grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className={cn('flex min-h-0 flex-col border-r border-line', id && 'hidden lg:flex')}>
            <div className="border-b border-line p-3">
              <div className="mb-2 flex items-center justify-between">
                <h1 className="text-base font-bold text-ink-900">Messaging</h1>
                <Button size="sm" variant="soft" onClick={() => setNewOpen(true)} className="gap-1">
                  <Plus size={14} /> New
                </Button>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search messages" className="field h-9 pl-9 text-xs" />
              </div>
              <div className="mt-2 flex gap-1">
                {[
                  { value: 'all', label: 'All' },
                  { value: 'unread', label: 'Unread' },
                  { value: 'groups', label: 'Groups' },
                  { value: 'archived', label: 'Archived' },
                ].map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFilter(f.value)}
                    className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold transition', filter === f.value ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200')}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {conversations.isLoading ? (
                <div className="flex justify-center py-10"><Spinner /></div>
              ) : filtered.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-ink-400">
                  {filter === 'archived' ? 'No archived conversations.' : 'No conversations yet.'}
                  {filter === 'all' && <Button size="sm" variant="secondary" className="mt-3" onClick={() => setNewOpen(true)}>Start a conversation</Button>}
                </div>
              ) : (
                filtered.map((c) => {
                  const title = convTitle(c, user);
                  const isActive = c._id === id;
                  return (
                    <button
                      key={c._id}
                      onClick={() => open(c)}
                      className={cn('flex w-full items-start gap-2.5 border-b border-line/60 px-3 py-3 text-left transition', isActive ? 'bg-brand-50/70' : 'hover:bg-ink-50')}
                    >
                      <Avatar user={convAvatar(c)} size={42} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={cn('truncate text-[13px]', c.unread ? 'font-bold text-ink-900' : 'font-semibold text-ink-800')}>{title}</span>
                          <span className="shrink-0 text-[10px] text-ink-400">{c.lastMessage?.at ? timeAgo(c.lastMessage.at) : ''}</span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-1">
                          {c.isGroup && <Users size={10} className="shrink-0 text-ink-400" />}
                          <span className={cn('truncate text-xs', c.unread ? 'font-medium text-ink-700' : 'text-ink-500')}>
                            {c.lastMessage?.text || 'No messages yet'}
                          </span>
                          {c.muted && <BellOff size={11} className="ml-auto shrink-0 text-ink-400" />}
                          {c.unread > 0 && <span className="ml-auto flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white">{c.unread}</span>}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className={cn('flex min-h-0 flex-col', !id && 'hidden lg:flex')}>
            {!active ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><MessageSquare size={25} /></span>
                <h2 className="mt-3 text-base font-bold text-ink-900">Your messages</h2>
                <p className="mt-1 max-w-xs text-sm text-ink-500">Pick a conversation, or start a new one with someone in your network.</p>
                <Button className="mt-4" onClick={() => setNewOpen(true)}><Plus size={15} /> New message</Button>
              </div>
            ) : (
              <>
                <header className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
                  <IconButton label="Back to conversations" className="lg:hidden" onClick={() => navigate('/messaging')}>
                    <ArrowLeft size={18} />
                  </IconButton>
                  <Link to={active.isGroup ? '#' : profilePath(active.other)}>
                    <Avatar user={other} size={38} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-900">{convTitle(active, user)}</p>
                    <p className="truncate text-[11px] text-ink-500">
                      {typingUser ? `${typingUser.split(' ')[0]} is typing…` : active.isGroup ? `${active.participants?.length} participants` : active.other?.headline}
                    </p>
                  </div>
                  <Dropdown
                    trigger={<IconButton label="Conversation options"><MoreHorizontal size={18} /></IconButton>}
                  >
                    {active.isGroup && <MenuItem icon={Users} onClick={() => setGroupOpen(true)}>Group details</MenuItem>}
                    <MenuItem icon={BellOff} onClick={() => toggleFlag('mute')}>{active.muted ? 'Unmute conversation' : 'Mute conversation'}</MenuItem>
                    <MenuItem icon={Archive} onClick={() => toggleFlag('archive')}>{active.archived ? 'Unarchive' : 'Archive conversation'}</MenuItem>
                    {!active.isGroup && <MenuItem icon={Trash2} danger onClick={async () => { await api.del(`/conversations/${active._id}`); navigate('/messaging'); }}>Archive and close</MenuItem>}
                  </Dropdown>
                </header>

                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-ink-50/40 px-3 py-4 sm:px-5">
                  {messages.isLoading ? (
                    <div className="flex justify-center py-10"><Spinner /></div>
                  ) : msgList.length === 0 ? (
                    <div className="py-10 text-center text-sm text-ink-400">No messages yet. Say hello.</div>
                  ) : (
                    msgList.map((m, i) => {
                      const mine = String(m.sender?._id) === String(user?._id);
                      const prev = msgList[i - 1];
                      const showAvatar = !mine && (!prev || String(prev.sender?._id) !== String(m.sender?._id));
                      return (
                        <MessageBubble
                          key={m._id}
                          message={m}
                          mine={mine}
                          other={m.sender}
                          showAvatar={showAvatar}
                          onEdit={editMessage}
                          onDelete={deleteMessage}
                          onReact={reactMessage}
                        />
                      );
                    })
                  )}
                  {typingUser && (
                    <div className="flex items-center gap-1.5 pl-8 text-xs text-ink-400">
                      <span className="flex gap-0.5">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.3s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.15s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400" />
                      </span>
                      {typingUser.split(' ')[0]} is typing
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 border-t border-line bg-white px-3 py-2">
                    {attachments.map((a, i) => (
                      <span key={i} className="flex items-center gap-1.5 rounded-lg bg-ink-50 px-2 py-1 text-xs text-ink-600">
                        {a.type?.startsWith('image') ? <ImageIcon size={12} /> : <FileText size={12} />}
                        <span className="max-w-[140px] truncate">{a.name}</span>
                        <button onClick={() => setAttachments((x) => x.filter((_, idx) => idx !== i))} aria-label="Remove attachment"><X size={11} /></button>
                      </span>
                    ))}
                  </div>
                )}

                <form onSubmit={send} className="flex items-end gap-2 border-t border-line bg-white px-3 py-2.5">
                  <input ref={fileRef} type="file" className="hidden" accept="image/*,.pdf,.doc,.docx,.txt" onChange={upload} />
                  <IconButton label="Attach a file" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <Paperclip size={18} />
                  </IconButton>
                  <textarea
                    value={text}
                    onChange={(e) => onTyping(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    rows={1}
                    placeholder="Write a message…"
                    className="max-h-28 min-h-[38px] flex-1 resize-none rounded-xl border border-line px-3 py-2 text-sm focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-50"
                  />
                  <Button type="submit" size="sm" loading={sending} disabled={!text.trim() && !attachments.length} className="h-9 gap-1.5">
                    <Send size={14} /> Send
                  </Button>
                </form>
              </>
            )}
          </section>
        </div>
      </div>

      <NewConversationModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(conv) => {
          qc.invalidateQueries({ queryKey: ['conversations'] });
          navigate(`/messaging/${conv._id}`);
        }}
      />
      {active?.isGroup && (
        <GroupModal
          open={groupOpen}
          onClose={() => setGroupOpen(false)}
          conv={active}
          onUpdated={() => qc.invalidateQueries({ queryKey: ['conversations'] })}
          onLeft={() => {
            setGroupOpen(false);
            qc.invalidateQueries({ queryKey: ['conversations'] });
            navigate('/messaging');
          }}
        />
      )}
    </div>
  );
}
