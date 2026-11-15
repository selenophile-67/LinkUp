import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  Hash,
  Search,
  Sparkles,
  Users,
  UserSearch,
} from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, compactNumber, salaryLabel, timeAgo, readingTime } from '../lib/utils';
import { toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageTabs,
  Skeleton,
} from '../components/ui';
import { PageContainer } from '../components/layout';
import { PersonCard } from './Network';
import { PostCard } from '../components/Social';

const TYPES = [
  { key: 'all', label: 'All' },
  { key: 'people', label: 'People' },
  { key: 'posts', label: 'Posts' },
  { key: 'companies', label: 'Companies' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'groups', label: 'Groups' },
  { key: 'events', label: 'Events' },
  { key: 'articles', label: 'Articles' },
  { key: 'skills', label: 'Skills' },
];

function SectionHeader({ title, count, type, activeType, onShowAll }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-semibold text-ink-900">
        {title}
        {count > 0 && <span className="ml-1.5 text-sm font-normal text-ink-400">({count})</span>}
      </h2>
      {type && count > 0 && activeType === 'all' && (
        <button onClick={() => onShowAll(type)} className="text-sm font-medium text-brand-700 hover:underline">
          See all
        </button>
      )}
    </div>
  );
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const type = params.get('type') || 'all';
  const [input, setInput] = useState(q);
  const [connected, setConnected] = useState(new Set());
  const [following, setFollowing] = useState(new Set());

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['search', q, type],
    queryFn: () => api.get(`/search?q=${encodeURIComponent(q)}&type=${type}`),
    enabled: q.trim().length >= 2,
  });

  const { data: trending } = useQuery({
    queryKey: ['search-trending'],
    queryFn: () => api.get('/search/trending'),
    enabled: q.trim().length < 2,
  });

  const results = data?.data;
  const counts = data?.meta?.counts || {};

  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(params);
    if (input.trim()) next.set('q', input.trim());
    else next.delete('q');
    next.set('type', 'all');
    setParams(next);
  };

  const showType = (t) => {
    const next = new URLSearchParams(params);
    next.set('type', t);
    setParams(next);
  };

  const connect = useMutation({
    mutationFn: (person) => api.post('/connections/request', { userId: person._id }),
    onSuccess: (_, person) => {
      toastSuccess(`Invitation sent to ${person.name}`);
      setConnected((prev) => new Set(prev).add(person._id));
    },
    onError: (e) => toastError(e.message),
  });

  const follow = useMutation({
    mutationFn: (person) => api.post(`/users/${person._id}/follow`),
    onSuccess: (res, person) => {
      setFollowing((prev) => {
        const next = new Set(prev);
        if (res.data.following) next.add(person._id);
        else next.delete(person._id);
        return next;
      });
    },
    onError: (e) => toastError(e.message),
  });

  const showEmpty = q.trim().length >= 2 && results && !results.people.length && !results.posts.length && !results.companies.length &&
    !results.jobs.length && !results.groups.length && !results.events.length && !results.articles.length && !results.skills.length;

  return (
    <PageContainer size="lg">
      <h1 className="text-2xl font-bold tracking-tight text-ink-900">Search LINKUP</h1>
      <form onSubmit={submit} className="mt-3">
        <div className="relative">
          <Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="field h-12 w-full rounded-xl pl-11 pr-28 text-[15px]"
            placeholder="Search people, posts, jobs, companies, groups, events and articles"
            autoFocus
          />
          <Button type="submit" className="absolute right-1.5 top-1.5 h-9">
            Search
          </Button>
        </div>
      </form>

      <div className="mt-4 border-b border-line">
        <PageTabs
          tabs={TYPES.map((t) => ({
            ...t,
            label: t.key === 'all' ? t.label : `${t.label}${counts[t.key] ? ` · ${counts[t.key]}` : ''}`,
          }))}
          value={type}
          onChange={showType}
        />
      </div>

      {q.trim().length < 2 ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="p-6">
            <EmptyState
              icon={UserSearch}
              title="Search the whole network"
              description="Type at least two characters to search across people, posts, jobs, companies, groups, events, articles and skills."
            />
          </Card>
          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
              <Sparkles size={16} className="text-brand-600" /> Trending this week
            </h3>
            <div className="mt-3 space-y-2">
              {(trending?.data?.hashtags || []).map((h) => (
                <button
                  key={h.tag}
                  onClick={() => {
                    setInput(h.tag);
                    const next = new URLSearchParams();
                    next.set('q', h.tag);
                    next.set('type', 'posts');
                    setParams(next);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-canvas"
                >
                  <span className="flex items-center gap-1.5 text-sm text-ink-700">
                    <Hash size={14} className="text-ink-400" /> {h.tag}
                  </span>
                  <span className="text-xs text-ink-400">{h.posts} posts</span>
                </button>
              ))}
              {!trending?.data?.hashtags?.length && <p className="text-xs text-ink-400">No trending tags this week.</p>}
            </div>
            {(trending?.data?.articles || []).length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Most read articles</p>
                <ul className="mt-2 space-y-2">
                  {trending.data.articles.slice(0, 3).map((a) => (
                    <li key={a._id}>
                      <Link to={`/articles/${a.slug}`} className="line-clamp-2 text-sm text-ink-700 hover:text-brand-700">
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      ) : isLoading ? (
        <div className="mt-5 space-y-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="mt-3 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-2/3" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <div className="mt-5">
          <ErrorState message="Search failed. Please try again." onRetry={refetch} />
        </div>
      ) : showEmpty ? (
        <div className="mt-5">
          <Card>
            <EmptyState
              icon={Search}
              title={`No results for “${q}”`}
              description="Check the spelling or try a broader term, a skill, or a company name."
            />
          </Card>
        </div>
      ) : (
        <div className="mt-5 space-y-7">
          {results.people?.length > 0 && (
            <section>
              <SectionHeader title="People" count={counts.people} type="people" activeType={type} onShowAll={showType} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.people.map((p) => (
                  <PersonCard
                    key={p._id}
                    person={p}
                    compact
                    connected={connected.has(p._id)}
                    following={following.has(p._id)}
                    onConnect={(person) => connect.mutate(person)}
                    onFollow={(person) => follow.mutate(person)}
                    mutual={p.mutualConnections}
                  />
                ))}
              </div>
            </section>
          )}

          {results.posts?.length > 0 && (
            <section>
              <SectionHeader title="Posts" count={counts.posts} type="posts" activeType={type} onShowAll={showType} />
              <div className="space-y-4">
                {results.posts.map((post) => (
                  <PostCard key={post._id} post={post} />
                ))}
              </div>
            </section>
          )}

          {results.companies?.length > 0 && (
            <section>
              <SectionHeader title="Companies" count={counts.companies} type="companies" activeType={type} onShowAll={showType} />
              <div className="grid gap-3 sm:grid-cols-2">
                {results.companies.map((c) => (
                  <Card key={c._id} className="p-4">
                    <Link to={`/companies/${c.slug}`} className="flex items-center gap-3">
                      {c.logo ? (
                        <img src={c.logo} alt="" className="h-12 w-12 rounded-xl border border-line object-cover" />
                      ) : (
                        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 font-bold text-brand-700">{c.name[0]}</span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink-900 hover:text-brand-700">{c.name}</p>
                        <p className="truncate text-xs text-ink-500">{c.industry || 'Company'}</p>
                        <p className="text-[11px] text-ink-400">
                          {c.headquarters || 'Global'} · {compactNumber(c.followerCount)} followers
                        </p>
                      </div>
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.jobs?.length > 0 && (
            <section>
              <SectionHeader title="Jobs" count={counts.jobs} type="jobs" activeType={type} onShowAll={showType} />
              <div className="space-y-2">
                {results.jobs.map((j) => (
                  <Card key={j._id} className="p-4">
                    <Link to={`/jobs/${j._id}`} className="flex items-center gap-3">
                      {j.company?.logo ? (
                        <img src={j.company.logo} alt="" className="h-11 w-11 rounded-xl border border-line object-cover" />
                      ) : (
                        <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 font-bold text-brand-700">
                          {(j.company?.name || 'J')[0]}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink-900 hover:text-brand-700">{j.title}</p>
                        <p className="truncate text-xs text-ink-500">
                          {j.company?.name} · {j.location || 'Flexible'} · {j.workplace}
                        </p>
                      </div>
                      {(j.salaryMin || j.salaryMax) && <span className="hidden text-xs font-medium text-ink-600 sm:block">{salaryLabel(j)}</span>}
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.groups?.length > 0 && (
            <section>
              <SectionHeader title="Groups" count={counts.groups} type="groups" activeType={type} onShowAll={showType} />
              <div className="grid gap-3 sm:grid-cols-2">
                {results.groups.map((g) => (
                  <Card key={g._id} className="p-4">
                    <Link to={`/groups/${g.slug}`}>
                      <p className="font-semibold text-ink-900 hover:text-brand-700">{g.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{g.description}</p>
                      <p className="mt-1.5 text-[11px] text-ink-400">
                        {g.category} · {g.members?.filter((m) => m.status === 'active').length || 0} members
                      </p>
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.events?.length > 0 && (
            <section>
              <SectionHeader title="Events" count={counts.events} type="events" activeType={type} onShowAll={showType} />
              <div className="grid gap-3 sm:grid-cols-2">
                {results.events.map((e) => (
                  <Card key={e._id} className="p-4">
                    <Link to={`/events/${e.slug}`}>
                      <Badge tone="brand">{e.category}</Badge>
                      <p className="mt-2 font-semibold text-ink-900 hover:text-brand-700">{e.title}</p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {new Date(e.startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
                        {e.online ? 'Online' : e.location || 'In person'}
                      </p>
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.articles?.length > 0 && (
            <section>
              <SectionHeader title="Articles" count={counts.articles} type="articles" activeType={type} onShowAll={showType} />
              <div className="grid gap-3 sm:grid-cols-2">
                {results.articles.map((a) => (
                  <Card key={a._id} className="p-4">
                    <Link to={`/articles/${a.slug}`}>
                      <p className="line-clamp-2 font-semibold text-ink-900 hover:text-brand-700">{a.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-500">{a.subtitle}</p>
                      <p className="mt-2 flex items-center gap-2 text-[11px] text-ink-400">
                        <Avatar src={avatarUrl(a.author?.avatar)} name={a.author?.name} size={18} />
                        {a.author?.name} · {readingTime(a.content)} min read
                      </p>
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.skills?.length > 0 && (
            <section>
              <SectionHeader title="Skills" count={counts.skills} type="skills" activeType={type} onShowAll={showType} />
              <div className="flex flex-wrap gap-2">
                {results.skills.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setInput(s.name);
                      const next = new URLSearchParams();
                      next.set('q', s.name);
                      next.set('type', 'people');
                      setParams(next);
                    }}
                    className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                  >
                    {s.name} <span className="text-xs text-ink-400">· {s.count}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageContainer>
  );
}
