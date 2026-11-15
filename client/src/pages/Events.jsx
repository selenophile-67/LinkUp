import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { format, isAfter, isSameDay } from 'date-fns';
import { api } from '../lib/api';
import { avatarUrl, fullDate, timeAgo, cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toast, toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingBlock,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const CATEGORIES = ['Webinar', 'Workshop', 'Hackathon', 'Conference', 'Career Fair', 'Networking', 'Meetup'];

function EventDateBlock({ startsAt }) {
  const date = new Date(startsAt);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center rounded-xl border border-line bg-white py-2">
      <span className="text-[10px] font-bold uppercase tracking-wide text-brand-700">{format(date, 'MMM')}</span>
      <span className="text-xl font-bold leading-tight text-ink-900">{format(date, 'd')}</span>
      <span className="text-[10px] text-ink-400">{format(date, 'EEE')}</span>
    </div>
  );
}

function EventFormModal({ open, onClose, event }) {
  const user = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: event?.title || '',
    description: event?.description || '',
    category: event?.category || 'Webinar',
    startsAt: event?.startsAt ? format(new Date(event.startsAt), "yyyy-MM-dd'T'HH:mm") : '',
    endsAt: event?.endsAt ? format(new Date(event.endsAt), "yyyy-MM-dd'T'HH:mm") : '',
    location: event?.location || '',
    online: event?.online ?? true,
    link: event?.link || '',
    cover: event?.cover || '',
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const uploadCover = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.upload(file, 'cover');
      set('cover', res.data.url);
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const mutation = useMutation({
    mutationFn: (payload) => (event ? api.put(`/events/${event._id}`, payload) : api.post('/events', payload)),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event'] });
      toastSuccess(event ? 'Event updated' : 'Event created');
      onClose();
      if (!event) window.location.assign(`/events/${res.data.slug}`);
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      companyId: user.companyId || undefined,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={event ? 'Edit event' : 'Create an event'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Event title" required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Design Systems Live" />
        <Textarea label="Description" required rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select label="Format" value={form.online ? 'online' : 'in-person'} onChange={(e) => set('online', e.target.value === 'online')}>
            <option value="online">Online</option>
            <option value="in-person">In person</option>
          </Select>
          <Input label="Starts at" type="datetime-local" required value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
          <Input label="Ends at" type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
          <Input
            label="Location"
            value={form.location}
            onChange={(e) => set('location', e.target.value)}
            placeholder={form.online ? 'Online' : 'Venue address'}
          />
          <Input label="Event link" type="url" value={form.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" />
        </div>
        <div>
          <p className="label">Cover image</p>
          <div className="flex items-center gap-3">
            <div
              className="h-16 w-32 rounded-lg border border-line bg-cover bg-center bg-canvas"
              style={{ backgroundImage: form.cover ? `url(${form.cover})` : undefined }}
            />
            <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50">
              {uploading ? 'Uploading…' : 'Upload cover'}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadCover(e.target.files?.[0])} />
            </label>
          </div>
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {event ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function Events() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [past, setPast] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', search, category, past],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search) params.set('q', search);
      if (category !== 'All') params.set('category', category);
      if (past) params.set('upcoming', 'false');
      params.set('limit', '24');
      return api.get(`/events?${params.toString()}`);
    },
  });

  const events = data?.data || [];
  const visible = past ? events.filter((e) => !isAfter(new Date(e.startsAt), new Date())) : events;

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Events"
        description="Learn, meet people and grow your network at live sessions."
        action={
          <Button icon={CalendarPlus} onClick={() => setCreateOpen(true)}>
            Create event
          </Button>
        }
      />

      <Card className="mb-4 space-y-3 p-3">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-10 w-full pl-9" placeholder="Search events" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 sm:w-44">
            <option>All</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Button type="submit" className="sm:w-28">
            Search
          </Button>
        </form>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setPast(false)}
            className={cn('rounded-full px-3 py-1 text-xs font-medium', !past ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:bg-canvas')}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setPast(true)}
            className={cn('rounded-full px-3 py-1 text-xs font-medium', past ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:bg-canvas')}
          >
            Past events
          </button>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-28 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="Could not load events." onRetry={refetch} />
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title={past ? 'No past events' : 'No upcoming events'}
            description={past ? 'Past events will be archived here.' : 'Create the first event for your community.'}
            action={<Button onClick={() => setCreateOpen(true)}>Create event</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((e) => (
            <Card key={e._id} className="hover-lift overflow-hidden">
              <Link to={`/events/${e.slug}`}>
                <div
                  className="h-28 bg-cover bg-center"
                  style={{
                    backgroundImage: e.cover ? `url(${e.cover})` : 'linear-gradient(120deg, #1f4fd8 0%, #356dff 60%, #b7ceff 100%)',
                  }}
                />
              </Link>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <EventDateBlock startsAt={e.startsAt} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/events/${e.slug}`}>
                      <p className="line-clamp-2 font-semibold leading-snug text-ink-900 hover:text-brand-700">{e.title}</p>
                    </Link>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-400">
                      <Clock size={11} /> {format(new Date(e.startsAt), 'h:mm a')}
                      <span>·</span>
                      {e.online ? <Globe size={11} /> : <MapPin size={11} />}
                      {e.online ? 'Online' : e.location || 'In person'}
                    </p>
                    <p className="mt-1.5 text-[11px] text-ink-400">
                      {e.goingCount || 0} going · {e.interestedCount || 0} interested
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-400">
                    <Avatar src={avatarUrl(e.organizer?.avatar)} name={e.organizer?.name} size={20} />
                    {e.organizer?.name}
                  </span>
                  <Link to={`/events/${e.slug}`} className="text-xs font-medium text-brand-700 hover:underline">
                    View event
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {createOpen && <EventFormModal open onClose={() => setCreateOpen(false)} />}
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Detail                                                              */
/* ------------------------------------------------------------------ */

export function EventDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuth((s) => s.user);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tab, setTab] = useState('going');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['event', slug],
    queryFn: () => api.get(`/events/${slug}`),
  });

  const event = data?.data;
  const isOrganizer = event && me && (String(event.organizer?._id) === String(me.id) || me.role === 'admin');

  const rsvp = useMutation({
    mutationFn: (status) => api.post(`/events/${event._id}/rsvp`, { status }),
    onSuccess: (res) => {
      toast(res.data.myStatus === 'none' ? 'RSVP removed' : `Marked as ${res.data.myStatus}`);
      queryClient.invalidateQueries({
        queryKey: ['event', slug],
      });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (e) => toastError(e.message),
  });

  const remove = useMutation({
    mutationFn: () => api.del(`/events/${event._id}`),
    onSuccess: () => {
      toastSuccess('Event deleted');
      queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate('/events');
    },
    onError: (e) => toastError(e.message),
  });

  if (isLoading) {
    return (
      <PageContainer size="lg">
        <LoadingBlock label="Loading event" />
      </PageContainer>
    );
  }

  if (isError || !event) {
    return (
      <PageContainer size="md">
        <ErrorState message="This event could not be found." onRetry={refetch} />
      </PageContainer>
    );
  }

  const going = (event.attendees || []).filter((a) => a.status === 'going');
  const interested = (event.attendees || []).filter((a) => a.status === 'interested');
  const isPast = !isAfter(new Date(event.startsAt), new Date());

  return (
    <PageContainer size="lg">
      <button onClick={() => navigate('/events')} className="mb-3 text-sm text-ink-500 hover:text-ink-800">
        ← All events
      </button>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div
              className="h-48 bg-cover bg-center"
              style={{
                backgroundImage: event.cover
                  ? `url(${event.cover})`
                  : 'linear-gradient(120deg, #1f4fd8 0%, #356dff 60%, #b7ceff 100%)',
              }}
            />
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">{event.category}</Badge>
                <Badge tone={isPast ? 'neutral' : 'success'}>{isPast ? 'Past event' : 'Upcoming'}</Badge>
                {event.online && (
                  <Badge tone="info">
                    <Globe size={11} className="mr-1" /> Online
                  </Badge>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink-900">{event.title}</h1>
              <div className="mt-3 space-y-1.5 text-sm text-ink-600">
                <p className="flex items-center gap-2">
                  <CalendarDays size={15} className="text-ink-400" /> {fullDate(event.startsAt)}
                  {event.endsAt && ` · until ${format(new Date(event.endsAt), 'h:mm a')}`}
                </p>
                <p className="flex items-center gap-2">
                  <Clock size={15} className="text-ink-400" /> {format(new Date(event.startsAt), 'EEEE, MMMM d · h:mm a')}
                </p>
                <p className="flex items-center gap-2">
                  {event.online ? <Video size={15} className="text-ink-400" /> : <MapPin size={15} className="text-ink-400" />}
                  {event.location || (event.online ? 'Online event' : 'Venue to be announced')}
                </p>
                {event.company && (
                  <p className="flex items-center gap-2">
                    <Users size={15} className="text-ink-400" />
                    <Link to={`/companies/${event.company.slug}`} className="text-brand-700 hover:underline">
                      {event.company.name}
                    </Link>
                  </p>
                )}
              </div>

              {!isPast && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant={event.myStatus === 'going' ? 'success' : 'primary'}
                    onClick={() => rsvp.mutate(event.myStatus === 'going' ? 'none' : 'going')}
                    loading={rsvp.isPending && rsvp.variables === 'going'}
                  >
                    {event.myStatus === 'going' ? 'Going ✓' : 'Going'}
                  </Button>
                  <Button
                    variant={event.myStatus === 'interested' ? 'soft' : 'secondary'}
                    onClick={() => rsvp.mutate(event.myStatus === 'interested' ? 'none' : 'interested')}
                    loading={rsvp.isPending && rsvp.variables === 'interested'}
                  >
                    {event.myStatus === 'interested' ? 'Interested ✓' : 'Interested'}
                  </Button>
                  {event.link && (
                    <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(event.link, '_blank', 'noopener')}>
                      Event link
                    </Button>
                  )}
                  {isOrganizer && (
                    <>
                      <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                        Edit
                      </Button>
                      <Button variant="danger-soft" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold text-ink-900">About this event</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{event.description}</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink-900">Attendees</h2>
              <div className="flex gap-1 rounded-lg bg-canvas p-1">
                {[
                  ['going', `Going · ${going.length}`],
                  ['interested', `Interested · ${interested.length}`],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTab(key)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium',
                      tab === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {(tab === 'going' ? going : interested).length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">No one here yet. Be the first.</p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(tab === 'going' ? going : interested).map((a) => (
                  <Link key={a.user?._id} to={`/profile/${a.user?.username}`} className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-canvas">
                    <Avatar src={avatarUrl(a.user?.avatar)} name={a.user?.name} size={36} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-800">{a.user?.name}</p>
                      <p className="truncate text-xs text-ink-400">{a.user?.headline}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900">Hosted by</h3>
            {event.organizer && (
              <Link to={`/profile/${event.organizer.username}`} className="mt-3 flex items-center gap-3 hover:opacity-80">
                <Avatar src={avatarUrl(event.organizer.avatar)} name={event.organizer.name} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">{event.organizer.name}</p>
                  <p className="truncate text-xs text-ink-500">{event.organizer.headline}</p>
                </div>
              </Link>
            )}
            {event.company && (
              <Link to={`/companies/${event.company.slug}`} className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-sm text-ink-700 hover:text-brand-700">
                {event.company.logo ? (
                  <img src={event.company.logo} alt="" className="h-8 w-8 rounded-lg object-cover" />
                ) : (
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{event.company.name[0]}</span>
                )}
                {event.company.name}
              </Link>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900">Event details</h3>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Date</dt>
                <dd className="text-ink-700">{fullDate(event.startsAt)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Time</dt>
                <dd className="text-ink-700">{format(new Date(event.startsAt), 'h:mm a')}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Format</dt>
                <dd className="text-ink-700">{event.online ? 'Online' : 'In person'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-400">Location</dt>
                <dd className="text-ink-700">{event.location || '—'}</dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>

      {editOpen && <EventFormModal open onClose={() => setEditOpen(false)} event={event} />}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete this event?">
        <p className="text-sm text-ink-600">“{event.title}” will be permanently removed and attendees will no longer see it.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => remove.mutate()} loading={remove.isPending}>
            Delete event
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}
