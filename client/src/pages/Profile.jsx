import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  ThumbsUp,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Eye,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  avatarUrl,
  compactNumber,
  dateInput,
  monthYear,
  profilePath,
  rangeLabel,
  timeAgo,
  cn,
} from '../lib/utils';
import { useAuth } from '../store/auth';
import { toast, toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingBlock,
  MenuItem,
  Modal,
  Progress,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { PageContainer } from '../components/layout';
import { PostCard } from '../components/Social';

/* ------------------------------------------------------------------ */
/* Section definitions                                                 */
/* ------------------------------------------------------------------ */

const SECTION_FIELDS = {
  experience: [
    { name: 'title', label: 'Title', required: true, placeholder: 'Senior Product Designer' },
    { name: 'company', label: 'Company', required: true, placeholder: 'Northwind Studio' },
    {
      name: 'employmentType',
      label: 'Employment type',
      type: 'select',
      options: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance', 'Self-employed'],
    },
    { name: 'location', label: 'Location', placeholder: 'Lisbon, Portugal' },
    { name: 'startDate', label: 'Start date', type: 'date' },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'current', label: 'I currently work here', type: 'checkbox', full: true },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
    { name: 'skills', label: 'Skills (comma separated)', type: 'comma', full: true },
  ],
  education: [
    { name: 'institution', label: 'Institution', required: true, placeholder: 'University of Lisbon' },
    { name: 'degree', label: 'Degree', placeholder: 'BSc' },
    { name: 'field', label: 'Field of study', placeholder: 'Computer Science' },
    { name: 'grade', label: 'Grade', placeholder: '18/20' },
    { name: 'startDate', label: 'Start date', type: 'date' },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'activities', label: 'Activities & societies', full: true },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
  ],
  certifications: [
    { name: 'name', label: 'Certification name', required: true },
    { name: 'organization', label: 'Issuing organization' },
    { name: 'issueDate', label: 'Issue date', type: 'date' },
    { name: 'expirationDate', label: 'Expiration date', type: 'date' },
    { name: 'credentialId', label: 'Credential ID' },
    { name: 'credentialUrl', label: 'Credential URL', type: 'url' },
  ],
  projects: [
    { name: 'title', label: 'Project title', required: true },
    { name: 'url', label: 'Project URL', type: 'url' },
    { name: 'repoUrl', label: 'Repository URL', type: 'url' },
    { name: 'startDate', label: 'Start date', type: 'date' },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
    { name: 'technologies', label: 'Technologies (comma separated)', type: 'comma', full: true },
  ],
  achievements: [
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      options: ['Award', 'Publication', 'Hackathon', 'Competition', 'Volunteering', 'Course', 'Language'],
    },
    { name: 'title', label: 'Title', required: true },
    { name: 'organization', label: 'Organization' },
    { name: 'date', label: 'Date', type: 'date' },
    { name: 'description', label: 'Description', type: 'textarea', full: true },
  ],
};

const SECTION_META = {
  experience: { title: 'Experience', icon: Briefcase },
  education: { title: 'Education', icon: GraduationCap },
  certifications: { title: 'Licenses & certifications', icon: BadgeCheck },
  projects: { title: 'Projects', icon: FolderKanban },
  achievements: { title: 'Honors & achievements', icon: Award },
};

const initialForm = (type, item) => {
  const base = {};
  (SECTION_FIELDS[type] || []).forEach((f) => {
    let value = item?.[f.name] ?? '';
    if (f.type === 'date') value = dateInput(value);
    if (f.type === 'comma') value = Array.isArray(value) ? value.join(', ') : value || '';
    base[f.name] = value;
  });
  return base;
};

