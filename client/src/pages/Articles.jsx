import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  Bold,
  BookOpen,
  Bookmark,
  Clock,
  Eye,
  Heading2,
  Heart,
  Italic,
  Link2,
  List,
  ListOrdered,
  MessageSquare,
  Pencil,
  Quote,
  Redo2,
  Search,
  Send,
  Share2,
  Trash2,
  Underline,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, compactNumber, timeAgo, readingTime, cn } from '../lib/utils';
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
  Skeleton,
  Textarea,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const CATEGORIES = ['All', 'Career', 'Design', 'Engineering', 'Product', 'Data', 'Marketing'];

const sanitize = (html) => DOMPurify.sanitize(html || '', { USE_PROFILES: { html: true } });

function ArticleCard({ article }) {
  return (
    <Card className="hover-lift flex flex-col overflow-hidden">
      <Link to={`/articles/${article.slug}`}>
        {article.cover ? (
          <img src={article.cover} alt="" className="h-40 w-full object-cover" />
        ) : (
          <div className="grid h-40 w-full place-items-center bg-gradient-to-br from-brand-700 to-brand-400 text-white">
            <BookOpen size={34} className="opacity-70" />
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">{article.category}</Badge>
          {article.tags?.slice(0, 2).map((t) => (
            <span key={t} className="text-[11px] text-ink-400">
              #{t}
            </span>
          ))}
        </div>
        <Link to={`/articles/${article.slug}`} className="mt-2">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink-900 hover:text-brand-700">{article.title}</h3>
        </Link>
        {article.subtitle && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-500">{article.subtitle}</p>}
        <div className="mt-auto flex items-center gap-2 pt-4">
          <Avatar src={avatarUrl(article.author?.avatar)} name={article.author?.name} size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink-700">{article.author?.name}</p>
            <p className="truncate text-[11px] text-ink-400">
              {readingTime(article.content)} min read · {timeAgo(article.publishedAt || article.createdAt)}
            </p>
          </div>
          <span className="flex items-center gap-1 text-[11px] text-ink-400">
            <Eye size={11} /> {compactNumber(article.views || 0)}
          </span>
        </div>
      </div>
    </Card>
  );
}

export function Articles() {
  const me = useAuth((s) => s.user);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [mine, setMine] = useState(false);
  const [popular, setPopular] = useState(false);

  const query = useInfiniteQuery({
    queryKey: ['articles', search, category, mine, popular],
    queryFn: ({ pageParam = 1 }) => {
      const params = new URLSearchParams();
      if (search) params.set('q', search);
      if (category !== 'All') params.set('category', category);
      if (mine && me?.username) params.set('author', me.username);
      if (popular) params.set('sort', 'popular');
      params.set('page', pageParam);
      params.set('limit', '9');
      return api.get(`/articles?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.page || 1) + 1 : undefined),
  });

  const articles = query.data?.pages.flatMap((p) => p.data) || [];

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Articles"
        description="Long-form thinking from people building, hiring and learning on LINKUP."
        action={
          <Button icon={Pencil} onClick={() => window.location.assign('/articles/new')}>
            Write an article
          </Button>
        }
      />

      <Card className="mb-4 space-y-3 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <form
            className="relative flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(q);
            }}
          >
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-10 w-full pl-9" placeholder="Search articles and tags" />
          </form>
          <div className="flex gap-2">
            <Button variant={popular ? 'soft' : 'secondary'} size="sm" onClick={() => setPopular((v) => !v)}>
              Most read
            </Button>
            <Button variant={mine ? 'soft' : 'secondary'} size="sm" onClick={() => setMine((v) => !v)}>
              My articles
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition',
                category === c ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-500 hover:bg-canvas'
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </Card>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-40 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </Card>
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message="Could not load articles." onRetry={query.refetch} />
      ) : articles.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title={mine ? 'You have not written anything yet' : 'No articles found'}
            description={mine ? 'Your drafts and published articles will appear here.' : 'Try another category or search term.'}
            action={<Button onClick={() => window.location.assign('/articles/new')}>Write an article</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <ArticleCard key={a._id} article={a} />
            ))}
          </div>
          {query.hasNextPage && (
            <div className="mt-5 text-center">
              <Button variant="secondary" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
                Load more articles
              </Button>
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Detail                                                              */
/* ------------------------------------------------------------------ */

function ArticleComments({ slug, articleId, authorId }) {
  const me = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['article-comments', slug],
    queryFn: () => api.get(`/articles/${slug}/comments`),
  });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['article-comments', slug] });
    queryClient.invalidateQueries({ queryKey: ['article', slug] });
  };
  const add = useMutation({
    mutationFn: () => api.post(`/articles/${slug}/comments`, { content }),
    onSuccess: () => {
      setContent('');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });
  const remove = useMutation({
    mutationFn: (id) => api.del(`/article-comments/${id}`),
    onSuccess: () => {
      toastSuccess('Comment deleted');
      invalidate();
    },
    onError: (e) => toastError(e.message),
  });
  const comments = data?.data || [];

  return (
    <Card className="p-5 sm:p-6" id="comments">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-900">
        <MessageSquare size={18} className="text-ink-400" /> Comments ({comments.length})
      </h2>

      <div className="mt-4 flex gap-3">
        <Avatar src={avatarUrl(me?.avatar)} name={me?.name} size={36} />
        <div className="flex-1">
          <Textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Add to the conversation…"
          />
          <div className="mt-2 flex justify-end">
            <Button size="sm" icon={Send} onClick={() => add.mutate()} loading={add.isPending} disabled={!content.trim()}>
              Comment
            </Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading comments" />
      ) : comments.length === 0 ? (
        <p className="mt-5 text-sm text-ink-500">No comments yet. Start the discussion.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {comments.map((c) => {
            const canDelete = me && (String(c.author?._id) === String(me.id) || String(authorId) === String(me.id) || me.role === 'admin');
            return (
              <li key={c._id} className="flex gap-3">
                <Link to={`/profile/${c.author?.username}`}>
                  <Avatar src={avatarUrl(c.author?.avatar)} name={c.author?.name} size={34} />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="rounded-xl bg-canvas px-3.5 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link to={`/profile/${c.author?.username}`} className="text-sm font-semibold text-ink-900 hover:text-brand-700">
                          {c.author?.name}
                        </Link>
                        <p className="text-[11px] text-ink-400">{c.author?.headline}</p>
                      </div>
                      {canDelete && (
                        <IconButton label="Delete comment" onClick={() => remove.mutate(c._id)} className="h-7 w-7">
                          <Trash2 size={13} />
                        </IconButton>
                      )}
                    </div>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-ink-700">{c.content}</p>
                  </div>
                  <p className="mt-1 pl-1 text-[11px] text-ink-400">{timeAgo(c.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function ArticleDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuth((s) => s.user);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['article', slug],
    queryFn: () => api.get(`/articles/${slug}`),
  });

  const article = data?.data;
  const isAuthor = article && me && (String(article.author?._id) === String(me.id) || me.role === 'admin');

  const like = useMutation({
    mutationFn: () => api.post(`/articles/${article._id}/react`),
    onSuccess: (res) => {
      queryClient.setQueryData(['article', slug], (old) =>
        old ? { ...old, data: { ...old.data, likeCount: res.data.likeCount, myReaction: res.data.liked ? 'like' : null } } : old
      );
    },
    onError: (e) => toastError(e.message),
  });

  const save = useMutation({
    mutationFn: () => api.post(`/articles/${slug}/bookmark`),
    onSuccess: (res) => {
      queryClient.setQueryData(['article', slug], (old) =>
        old ? { ...old, data: { ...old.data, isSaved: res.data.saved } } : old
      );
      toast(res.data.saved ? 'Saved to your reading list' : 'Removed from saved');
    },
    onError: (e) => toastError(e.message),
  });

  const remove = useMutation({
    mutationFn: () => api.del(`/articles/${article._id}`),
    onSuccess: () => {
      toastSuccess('Article deleted');
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      navigate('/articles');
    },
    onError: (e) => toastError(e.message),
  });

  const share = async () => {
    const url = `${window.location.origin}/articles/${article.slug}`;
    try {
      if (navigator.share) await navigator.share({ title: article.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toastSuccess('Article link copied');
      }
    } catch {
      /* dismissed */
    }
  };

  if (isLoading) {
    return (
      <PageContainer size="md">
        <LoadingBlock label="Loading article" />
      </PageContainer>
    );
  }

  if (isError || !article) {
    return (
      <PageContainer size="md">
        <ErrorState message="This article could not be found." onRetry={refetch} />
      </PageContainer>
    );
  }

  return (
    <PageContainer size="md">
      <button onClick={() => navigate('/articles')} className="mb-3 flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
        <ArrowLeft size={15} /> All articles
      </button>

      <article>
        <Card className="overflow-hidden">
          {article.cover ? (
            <img src={article.cover} alt="" className="h-64 w-full object-cover sm:h-80" />
          ) : (
            <div className="grid h-40 place-items-center bg-gradient-to-br from-brand-700 to-brand-400">
              <BookOpen size={36} className="text-white/70" />
            </div>
          )}
          <div className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{article.category}</Badge>
              {(article.tags || []).map((t) => (
                <Link key={t} to={`/articles?tag=${t}`} className="text-xs text-ink-400 hover:text-brand-700">
                  #{t}
                </Link>
              ))}
            </div>
            <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-ink-900">{article.title}</h1>
            {article.subtitle && <p className="mt-2 text-lg leading-relaxed text-ink-600">{article.subtitle}</p>}

            <div className="mt-5 flex flex-wrap items-center gap-4 border-b border-line pb-5">
              <Link to={`/profile/${article.author?.username}`} className="flex items-center gap-2.5 hover:opacity-80">
                <Avatar src={avatarUrl(article.author?.avatar)} name={article.author?.name} size={44} />
                <div>
                  <p className="text-sm font-semibold text-ink-900">{article.author?.name}</p>
                  <p className="text-xs text-ink-500">{article.author?.headline}</p>
                </div>
              </Link>
              <span className="text-xs text-ink-400">
                {timeAgo(article.publishedAt || article.createdAt)} · {readingTime(article.content)} min read ·{' '}
                {compactNumber(article.views || 0)} views
              </span>
            </div>

            <div className="article-content mt-6" dangerouslySetInnerHTML={{ __html: sanitize(article.content) }} />

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={article.myReaction ? 'soft' : 'secondary'}
                  icon={Heart}
                  onClick={() => like.mutate()}
                  loading={like.isPending}
                >
                  {article.likeCount || 0} Like{article.likeCount === 1 ? '' : 's'}
                </Button>
                <Button variant="secondary" icon={Bookmark} onClick={() => save.mutate()} loading={save.isPending}>
                  {article.isSaved ? 'Saved' : 'Save'}
                </Button>
                <Button variant="secondary" icon={Share2} onClick={share}>
                  Share
                </Button>
                <a href="#comments" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm text-ink-800 hover:bg-ink-50">
                  <MessageSquare size={15} /> {article.commentCount || 0}
                </a>
              </div>
              {isAuthor && (
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" icon={Pencil} onClick={() => navigate(`/articles/${article.slug}/edit`)}>
                    Edit
                  </Button>
                  <Button variant="danger-soft" size="sm" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                    Delete
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      </article>

      <div className="mt-4">
        <ArticleComments slug={article.slug} articleId={article._id} authorId={article.author?._id} />
      </div>

      {article.related?.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-semibold text-ink-900">Related reading</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {article.related.map((r) => (
              <Link key={r._id} to={`/articles/${r.slug}`} className="group">
                <Card className="h-full overflow-hidden hover-lift">
                  {r.cover ? (
                    <img src={r.cover} alt="" className="h-24 w-full object-cover" />
                  ) : (
                    <div className="h-24 bg-gradient-to-br from-brand-600 to-brand-300" />
                  )}
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900 group-hover:text-brand-700">{r.title}</p>
                    <p className="mt-1 text-[11px] text-ink-400">
                      {readingTime(r.content)} min · {compactNumber(r.views || 0)} views
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete this article?">
        <p className="text-sm text-ink-600">“{article.title}”, its comments and reactions will be permanently deleted.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => remove.mutate()} loading={remove.isPending}>
            Delete article
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

function ToolbarButton({ onClick, children, label }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-lg text-ink-600 hover:bg-ink-100"
    >
      {children}
    </button>
  );
}

function RichEditor({ value, onChange, placeholder }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== (value || '')) {
      ref.current.innerHTML = value || '';
    }
  }, [value]);

  const exec = (command, arg) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    onChange(ref.current?.innerHTML || '');
  };

  const addLink = () => {
    const url = window.prompt('Link URL');
    if (url) exec('createLink', url);
  };

  return (
    <div className="rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line px-2 py-1.5">
        <ToolbarButton label="Bold" onClick={() => exec('bold')}>
          <Bold size={15} />
        </ToolbarButton>
        <ToolbarButton label="Italic" onClick={() => exec('italic')}>
          <Italic size={15} />
        </ToolbarButton>
        <ToolbarButton label="Underline" onClick={() => exec('underline')}>
          <Underline size={15} />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-line" />
        <ToolbarButton label="Heading" onClick={() => exec('formatBlock', '<h2>')}>
          <Heading2 size={15} />
        </ToolbarButton>
        <ToolbarButton label="Quote" onClick={() => exec('formatBlock', '<blockquote>')}>
          <Quote size={15} />
        </ToolbarButton>
        <ToolbarButton label="Paragraph" onClick={() => exec('formatBlock', '<p>')}>
          <span className="text-[11px] font-semibold">P</span>
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-line" />
        <ToolbarButton label="Bulleted list" onClick={() => exec('insertUnorderedList')}>
          <List size={15} />
        </ToolbarButton>
        <ToolbarButton label="Numbered list" onClick={() => exec('insertOrderedList')}>
          <ListOrdered size={15} />
        </ToolbarButton>
        <ToolbarButton label="Link" onClick={addLink}>
          <Link2 size={15} />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-line" />
        <ToolbarButton label="Undo" onClick={() => exec('undo')}>
          <Undo2 size={15} />
        </ToolbarButton>
        <ToolbarButton label="Redo" onClick={() => exec('redo')}>
          <Redo2 size={15} />
        </ToolbarButton>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        onInput={() => onChange(ref.current?.innerHTML || '')}
        className="article-content min-h-[320px] px-4 py-3 outline-none empty:before:text-ink-300 empty:before:content-[attr(data-placeholder)]"
        data-placeholder={placeholder}
      />
    </div>
  );
}

export function ArticleEditor() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuth((s) => s.user);
  const editing = Boolean(slug);

  const { data: mine, isLoading: loadingMine } = useQuery({
    queryKey: ['my-articles'],
    queryFn: () => api.get('/articles/me'),
    enabled: editing,
  });

  const existing = editing ? (mine?.data || []).find((a) => a.slug === slug) : null;

  const [form, setForm] = useState({ title: '', subtitle: '', category: 'Career', tags: '', status: 'published', cover: '' });
  const [content, setContent] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [ready, setReady] = useState(!editing);

  useEffect(() => {
    if (existing && !ready) {
      setForm({
        title: existing.title || '',
        subtitle: existing.subtitle || '',
        category: existing.category || 'Career',
        tags: (existing.tags || []).join(', '),
        status: existing.status || 'published',
        cover: existing.cover || '',
      });
      setContent(existing.content || '');
      setReady(true);
    }
  }, [existing, ready]);

  const uploadCover = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.upload(file, 'cover');
      setForm((f) => ({ ...f, cover: res.data.url }));
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: (status) =>
      editing
        ? api.put(`/articles/${existing._id}`, {
            ...form,
            status,
            content,
            tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
          })
        : api.post('/articles', {
            ...form,
            status,
            content,
            tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
          }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      toastSuccess(res.data.status === 'published' ? 'Article published' : 'Draft saved');
      if (res.data.status === 'published') navigate(`/articles/${res.data.slug}`);
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) return setError('Give your article a title');
    if (String(content).replace(/<[^>]+>/g, '').trim().length < 30) return setError('Write at least a short paragraph');
    save.mutate(form.status);
  };

  if (editing && loadingMine) {
    return (
      <PageContainer size="md">
        <LoadingBlock label="Loading draft" />
      </PageContainer>
    );
  }

  if (editing && !existing) {
    return (
      <PageContainer size="md">
        <EmptyState
          icon={BookOpen}
          title="Article not found in your library"
          description="You can only edit articles that you wrote."
          action={<Button onClick={() => navigate('/articles')}>Back to articles</Button>}
        />
      </PageContainer>
    );
  }

  if (!ready) return <PageContainer size="md"><LoadingBlock /></PageContainer>;

  return (
    <PageContainer size="md">
      <PageHeader
        title={editing ? 'Edit article' : 'Write an article'}
        description="Share a perspective that helps other professionals think differently."
        action={
          <Button variant="secondary" onClick={() => navigate('/articles')}>
            Cancel
          </Button>
        }
      />

      <form onSubmit={submit} className="space-y-4">
        <Card className="space-y-4 p-5">
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="A specific, honest headline"
          />
          <Input
            label="Subtitle"
            value={form.subtitle}
            onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
            placeholder="One sentence that tells readers what they will get"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="article-category">
                Category
              </label>
              <select
                id="article-category"
                className="field"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <Input
              label="Tags (comma separated)"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="career, hiring, design"
            />
          </div>
          <div>
            <p className="label">Cover image</p>
            <div className="flex flex-wrap items-center gap-3">
              {form.cover ? (
                <img src={form.cover} alt="Cover preview" className="h-16 w-28 rounded-lg border border-line object-cover" />
              ) : (
                <div className="grid h-16 w-28 place-items-center rounded-lg border border-dashed border-line text-ink-300">
                  <Upload size={18} />
                </div>
              )}
              <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50">
                {uploading ? 'Uploading…' : form.cover ? 'Replace image' : 'Upload cover'}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadCover(e.target.files?.[0])} />
              </label>
              {form.cover && (
                <button type="button" onClick={() => setForm((f) => ({ ...f, cover: '' }))} className="text-xs text-ink-400 hover:text-rose-600">
                  Remove
                </button>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="label mb-0">Article body</p>
            <div className="flex items-center gap-2">
              <Button size="xs" variant="ghost" onClick={() => setPreview(true)}>
                Preview
              </Button>
              <span className="text-xs text-ink-400">{readingTime(content)} min read</span>
            </div>
          </div>
          <RichEditor value={content} onChange={setContent} placeholder="Start writing. Use the toolbar for headings, lists and links." />
        </Card>

        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            className="field w-auto"
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
          >
            <option value="published">Publish now</option>
            <option value="draft">Save as draft</option>
          </select>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => save.mutate('draft')} loading={save.isPending && save.variables === 'draft'}>
              Save draft
            </Button>
            <Button type="submit" loading={save.isPending && save.variables === form.status}>
              {form.status === 'published' ? (editing ? 'Update & publish' : 'Publish article') : 'Save draft'}
            </Button>
          </div>
        </div>
      </form>

      <Modal open={preview} onClose={() => setPreview(false)} title="Preview" size="lg">
        <div className="max-h-[70vh] overflow-y-auto">
          <h1 className="text-2xl font-bold text-ink-900">{form.title || 'Untitled article'}</h1>
          {form.subtitle && <p className="mt-1 text-ink-600">{form.subtitle}</p>}
          <p className="mt-2 text-xs text-ink-400">
            {me?.name} · {readingTime(content)} min read
          </p>
          <div className="article-content mt-4" dangerouslySetInnerHTML={{ __html: sanitize(content) }} />
        </div>
      </Modal>
    </PageContainer>
  );
}
