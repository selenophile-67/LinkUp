import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  CalendarDays,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, compactNumber, fullDate, salaryLabel, timeAgo, cn } from '../lib/utils';
import { toast, toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dropdown,
  EmptyState,
  ErrorState,
  Input,
  LoadingBlock,
  MenuItem,
  Modal,
  PageTabs,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';
import { PostCard } from '../components/Social';

const TYPE_TABS = [
  { key: 'all', label: 'All' },
  { key: 'post', label: 'Posts' },
  { key: 'article', label: 'Articles' },
  { key: 'job', label: 'Jobs' },
  { key: 'event', label: 'Events' },
];

function SavedPost({ entry, onRemove }) {
  return (
    <div className="relative">
      <PostCard post={entry.item} />
      <div className="absolute right-3 top-3">
        <Button size="xs" variant="secondary" icon={Trash2} onClick={() => onRemove(entry)}>
          Remove
        </Button>
      </div>
    </div>
  );
}

export default function Saved() {
  const queryClient = useQueryClient();
  const [type, setType] = useState('all');
  const [collection, setCollection] = useState('');
  const [collectionModal, setCollectionModal] = useState(null);
  const [collectionName, setCollectionName] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['saved', type, collection],
    queryFn: () => {
      const params = new URLSearchParams();
      if (type !== 'all') params.set('type', type);
      if (collection) params.set('collection', collection);
      return api.get(`/saved?${params.toString()}`);
    },
  });

  const collections = data?.data?.collections || [];
  const counts = data?.data?.counts || {};
  const grouped = data?.data?.grouped || { post: [], article: [], job: [], event: [] };
  const totalVisible = (grouped.post?.length || 0) + (grouped.article?.length || 0) + (grouped.job?.length || 0) + (grouped.event?.length || 0);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['saved'] });
    queryClient.invalidateQueries({ queryKey: ['feed'] });
    queryClient.invalidateQueries({ queryKey: ['jobs'] });
  };

  const remove = useMutation({
    mutationFn: (entry) => api.del(`/saved/${entry.savedId}`),
    onSuccess: () => {
      toastSuccess('Removed from saved items');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });

  const move = useMutation({
    mutationFn: ({ savedId, collectionId }) => api.post(`/saved/${savedId}/move`, { collectionId }),
    onSuccess: () => {
      toast('Collection updated');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });

  const createCollection = useMutation({
    mutationFn: () => api.post('/saved/collections', { name: collectionName }),
    onSuccess: () => {
      toastSuccess('Collection created');
      setCollectionModal(null);
      setCollectionName('');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });

  const renameCollection = useMutation({
    mutationFn: () => api.put(`/saved/collections/${collectionModal._id}`, { name: collectionName }),
    onSuccess: () => {
      toastSuccess('Collection renamed');
      setCollectionModal(null);
      setCollectionName('');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });

  const deleteCollection = useMutation({
    mutationFn: (id) => api.del(`/saved/collections/${id}`),
    onSuccess: () => {
      toastSuccess('Collection deleted');
      if (collection) setCollection('');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });

  const openNewCollection = () => {
    setCollectionName('');
    setCollectionModal({ mode: 'create' });
  };

  const openRenameCollection = (c) => {
    setCollectionName(c.name);
    setCollectionModal({ mode: 'rename', ...c });
  };

  const submitCollection = (e) => {
    e.preventDefault();
    if (!collectionName.trim()) return;
    if (collectionModal?.mode === 'rename') renameCollection.mutate();
    else createCollection.mutate();
  };

  const moveSelect = (entry) => (
    <select
      className="h-8 rounded-lg border border-line bg-white px-2 text-xs text-ink-600"
      value={entry.collection || ''}
      onChange={(e) => move.mutate({ savedId: entry.savedId, collectionId: e.target.value || undefined })}
    >
      <option value="">No collection</option>
      {collections.map((c) => (
        <option key={c._id} value={c._id}>
          {c.name}
        </option>
      ))}
    </select>
  );

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Saved items"
        description="Your personal library of posts, articles, jobs and events."
        action={
          <Button variant="secondary" icon={FolderPlus} onClick={openNewCollection}>
            New collection
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCollection('')}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-medium',
            !collection ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-500 hover:bg-canvas'
          )}
        >
          All collections
        </button>
        {collections.map((c) => (
          <span
            key={c._id}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium',
              collection === c._id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-500'
            )}
          >
            <button onClick={() => setCollection(c._id)}>
              {c.name} · {c.count}
            </button>
            <button onClick={() => openRenameCollection(c)} className="text-ink-300 hover:text-brand-700" aria-label="Rename collection">
              <Pencil size={11} />
            </button>
            <button
              onClick={() => {
                if (window.confirm(`Delete the “${c.name}” collection? Items will stay saved.`)) deleteCollection.mutate(c._id);
              }}
              className="text-ink-300 hover:text-rose-600"
              aria-label="Delete collection"
            >
              <Trash2 size={11} />
            </button>
          </span>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line px-2">
          <PageTabs
            tabs={TYPE_TABS.map((t) => ({ ...t, label: `${t.label}${counts[t.key] ? ` · ${counts[t.key]}` : ''}` }))}
            value={type}
            onChange={setType}
          />
        </div>

        {isLoading ? (
          <LoadingBlock label="Loading saved items" />
        ) : isError ? (
          <ErrorState message="Could not load saved items." onRetry={refetch} />
        ) : totalVisible === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Nothing saved yet"
            description="Save posts, articles, jobs and events to build your personal library."
            action={<Button onClick={() => window.location.assign('/jobs')}>Browse jobs</Button>}
          />
        ) : (
          <div className="space-y-7 p-5">
            {grouped.post?.length > 0 && (
              <section>
                <h2 className="mb-3 text-base font-semibold text-ink-900">Posts</h2>
                <div className="space-y-4">
                  {grouped.post.map((entry) => (
                    <div key={entry.savedId} className="relative">
                      <PostCard post={entry.item} />
                      <div className="absolute right-3 top-3 flex items-center gap-1.5">
                        {moveSelect(entry)}
                        <Button size="xs" variant="secondary" onClick={() => remove.mutate(entry)}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {grouped.article?.length > 0 && (
              <section>
                <h2 className="mb-3 text-base font-semibold text-ink-900">Articles</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {grouped.article.map((entry) => (
                    <Card key={entry.savedId} className="flex flex-col p-4">
                      <Badge tone="brand">{entry.item.category}</Badge>
                      <Link to={`/articles/${entry.item.slug}`} className="mt-2 line-clamp-2 font-semibold text-ink-900 hover:text-brand-700">
                        {entry.item.title}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-500">{entry.item.subtitle}</p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <span className="text-[11px] text-ink-400">{entry.item.readMinutes} min read · {entry.item.author?.name}</span>
                        <div className="flex items-center gap-1.5">
                          {moveSelect(entry)}
                          <Button size="xs" variant="ghost" onClick={() => remove.mutate(entry)}>
                            Remove
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {grouped.job?.length > 0 && (
              <section>
                <h2 className="mb-3 text-base font-semibold text-ink-900">Jobs</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {grouped.job.map((entry) => (
                    <Card key={entry.savedId} className="p-4">
                      <Link to={`/jobs/${entry.item._id}`} className="flex items-start gap-3">
                        {entry.item.company?.logo ? (
                          <img src={entry.item.company.logo} alt="" className="h-11 w-11 rounded-xl border border-line object-cover" />
                        ) : (
                          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 font-bold text-brand-700">
                            {(entry.item.company?.name || 'J')[0]}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink-900 hover:text-brand-700">{entry.item.title}</p>
                          <p className="truncate text-xs text-ink-500">
                            {entry.item.company?.name} · {entry.item.location || 'Flexible'}
                          </p>
                          {(entry.item.salaryMin || entry.item.salaryMax) && (
                            <p className="mt-0.5 text-xs font-medium text-ink-700">{salaryLabel(entry.item)}</p>
                          )}
                        </div>
                      </Link>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-ink-400">Saved {timeAgo(entry.savedAt)}</span>
                        <div className="flex items-center gap-1.5">
                          {moveSelect(entry)}
                          <Button size="xs" variant="ghost" onClick={() => remove.mutate(entry)}>
                            Remove
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {grouped.event?.length > 0 && (
              <section>
                <h2 className="mb-3 text-base font-semibold text-ink-900">Events</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {grouped.event.map((entry) => (
                    <Card key={entry.savedId} className="p-4">
                      <Link to={`/events/${entry.item.slug}`}>
                        <Badge tone="info">{entry.item.category}</Badge>
                        <p className="mt-2 font-semibold text-ink-900 hover:text-brand-700">{entry.item.title}</p>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {fullDate(entry.item.startsAt)} · {entry.item.online ? 'Online' : entry.item.location || 'In person'}
                        </p>
                      </Link>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-ink-400">Saved {timeAgo(entry.savedAt)}</span>
                        <div className="flex items-center gap-1.5">
                          {moveSelect(entry)}
                          <Button size="xs" variant="ghost" onClick={() => remove.mutate(entry)}>
                            Remove
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </Card>

      <Modal open={Boolean(collectionModal)} onClose={() => setCollectionModal(null)} title={collectionModal?.mode === 'rename' ? 'Rename collection' : 'New collection'}>
        <form onSubmit={submitCollection} className="space-y-4">
          <Input
            label="Collection name"
            required
            autoFocus
            value={collectionName}
            onChange={(e) => setCollectionName(e.target.value)}
            placeholder="e.g. Career research"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCollectionModal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={createCollection.isPending || renameCollection.isPending}>
              {collectionModal?.mode === 'rename' ? 'Save name' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