const serialize = (type, form) => {
  const out = {};
  (SECTION_FIELDS[type] || []).forEach((f) => {
    const raw = form[f.name];
    if (f.type === 'comma') out[f.name] = String(raw || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (f.type === 'checkbox') out[f.name] = Boolean(raw);
    else if (f.type === 'date') out[f.name] = raw || undefined;
    else out[f.name] = raw === '' ? undefined : raw;
  });
  return out;
};

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function SectionShell({ id, icon: Icon, title, count, children, action }) {
  if (!children) return null;
  return (
    <Card className="p-5 sm:p-6" id={id}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-900">
          {Icon && <Icon size={18} className="text-ink-400" />}
          {title}
          {count > 0 && <span className="text-sm font-normal text-ink-400">({count})</span>}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

function SectionFormModal({ open, onClose, type, item }) {
  const [form, setForm] = useState(() => initialForm(type, item));
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const meta = SECTION_META[type];

  const mutation = useMutation({
    mutationFn: (payload) =>
      item?._id
        ? api.put(`/users/me/${type}/${item._id}`, payload)
        : api.post(`/users/me/${type}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toastSuccess(item ? 'Changes saved' : `${meta?.title} entry added`);
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate(serialize(type, form));
  };

  return (
    <Modal open={open} onClose={onClose} title={`${item ? 'Edit' : 'Add'} ${meta?.title?.toLowerCase() || 'entry'}`} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {(SECTION_FIELDS[type] || []).map((f) => {
            if (f.type === 'checkbox')
              return (
                <label key={f.name} className={cn('flex items-center gap-2.5 text-sm text-ink-700', f.full && 'sm:col-span-2')}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-line text-brand-600"
                    checked={Boolean(form[f.name])}
                    onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.checked }))}
                  />
                  {f.label}
                </label>
              );
            const common = {
              label: f.label,
              required: f.required,
              placeholder: f.placeholder,
              value: form[f.name] || '',
              onChange: (e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value })),
            };
            return (
              <div key={f.name} className={cn(f.full && 'sm:col-span-2')}>
                {f.type === 'textarea' ? (
                  <Textarea {...common} rows={4} />
                ) : f.type === 'select' ? (
                  <Select {...common}>
                    <option value="">Select…</option>
                    {f.options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input {...common} type={f.type === 'date' ? 'date' : f.type === 'url' ? 'url' : 'text'} />
                )}
              </div>
            );
          })}
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function SkillModal({ open, onClose }) {
  const [form, setForm] = useState({ name: '', level: 'Intermediate', category: 'Professional' });
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const add = useMutation({
    mutationFn: (payload) => api.post('/users/me/skills', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toastSuccess('Skill added');
      setForm({ name: '', level: 'Intermediate', category: 'Professional' });
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  return (
    <Modal open={open} onClose={onClose} title="Add a skill">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          add.mutate(form);
        }}
      >
        <Input
          label="Skill"
          required
          autoFocus
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="e.g. Design systems"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Level" value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}>
            {['Beginner', 'Intermediate', 'Advanced', 'Expert'].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </Select>
          <Input
            label="Category"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            placeholder="Design, Engineering…"
          />
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={add.isPending}>
            Add skill
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RecommendModal({ open, onClose, userId }) {
  const [text, setText] = useState('');
  const [relationship, setRelationship] = useState('Worked together');
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.post(`/users/${userId}/recommend`, { text, relationship }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      toastSuccess('Recommendation posted');
      setText('');
      onClose();
    },
    onError: (err) => setError(err.message),
  });
  return (
    <Modal open={open} onClose={onClose} title="Write a recommendation">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          mutation.mutate();
        }}
      >
        <Select label="How do you know them?" value={relationship} onChange={(e) => setRelationship(e.target.value)}>
          {['Worked together', 'Managed them directly', 'Reported to them', 'Studied together', 'Mentored them', 'Other'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
        <Textarea
          label="Your recommendation"
          hint="Minimum 20 characters."
          rows={5}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What did they do well? What stood out?"
        />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending} disabled={text.trim().length < 20}>
            Publish
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditProfileModal({ open, onClose, user }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: user.name || '',
    headline: user.headline || '',
    about: user.about || '',
    location: user.location || '',
    country: user.country || '',
    industry: user.industry || '',
    website: user.website || '',
    phone: user.phone || '',
    username: user.username || '',
    openTo: (user.openTo || []).join(', '),
    interests: (user.interests || []).join(', '),
  });
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [cover, setCover] = useState(user.cover || '');
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const { patchUser } = useAuth();

  const upload = async (file, kind, setter) => {
    if (!file) return;
    setUploading(kind);
    try {
      const res = await api.upload(file, kind);
      setter(res.data.url);
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading('');
    }
  };

  const mutation = useMutation({
    mutationFn: (payload) => api.put('/users/me/profile', payload),
    onSuccess: (res) => {
      patchUser(res.data);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toastSuccess('Profile updated');
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      avatar,
      cover,
      openTo: form.openTo.split(',').map((s) => s.trim()).filter(Boolean),
      interests: form.interests.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit profile" size="xl">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas/60 p-4">
          <div className="relative">
            <Avatar src={avatarUrl(avatar)} name={form.name} size={64} className="h-16 w-16" />
            <label className="absolute -bottom-1 -right-1 cursor-pointer rounded-full border border-line bg-white p-1.5 shadow-sm hover:bg-ink-50">
              <Pencil size={13} />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => upload(e.target.files?.[0], 'avatar', setAvatar)}
              />
            </label>
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-ink-800">Profile photo</p>
            <p className="text-xs text-ink-400">{uploading === 'avatar' ? 'Uploading…' : 'JPG or PNG, up to 5MB'}</p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="h-12 w-24 rounded-lg border border-line bg-cover bg-center"
              style={{ backgroundImage: cover ? `url(${avatarUrl(cover)})` : undefined }}
            />
            <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50">
              {uploading === 'cover' ? 'Uploading…' : 'Change cover'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => upload(e.target.files?.[0], 'cover', setCover)}
              />
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required maxLength={80} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input
            label="Headline"
            maxLength={220}
            value={form.headline}
            onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))}
            placeholder="Senior Product Designer focused on design systems"
          />
          <Input label="Location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Lisbon, Portugal" />
          <Input label="Country" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} />
          <Input label="Industry" value={form.industry} onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))} />
          <Input label="Website" type="url" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} placeholder="https://" />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          <Input
            label="Custom profile URL"
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            hint={`linkup.app/profile/${form.username || 'yourname'}`}
          />
        </div>
        <Textarea
          label="About"
          rows={5}
          maxLength={2600}
          value={form.about}
          onChange={(e) => setForm((f) => ({ ...f, about: e.target.value }))}
          hint={`${form.about.length}/2600`}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Open to (comma separated)"
            value={form.openTo}
            onChange={(e) => setForm((f) => ({ ...f, openTo: e.target.value }))}
            placeholder="Full-time roles, Mentoring, Freelance"
          />
          <Input
            label="Interests (comma separated)"
            value={form.interests}
            onChange={(e) => setForm((f) => ({ ...f, interests: e.target.value }))}
            placeholder="Design systems, AI, Climate tech"
          />
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ConnectionsModal({ open, onClose, username, count }) {
  const { data, isLoading } = useQuery({
    queryKey: ['profile-connections', username],
    queryFn: () => api.get(`/users/${username}/connections`),
    enabled: open,
  });
  const people = data?.data || [];
  return (
    <Modal open={open} onClose={onClose} title={`Connections${count ? ` · ${count}` : ''}`}>
      {isLoading ? (
        <LoadingBlock label="Loading connections" />
      ) : people.length === 0 ? (
        <EmptyState icon={Users} title="No connections yet" description="Connections will appear here once accepted." />
      ) : (
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
          {people.map((p) => (
            <li key={p._id}>
              <Link to={profilePath(p)} onClick={onClose} className="flex items-center gap-3 py-3 hover:bg-canvas/60">
                <Avatar src={avatarUrl(p.avatar)} name={p.name} size={42} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">{p.name}</p>
                  <p className="truncate text-xs text-ink-500">{p.headline}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <Skeleton className="h-40 w-full rounded-none" />
        <div className="p-5">
          <Skeleton className="-mt-14 mb-4 h-24 w-24 rounded-full" />
          <Skeleton className="mb-2 h-6 w-56" />
          <Skeleton className="mb-4 h-4 w-80 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
      </Card>
      <Card className="p-6">
        <Skeleton className="mb-3 h-5 w-32" />
        <Skeleton className="h-4 w-full" />
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuth((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [sectionModal, setSectionModal] = useState({ open: false, type: 'experience', item: null });
  const [skillModal, setSkillModal] = useState(false);
  const [recommendModal, setRecommendModal] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState(false);
  const [preview, setPreview] = useState(false);
  const [blockConfirm, setBlockConfirm] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['profile', username],
    queryFn: async () => (await api.get(`/users/${username}`)).data,
  });

  const { data: recommendations } = useQuery({
    queryKey: ['recommendations', username],
    queryFn: () => api.get(`/users/${username}/recommendations`),
    enabled: Boolean(data?.user),
  });

  const { data: alsoViewed } = useQuery({
    queryKey: ['people-also-viewed', username],
    queryFn: () => api.get(`/search/people-also-viewed/${username}`),
    enabled: Boolean(data) && !data?.isOwn,
  });

  const profile = data?.user;
  const isOwn = Boolean(data?.isOwn);
  const connection = data?.connection || {};
  const limited = data?.limited || (preview && profile?.settings?.profileVisibility !== 'public');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['profile', username] });

  const connect = useMutation({
    mutationFn: () => api.post('/connections/request', { userId: profile.id }),
    onSuccess: () => {
      toastSuccess('Invitation sent');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const respond = useMutation({
    mutationFn: (action) => api.post(`/connections/${connection.connectionId}/respond`, { action }),
    onSuccess: (_, action) => {
      toastSuccess(action === 'accept' ? 'Invitation accepted' : 'Invitation removed');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const removeConnection = useMutation({
    mutationFn: () => api.del(`/connections/${connection.connectionId}`),
    onSuccess: () => {
      toast('Connection removed');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const follow = useMutation({
    mutationFn: () => api.post(`/users/${profile.id}/follow`),
    onSuccess: (res) => {
      toast(res.data.following ? 'Now following' : 'Unfollowed');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const endorse = useMutation({
    mutationFn: (skillName) => api.post(`/users/${profile.id}/endorse`, { skillName }),
    onSuccess: () => {
      toastSuccess('Endorsement added');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const deleteSection = useMutation({
    mutationFn: ({ type, id }) => api.del(`/users/me/${type}/${id}`),
    onSuccess: () => {
      toastSuccess('Removed');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const removeSkill = useMutation({
    mutationFn: (id) => api.del(`/users/me/skills/${id}`),
    onSuccess: () => refresh(),
    onError: (e) => toastError(e.message),
  });

  const block = useMutation({
    mutationFn: () => api.post(`/users/${profile.id}/block`),
    onSuccess: () => {
      toastSuccess('User blocked');
      setBlockConfirm(false);
      navigate('/network');
    },
    onError: (e) => toastError(e.message),
  });

  const unblock = useMutation({
    mutationFn: () => api.del(`/users/${profile.id}/block`),
    onSuccess: () => {
      toastSuccess('User unblocked');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const share = async () => {
    const url = `${window.location.origin}/profile/${profile.username}`;
    try {
      if (navigator.share) await navigator.share({ title: `${profile.name} on LINKUP`, url });
      else {
        await navigator.clipboard.writeText(url);
        toastSuccess('Profile link copied');
      }
    } catch {
      /* user dismissed share sheet */
    }
  };

  const messageHref = `/messaging?compose=${profile?.id}`;
  const fullName = profile?.name || '';

  if (isLoading) {
    return (
      <PageContainer size="lg">
        <ProfileSkeleton />
      </PageContainer>
    );
  }

  if (isError || !profile) {
    return (
      <PageContainer size="md">
        <ErrorState message="This profile could not be found or is not visible to you." onRetry={refetch} />
      </PageContainer>
    );
  }

  if (limited) {
    return (
      <PageContainer size="md">
        <Card className="overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-brand-700 to-brand-500" />
          <div className="p-6">
            <Avatar src={avatarUrl(profile.avatar)} name={profile.name} size={88} className="-mt-14 h-[88px] w-[88px] ring-4 ring-white" />
            <h1 className="mt-3 text-2xl font-bold text-ink-900">{profile.name}</h1>
            <p className="text-ink-600">{profile.headline}</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-ink-400">
              <MapPin size={14} /> {profile.location || 'Location private'}
            </p>
            <div className="mt-6 flex items-start gap-3 rounded-xl bg-canvas p-4 text-sm text-ink-600">
              <Lock size={18} className="mt-0.5 shrink-0 text-ink-400" />
              <p>
                {preview
                  ? 'This is how a visitor sees your profile with your current privacy setting. Set profile visibility to “Public” in Settings to share your full profile.'
                  : 'This member limits profile access to connections. Connect with them to see their full profile.'}
              </p>
            </div>
            {preview ? (
              <Button className="mt-4" variant="secondary" onClick={() => setPreview(false)}>
                Exit preview
              </Button>
            ) : (
              connection.state === 'none' && (
                <Button className="mt-4" icon={UserPlus} onClick={() => connect.mutate()} loading={connect.isPending}>
                  Connect
                </Button>
              )
            )}
          </div>
        </Card>
      </PageContainer>
    );
  }

  const stats = profile.stats || {};
  const skills = (profile.skills || []).filter((s) => s?.name);
  const endorsedByMe = (name) => skills.find((s) => s.name === name)?.endorsements?.some((id) => String(id) === String(me?.id));

  return (
    <PageContainer size="lg">
      {preview && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2">
            <Eye size={16} /> Previewing your profile as a visitor
          </span>
          <Button size="xs" variant="secondary" onClick={() => setPreview(false)}>
            Exit preview
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {/* Header */}
          <Card className="overflow-hidden print-sheet">
            <div
              className="h-44 w-full bg-cover bg-center"
              style={{
                backgroundImage: profile.cover
                  ? `url(${avatarUrl(profile.cover)})`
                  : 'linear-gradient(120deg, #1f4fd8 0%, #356dff 55%, #8db4ff 100%)',
              }}
            />
            <div className="px-5 pb-5 sm:px-7">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Avatar
                  src={avatarUrl(profile.avatar)}
                  name={profile.name}
                  size={112}
                  className="-mt-16 h-28 w-28 ring-4 ring-white"
                />
                <div className="flex flex-wrap items-center gap-2 pb-1 no-print">
                  {isOwn ? (
                    <>
                      <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                        Edit profile
                      </Button>
                      <Dropdown
                        trigger={
                          <IconButton label="Profile options" className="border border-line bg-white">
                            <MoreHorizontal size={18} />
                          </IconButton>
                        }
                      >
                        <MenuItem icon={Share2} onClick={share}>
                          Share profile
                        </MenuItem>
                        <MenuItem icon={Download} onClick={() => window.print()}>
                          Save to PDF
                        </MenuItem>
                        <MenuItem icon={Eye} onClick={() => setPreview(true)}>
                          View as visitor
                        </MenuItem>
                        <MenuItem icon={FileText} onClick={() => navigate('/resume')}>
                          Resume builder
                        </MenuItem>
                        <MenuItem icon={TrendingUp} onClick={() => navigate('/analytics')}>
                          Profile analytics
                        </MenuItem>
                      </Dropdown>
                    </>
                  ) : (
                    <>
                      {connection.state === 'none' && (
                        <Button icon={UserPlus} onClick={() => connect.mutate()} loading={connect.isPending}>
                          Connect
                        </Button>
                      )}
                      {connection.state === 'pending_received' && (
                        <Button icon={UserCheck} onClick={() => respond.mutate('accept')} loading={respond.isPending}>
                          Accept invitation
                        </Button>
                      )}
                      {connection.state === 'pending_sent' && (
                        <Button variant="secondary" icon={Check} onClick={() => respond.mutate('withdraw')} loading={respond.isPending}>
                          Pending
                        </Button>
                      )}
                      {connection.state === 'connected' && (
                        <Button variant="secondary" icon={MessageSquare} onClick={() => navigate(messageHref)}>
                          Message
                        </Button>
                      )}
                      {connection.state !== 'connected' && connection.state !== 'pending_sent' && (
                        <Button variant="secondary" icon={MessageSquare} onClick={() => navigate(messageHref)}>
                          Message
                        </Button>
                      )}
                      <Dropdown
                        trigger={
                          <IconButton label="More actions" className="border border-line bg-white">
                            <MoreHorizontal size={18} />
                          </IconButton>
                        }
                      >
                        <MenuItem icon={Share2} onClick={share}>
                          Share profile
                        </MenuItem>
                        <MenuItem icon={UserPlus} onClick={() => follow.mutate()}>
                          {connection.following ? 'Unfollow' : 'Follow'}
                        </MenuItem>
                        <MenuItem icon={Link2} onClick={() => copyLink(profile)}>
                          Copy profile link
                        </MenuItem>
                        <MenuItem icon={Lock} danger onClick={() => setBlockConfirm(true)}>
                          Block
                        </MenuItem>
                      </Dropdown>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-ink-900">{fullName}</h1>
                  {profile.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                      <BadgeCheck size={13} /> Verified
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[15px] text-ink-700">{profile.headline}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
                  {(profile.location || profile.country) && (
                    <span className="flex items-center gap-1">
                      <MapPin size={14} /> {[profile.location, profile.country && !String(profile.location || '').toLowerCase().includes(String(profile.country).toLowerCase()) ? profile.country : null].filter(Boolean).join(', ')}
                    </span>
                  )}
                  {profile.industry && (
                    <span className="flex items-center gap-1">
                      <Building2 size={14} /> {profile.industry}
                    </span>
                  )}
                  {profile.website && (
                    <a href={profile.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-700 hover:underline">
                      <Link2 size={14} /> {profile.website.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                  {connection.state === 'connected' && (
                    <Badge tone="success">Connected</Badge>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
                  <button type="button" onClick={() => setConnectionsModal(true)} className="text-brand-700 hover:underline">
                    {compactNumber(stats.connectionCount || 0)} connections
                  </button>
                  <button type="button" onClick={() => follow.mutate()} className="text-brand-700 hover:underline">
                    {compactNumber(stats.followerCount || 0)} followers
                  </button>
                  {isOwn && (
                    <Link to="/analytics" className="text-brand-700 hover:underline">
                      {compactNumber(stats.profileViews || 0)} profile views
                    </Link>
                  )}
                </div>

                {(profile.openTo || []).length > 0 && (
                  <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Open to</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {profile.openTo.map((item) => (
                        <span key={item} className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {!isOwn && connection.state === 'connected' && !connection.blocked && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="soft" icon={Sparkles} onClick={() => setRecommendModal(true)}>
                      Recommend
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* About */}
          {profile.about ? (
            <SectionShell icon={FileText} title="About">
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{profile.about}</p>
              {(profile.interests || []).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {profile.interests.map((i) => (
                    <span key={i} className="rounded-full bg-canvas px-2.5 py-1 text-xs text-ink-600">
                      {i}
                    </span>
                  ))}
                </div>
              )}
            </SectionShell>
          ) : (
            isOwn && (
              <SectionShell icon={FileText} title="About" action={<Button size="xs" variant="ghost" icon={Plus} onClick={() => setEditing(true)}>Add</Button>}>
                <p className="text-sm text-ink-500">Tell people what you do, what you care about, and what you are looking for.</p>
              </SectionShell>
            )
          )}

          {/* Experience */}
          <SectionShell
            id="experience"
            icon={Briefcase}
            title="Experience"
            count={profile.experience?.length || 0}
            action={
              isOwn && (
                <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'experience', item: null })}>
                  Add
                </Button>
              )
            }
          >
            {profile.experience?.length ? (
              <ul className="space-y-4">
                {profile.experience.map((x) => (
                  <li key={x._id} className="flex gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-canvas text-ink-500">
                      <Briefcase size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">{x.title}</p>
                          <p className="text-sm text-ink-600">
                            {x.company}
                            {x.employmentType ? ` · ${x.employmentType}` : ''}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-400">
                            {rangeLabel(x.startDate, x.endDate, x.current)}
                            {x.location ? ` · ${x.location}` : ''}
                          </p>
                        </div>
                        {isOwn && <ItemMenu type="experience" item={x} onEdit={setSectionModal} onDelete={deleteSection.mutate} />}
                      </div>
                      {x.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{x.description}</p>}
                      {(x.skills || []).length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {x.skills.map((s) => (
                            <span key={s} className="rounded-full bg-canvas px-2 py-0.5 text-xs text-ink-500">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">No experience added yet.</p>
            )}
          </SectionShell>

          {/* Education */}
          <SectionShell
            icon={GraduationCap}
            title="Education"
            count={profile.education?.length || 0}
            action={
              isOwn && (
                <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'education', item: null })}>
                  Add
                </Button>
              )
            }
          >
            {profile.education?.length ? (
              <ul className="space-y-4">
                {profile.education.map((x) => (
                  <li key={x._id} className="flex gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-canvas text-ink-500">
                      <GraduationCap size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">{x.institution}</p>
                          <p className="text-sm text-ink-600">{[x.degree, x.field].filter(Boolean).join(' · ')}</p>
                          <p className="mt-0.5 text-xs text-ink-400">
                            {rangeLabel(x.startDate, x.endDate)}
                            {x.grade ? ` · ${x.grade}` : ''}
                          </p>
                        </div>
                        {isOwn && <ItemMenu type="education" item={x} onEdit={setSectionModal} onDelete={deleteSection.mutate} />}
                      </div>
                      {x.activities && <p className="mt-1 text-sm text-ink-600">{x.activities}</p>}
                      {x.description && <p className="mt-1 whitespace-pre-line text-sm text-ink-600">{x.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">No education added yet.</p>
            )}
          </SectionShell>

          {/* Skills */}
          <SectionShell
            icon={Sparkles}
            title="Skills"
            count={skills.length}
            action={
              isOwn && (
                <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSkillModal(true)}>
                  Add skill
                </Button>
              )
            }
          >
            {skills.length ? (
              <div className="divide-y divide-line">
                {skills.map((s) => {
                  const mine = endorsedByMe(s.name);
                  return (
                    <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink-800">{s.name}</p>
                        <p className="text-xs text-ink-400">
                          {s.level} · {s.category} · {s.endorsements?.length || 0} endorsement{s.endorsements?.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isOwn ? (
                          <IconButton label={`Remove ${s.name}`} onClick={() => removeSkill.mutate(s._id)}>
                            <Trash2 size={14} />
                          </IconButton>
                        ) : connection.state === 'connected' ? (
                          <Button
                            size="xs"
                            variant={mine ? 'success' : 'secondary'}
                            icon={ThumbsUp}
                            disabled={mine || endorse.isPending}
                            onClick={() => endorse.mutate(s.name)}
                          >
                            {mine ? 'Endorsed' : 'Endorse'}
                          </Button>
                        ) : (
                          <span className="text-xs text-ink-300">Connect to endorse</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-ink-500">No skills added yet.</p>
            )}
          </SectionShell>

          {/* Certifications */}
          {profile.certifications?.length > 0 && (
            <SectionShell
              icon={BadgeCheck}
              title="Licenses & certifications"
              count={profile.certifications.length}
              action={
                isOwn && (
                  <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'certifications', item: null })}>
                    Add
                  </Button>
                )
              }
            >
              <ul className="space-y-4">
                {profile.certifications.map((x) => (
                  <li key={x._id} className="flex gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-canvas text-ink-500">
                      <BadgeCheck size={19} />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">{x.name}</p>
                          <p className="text-sm text-ink-600">{x.organization}</p>
                          <p className="text-xs text-ink-400">
                            Issued {monthYear(x.issueDate)}
                            {x.expirationDate ? ` · Expires ${monthYear(x.expirationDate)}` : ''}
                          </p>
                        </div>
                        {isOwn && <ItemMenu type="certifications" item={x} onEdit={setSectionModal} onDelete={deleteSection.mutate} />}
                      </div>
                      {x.credentialUrl && (
                        <a href={x.credentialUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                          Show credential <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </SectionShell>
          )}

          {isOwn && !profile.certifications?.length && (
            <SectionShell
              icon={BadgeCheck}
              title="Licenses & certifications"
              action={
                <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'certifications', item: null })}>
                  Add
                </Button>
              }
            >
              <p className="text-sm text-ink-500">Add certifications to show verified credentials.</p>
            </SectionShell>
          )}

          {/* Projects */}
          {profile.projects?.length > 0 && (
            <SectionShell
              icon={FolderKanban}
              title="Projects"
              count={profile.projects.length}
              action={
                isOwn && (
                  <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'projects', item: null })}>
                    Add
                  </Button>
                )
              }
            >
              <ul className="space-y-4">
                {profile.projects.map((x) => (
                  <li key={x._id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink-900">{x.title}</p>
                        <p className="text-xs text-ink-400">
                          {rangeLabel(x.startDate, x.endDate)}
                        </p>
                      </div>
                      {isOwn && <ItemMenu type="projects" item={x} onEdit={setSectionModal} onDelete={deleteSection.mutate} />}
                    </div>
                    {x.description && <p className="mt-1 whitespace-pre-line text-sm text-ink-600">{x.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {(x.technologies || []).map((t) => (
                        <span key={t} className="rounded-full bg-canvas px-2 py-0.5 text-xs text-ink-500">
                          {t}
                        </span>
                      ))}
                      {x.url && (
                        <a href={x.url} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-700 hover:underline">
                          View project
                        </a>
                      )}
                      {x.repoUrl && (
                        <a href={x.repoUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-700 hover:underline">
                          Repository
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </SectionShell>
          )}

          {/* Achievements */}
          {profile.achievements?.length > 0 && (
            <SectionShell
              icon={Award}
              title="Honors & achievements"
              count={profile.achievements.length}
              action={
                isOwn && (
                  <Button size="xs" variant="ghost" icon={Plus} onClick={() => setSectionModal({ open: true, type: 'achievements', item: null })}>
                    Add
                  </Button>
                )
              }
            >
              <ul className="space-y-4">
                {profile.achievements.map((x) => (
                  <li key={x._id} className="flex gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-canvas text-amber-600">
                      <Award size={19} />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">{x.title}</p>
                          <p className="text-sm text-ink-600">{[x.organization, x.type].filter(Boolean).join(' · ')}</p>
                          <p className="text-xs text-ink-400">{monthYear(x.date)}</p>
                        </div>
                        {isOwn && <ItemMenu type="achievements" item={x} onEdit={setSectionModal} onDelete={deleteSection.mutate} />}
                      </div>
                      {x.description && <p className="mt-1 text-sm text-ink-600">{x.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </SectionShell>
          )}

          {/* Recommendations */}
          <SectionShell icon={Users} title="Recommendations" count={recommendations?.data?.length || 0}>
            {recommendations?.data?.length ? (
              <ul className="space-y-4">
                {recommendations.data.map((r) => (
                  <li key={r._id} className="rounded-xl border border-line p-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={avatarUrl(r.from?.avatar)} name={r.from?.name} size={38} />
                      <div>
                        <Link to={profilePath(r.from)} className="text-sm font-semibold text-ink-900 hover:text-brand-700">
                          {r.from?.name || 'LINKUP member'}
                        </Link>
                        <p className="text-xs text-ink-400">
                          {r.from?.headline} {r.relationship ? `· ${r.relationship}` : ''}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-600">“{r.text}”</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">
                {isOwn ? 'Recommendations from your connections will appear here.' : 'No recommendations yet.'}
              </p>
            )}
          </SectionShell>

          {/* Activity */}
          <div>
            <h2 className="mb-3 px-1 text-lg font-semibold text-ink-900">Activity</h2>
            {data.posts?.length ? (
              <div className="space-y-4">
                {data.posts.map((post) => (
                  <PostCard key={post._id} post={post} onDeleted={refresh} />
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState icon={BookOpen} title="No recent activity" description={isOwn ? 'Posts you share will appear here.' : 'This member has not posted publicly yet.'} />
              </Card>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 no-print">
          {isOwn && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Profile strength</h3>
              <div className="mt-3">
                <Progress value={profile.profileCompletion || 0} />
                <p className="mt-2 text-xs text-ink-500">{profile.profileCompletion || 0}% complete</p>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-ink-500">
                {[
                  ['Profile photo', Boolean(profile.avatar)],
                  ['Cover image', Boolean(profile.cover)],
                  ['Headline', Boolean(profile.headline)],
                  ['About', Boolean(profile.about)],
                  ['Experience', profile.experience?.length > 0],
                  ['Education', profile.education?.length > 0],
                  ['Skills', skills.length > 0],
                ].map(([label, done]) => (
                  <li key={label} className="flex items-center justify-between gap-2">
                    <span>{label}</span>
                    {done ? <Check size={14} className="text-emerald-600" /> : <span className="text-ink-300">Missing</span>}
                  </li>
                ))}
              </ul>
              <Button className="mt-4 w-full" variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
                Improve profile
              </Button>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900">Profile details</h3>
            <ul className="mt-3 space-y-3 text-sm text-ink-600">
              {profile.email && (
                <li className="flex items-center gap-2">
                  <Mail size={15} className="text-ink-400" /> {profile.email}
                </li>
              )}
              {profile.phone && (
                <li className="flex items-center gap-2">
                  <MessageSquare size={15} className="text-ink-400" /> {profile.phone}
                </li>
              )}
              {profile.website && (
                <li className="flex items-center gap-2 break-all">
                  <Link2 size={15} className="shrink-0 text-ink-400" />
                  <a href={profile.website} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline">
                    {profile.website}
                  </a>
                </li>
              )}
              <li className="flex items-center gap-2">
                <CalendarDays size={15} className="text-ink-400" /> Joined {monthYear(profile.createdAt)}
              </li>
              <li className="flex items-center gap-2">
                <Users size={15} className="text-ink-400" /> {compactNumber(stats.followerCount || 0)} followers ·{' '}
                {compactNumber(stats.followingCount || 0)} following
              </li>
            </ul>
          </Card>

          {isOwn && profile.resume?.url && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Resume</h3>
              <a
                href={profile.resume.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center gap-2 text-sm text-brand-700 hover:underline"
              >
                <FileText size={15} /> {profile.resume.name || 'Resume.pdf'}
              </a>
              <p className="mt-1 text-xs text-ink-400">Updated {monthYear(profile.resume.updatedAt)}</p>
              <Button className="mt-3 w-full" size="sm" variant="secondary" icon={FileText} onClick={() => navigate('/resume')}>
                Open resume builder
              </Button>
            </Card>
          )}

          {!isOwn && alsoViewed?.data?.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">People also viewed</h3>
              <ul className="mt-3 space-y-3">
                {alsoViewed.data.map((p) => (
                  <li key={p._id}>
                    <Link to={profilePath(p)} className="flex items-center gap-2.5 hover:opacity-80">
                      <Avatar src={avatarUrl(p.avatar)} name={p.name} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-800">{p.name}</p>
                        <p className="truncate text-xs text-ink-400">{p.headline}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {connection.blocked && (
            <Card className="p-5">
              <p className="text-sm text-ink-600">You blocked this member.</p>
              <Button className="mt-3 w-full" size="sm" variant="secondary" onClick={() => unblock.mutate()} loading={unblock.isPending}>
                Unblock
              </Button>
            </Card>
          )}
        </aside>
      </div>

      {editing && <EditProfileModal open onClose={() => setEditing(false)} user={profile} />}
      {sectionModal.open && (
        <SectionFormModal
          open
          type={sectionModal.type}
          item={sectionModal.item}
          onClose={() => setSectionModal({ open: false, type: sectionModal.type, item: null })}
        />
      )}
      {skillModal && <SkillModal open onClose={() => setSkillModal(false)} />}
      {recommendModal && <RecommendModal open onClose={() => setRecommendModal(false)} userId={profile.id} />}
      <ConnectionsModal
        open={connectionsModal}
        onClose={() => setConnectionsModal(false)}
        username={profile.username}
        count={stats.connectionCount}
      />

      <Modal open={blockConfirm} onClose={() => setBlockConfirm(false)} title={`Block ${profile.name}?`}>
        <p className="text-sm text-ink-600">
          They will not be able to see your profile or contact you. This also removes any existing connection.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setBlockConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => block.mutate()} loading={block.isPending}>
            Block
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}

function ItemMenu({ type, item, onEdit, onDelete }) {
  return (
    <Dropdown
      trigger={
        <IconButton label="Edit entry" className="no-print">
          <MoreHorizontal size={16} />
        </IconButton>
      }
    >
      <MenuItem icon={Pencil} onClick={() => onEdit({ open: true, type, item })}>
        Edit
      </MenuItem>
      <MenuItem icon={Trash2} danger onClick={() => onDelete({ type, id: item._id })}>
        Delete
      </MenuItem>
    </Dropdown>
  );
}

async function copyLink(profile) {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}/profile/${profile.username}`);
    toastSuccess('Profile link copied');
  } catch {
    toastError('Could not copy link');
  }
}
