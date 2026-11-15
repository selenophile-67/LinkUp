import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Globe,
  Lock,
  LogOut,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toast, toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingBlock,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';
import { Composer, PostCard } from '../components/Social';

export function GroupFormModal({ open, onClose, group }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: group?.name || '',
    description: group?.description || '',
    privacy: group?.privacy || 'public',
    category: group?.category || 'Professional',
    rules: (group?.rules || []).join('\n'),
    cover: group?.cover || '',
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
    mutationFn: (payload) => (group ? api.put(`/groups/${group.slug}`, payload) : api.post('/groups', payload)),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group'] });
      toastSuccess(group ? 'Group updated' : 'Group created');
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      rules: form.rules.split('\n').map((r) => r.trim()).filter(Boolean),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={group ? 'Edit group' : 'Create a group'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Group name" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Design Systems Guild" />
        <Textarea
          label="Description"
          required
          rows={4}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="What is this group for, and who should join?"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Privacy" value={form.privacy} onChange={(e) => set('privacy', e.target.value)}>
            <option value="public">Public · anyone can join</option>
            <option value="private">Private · approval required</option>
          </Select>
          <Input label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Design, Engineering…" />
        </div>
        <Textarea label="Rules (one per line)" rows={4} value={form.rules} onChange={(e) => set('rules', e.target.value)} />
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
            {group ? 'Save changes' : 'Create group'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function Groups() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [mine, setMine] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['groups', search, mine],
    queryFn: () => api.get(`/groups?${search ? `q=${encodeURIComponent(search)}&` : ''}${mine ? 'mine=true&' : ''}limit=24`),
  });

  const groups = data?.data || [];

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Groups"
        description="Join communities of practice and learn with people who do what you do."
        action={
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            Create group
          </Button>
        }
      />

      <Card className="mb-4 flex flex-col gap-2 p-3 sm:flex-row">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-10 w-full pl-9" placeholder="Search groups by name or topic" />
        </form>
        <Button variant={mine ? 'primary' : 'secondary'} onClick={() => setMine((v) => !v)}>
          My groups
        </Button>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-24 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="Could not load groups." onRetry={refetch} />
      ) : groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title={mine ? 'You have not joined any groups yet' : 'No groups found'}
            description={mine ? 'Discover communities in the Groups directory.' : 'Try a different search term, or create the group you are missing.'}
            action={<Button onClick={() => setCreateOpen(true)}>Create a group</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <Card key={g._id} className="hover-lift overflow-hidden">
              <Link to={`/groups/${g.slug}`}>
                <div
                  className="h-24 bg-cover bg-center"
                  style={{
                    backgroundImage: g.cover
                      ? `url(${g.cover})`
                      : 'linear-gradient(120deg, #356dff 0%, #7c9cff 60%, #dbe6ff 100%)',
                  }}
                />
              </Link>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/groups/${g.slug}`} className="min-w-0">
                    <p className="truncate font-semibold text-ink-900 hover:text-brand-700">{g.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-400">
                      {g.privacy === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                      {g.privacy === 'private' ? 'Private group' : 'Public group'} · {g.memberCount || 0} members
                    </p>
                  </Link>
                  {g.isMember && <Badge tone="success">Member</Badge>}
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-500">{g.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Avatar src={avatarUrl(g.owner?.avatar)} name={g.owner?.name} size={24} />
                    <span className="text-[11px] text-ink-400">by {g.owner?.name}</span>
                  </div>
                  <Link to={`/groups/${g.slug}`} className="text-xs font-medium text-brand-700 hover:underline">
                    View group
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {createOpen && <GroupFormModal open onClose={() => setCreateOpen(false)} />}
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Detail                                                              */
/* ------------------------------------------------------------------ */

export function GroupDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuth((s) => s.user);
  const [editOpen, setEditOpen] = useState(false);
  const [tab, setTab] = useState('discussion');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['group', slug],
    queryFn: () => api.get(`/groups/${slug}`),
  });

  const group = data?.data;
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['group', slug] });
    queryClient.invalidateQueries({ queryKey: ['groups'] });
  };

  const join = useMutation({
    mutationFn: () => api.post(`/groups/${group._id}/join`),
    onSuccess: (res) => {
      toast(res.data.status === 'pending' ? 'Join request sent for approval' : `You joined ${group.name}`);
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const leave = useMutation({
    mutationFn: () => api.post(`/groups/${group._id}/leave`),
    onSuccess: () => {
      toast('You left the group');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const approve = useMutation({
    mutationFn: ({ userId, action }) => api.post(`/groups/${group._id}/members/${userId}/respond`, { action }),
    onSuccess: () => {
      toastSuccess('Membership updated');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  const pin = useMutation({
    mutationFn: (postId) => api.post(`/groups/${group._id}/posts/${postId}/pin`),
    onSuccess: () => refresh(),
    onError: (e) => toastError(e.message),
  });

  const removePost = useMutation({
    mutationFn: (postId) => api.del(`/groups/${group._id}/posts/${postId}`),
    onSuccess: () => {
      toastSuccess('Post removed');
      refresh();
    },
    onError: (e) => toastError(e.message),
  });

  if (isLoading) {
    return (
      <PageContainer size="lg">
        <LoadingBlock label="Loading group" />
      </PageContainer>
    );
  }

  if (isError || !group) {
    return (
      <PageContainer size="md">
        <ErrorState message="This group could not be found." onRetry={refetch} />
      </PageContainer>
    );
  }

  const limited = group.limited;
  const activeMembers = (group.members || []).filter((m) => m.status === 'active');
  const pendingMembers = group.pendingMembers || [];
  const myRole = group.role;
  const isModerator = group.isModerator;

  return (
    <PageContainer size="lg">
      <Card className="overflow-hidden">
        <div
          className="h-44 bg-cover bg-center"
          style={{
            backgroundImage: group.cover
              ? `url(${group.cover})`
              : 'linear-gradient(120deg, #0f2e78 0%, #356dff 60%, #9cc0ff 100%)',
          }}
        />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink-900">{group.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                <span className="flex items-center gap-1">
                  {group.privacy === 'private' ? <Lock size={14} /> : <Globe size={14} />}
                  {group.privacy === 'private' ? 'Private group' : 'Public group'}
                </span>
                <span className="flex items-center gap-1">
                  <Users size={14} /> {group.memberCount || activeMembers.length} members
                </span>
                {group.category && <span>{group.category}</span>}
                {myRole && <Badge tone="brand">{myRole}</Badge>}
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">{group.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isModerator && (
                <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                  Edit group
                </Button>
              )}
              {group.status === 'pending' ? (
                <Button variant="secondary" disabled>
                  Request pending
                </Button>
              ) : group.isMember ? (
                myRole !== 'owner' && (
                  <Button variant="secondary" icon={LogOut} onClick={() => leave.mutate()} loading={leave.isPending}>
                    Leave group
                  </Button>
                )
              ) : (
                <Button icon={Plus} onClick={() => join.mutate()} loading={join.isPending}>
                  {group.privacy === 'private' ? 'Request to join' : 'Join group'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {limited ? (
        <Card className="mt-4">
          <EmptyState
            icon={Lock}
            title="This group is private"
            description="Request to join to see discussions, members and rules."
            action={
              group.status === 'pending' ? (
                <Button variant="secondary" disabled>
                  Request pending approval
                </Button>
              ) : (
                <Button onClick={() => join.mutate()} loading={join.isPending}>
                  Request to join
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            {group.isMember && (
              <Composer
                groupId={group._id}
                placeholder={`Share something with ${group.name}…`}
                onPosted={refresh}
              />
            )}

            {isModerator && pendingMembers.length > 0 && (
              <Card className="p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                  <Shield size={16} className="text-brand-600" /> Membership requests ({pendingMembers.length})
                </h2>
                <ul className="mt-3 space-y-3">
                  {pendingMembers.map((m) => (
                    <li key={m.user?._id} className="flex items-center gap-3">
                      <Avatar src={avatarUrl(m.user?.avatar)} name={m.user?.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <Link to={`/profile/${m.user?.username}`} className="block truncate text-sm font-medium text-ink-800 hover:text-brand-700">
                          {m.user?.name}
                        </Link>
                        <p className="truncate text-xs text-ink-400">{m.user?.headline}</p>
                      </div>
                      <Button size="xs" icon={Check} onClick={() => approve.mutate({ userId: m.user?._id, action: 'accept' })}>
                        Approve
                      </Button>
                      <Button size="xs" variant="secondary" onClick={() => approve.mutate({ userId: m.user?._id, action: 'reject' })}>
                        Decline
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink-900">Discussion</h2>
            </div>

            {group.posts?.length ? (
              <div className="space-y-4">
                {group.posts.map((post) => (
                  <div key={post._id} className="relative">
                    {isModerator && (
                      <div className="mb-1.5 flex items-center justify-end gap-1">
                        <Button
                          size="xs"
                          variant={post.pinned ? 'soft' : 'ghost'}
                          icon={Pin}
                          onClick={() => pin.mutate(post._id)}
                        >
                          {post.pinned ? 'Pinned' : 'Pin'}
                        </Button>
                        <Button size="xs" variant="ghost" icon={Trash2} onClick={() => removePost.mutate(post._id)}>
                          Remove
                        </Button>
                      </div>
                    )}
                    {post.pinned && !isModerator && (
                      <div className="mb-1.5 flex items-center gap-1 text-xs font-medium text-brand-700">
                        <Pin size={12} /> Pinned by moderators
                      </div>
                    )}
                    <PostCard post={post} onDeleted={refresh} />
                  </div>
                ))}
              </div>
            ) : (
              <Card>
                <EmptyState icon={Users} title="No discussions yet" description="Start the first conversation in this group." />
              </Card>
            )}
          </div>

          <aside className="space-y-4">
            {group.rules?.length > 0 && (
              <Card className="p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                  <Shield size={15} className="text-ink-400" /> Group rules
                </h3>
                <ol className="mt-3 space-y-2 text-sm text-ink-600">
                  {group.rules.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="font-semibold text-ink-400">{i + 1}.</span>
                      {r}
                    </li>
                  ))}
                </ol>
              </Card>
            )}

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Members</h3>
              <ul className="mt-3 space-y-3">
                {activeMembers.slice(0, 12).map((m) => (
                  <li key={m.user?._id} className="flex items-center gap-2.5">
                    <Avatar src={avatarUrl(m.user?.avatar)} name={m.user?.name} size={32} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/profile/${m.user?.username}`} className="block truncate text-sm font-medium text-ink-800 hover:text-brand-700">
                        {m.user?.name}
                      </Link>
                      <p className="truncate text-[11px] text-ink-400">{m.role === 'owner' ? 'Owner' : m.role !== 'member' ? m.role : m.user?.headline}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-ink-400">
                {group.memberCount || activeMembers.length} active member{(group.memberCount || activeMembers.length) === 1 ? '' : 's'}
              </p>
            </Card>

            {group.owner && (
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-ink-900">Created by</h3>
                <Link to={`/profile/${group.owner.username}`} className="mt-3 flex items-center gap-3 hover:opacity-80">
                  <Avatar src={avatarUrl(group.owner.avatar)} name={group.owner.name} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-800">{group.owner.name}</p>
                    <p className="truncate text-xs text-ink-400">{group.owner.headline}</p>
                  </div>
                </Link>
              </Card>
            )}
          </aside>
        </div>
      )}

      {editOpen && <GroupFormModal open onClose={() => setEditOpen(false)} group={group} />}
    </PageContainer>
  );
}
