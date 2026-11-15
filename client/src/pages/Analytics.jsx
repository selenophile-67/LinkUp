import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Eye,
  MessageSquare,
  MousePointerClick,
  Search,
  Share2,
  TrendingDown,
  TrendingUp,
  Users,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import { compactNumber, timeAgo, reactionMeta, cn } from '../lib/utils';
import { toastError } from '../store/ui';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Modal,
  Skeleton,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const PERIODS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const CHART_COLORS = ['#356dff', '#10b981', '#f59e0b', '#8b5cf6'];

const prettyDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

function Delta({ value }) {
  if (value === 0) return <span className="text-xs text-ink-400">No change vs. previous period</span>;
  const positive = value > 0;
  return (
    <span className={cn('flex items-center gap-1 text-xs font-medium', positive ? 'text-emerald-700' : 'text-rose-600')}>
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? '+' : ''}
      {value}% vs. previous period
    </span>
  );
}

function MetricCard({ label, value, hint, icon: Icon }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold text-ink-900">{value}</p>
      {hint && <div className="mt-0.5">{hint}</div>}
    </Card>
  );
}

function PostAnalyticsModal({ open, onClose, postId }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['post-analytics', postId],
    queryFn: () => api.get(`/analytics/posts/${postId}`),
    enabled: open && Boolean(postId),
  });
  const a = data?.data;
  const chart = (a?.commentTimeline || []).map((p) => ({ ...p, label: prettyDate(p.date) }));
  return (
    <Modal open={open} onClose={onClose} title="Post analytics" size="lg">
      {isLoading ? (
        <LoadingBlock />
      ) : isError ? (
        <ErrorState message="Could not load post analytics." />
      ) : (
        <div className="space-y-4">
          <p className="rounded-xl bg-canvas p-3 text-sm text-ink-600">{a.post.content || 'Media post'}</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Impressions', compactNumber(a.post.impressions), Eye],
              ['Reactions', a.post.reactions, Sparkles],
              ['Comments', a.post.comments, MessageSquare],
              ['Shares', a.post.shares, Share2],
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-xl border border-line p-3">
                <p className="flex items-center gap-1 text-xs text-ink-400">
                  <Icon size={12} /> {label}
                </p>
                <p className="mt-1 text-lg font-bold text-ink-900">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-ink-600">
            Engagement rate: <span className="font-semibold text-ink-900">{a.post.engagementRate}%</span> ·{' '}
            {a.post.uniqueViewers} unique viewer{a.post.uniqueViewers === 1 ? '' : 's'}
          </p>
          <div>
            <p className="mb-2 text-sm font-semibold text-ink-800">Comments · last 14 days</p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -22, right: 4, top: 4 }}>
                  <CartesianGrid stroke="#eef1f6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#667085' }} interval={2} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#667085' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#356dff" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {Object.keys(a.reactionBreakdown || {}).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(a.reactionBreakdown).map(([type, count]) => (
                <span key={type} className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-xs text-ink-600">
                  {reactionMeta[type]?.emoji || '👍'} {reactionMeta[type]?.label || type} · {count}
                </span>
              ))}
            </div>
          )}
          <p className="text-[11px] text-ink-400">Posted {timeAgo(a.post.createdAt)}</p>
        </div>
      )}
    </Modal>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const [postId, setPostId] = useState(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => api.get(`/analytics/me?days=${days}`),
  });

  const a = data?.data;

  const viewsSeries = (a?.series?.profileViews || []).map((p) => ({ ...p, label: prettyDate(p.date) }));
  const engagementSeries = (a?.series?.engagement || []).map((p) => ({ ...p, label: prettyDate(p.date) }));
  const audienceSeries = (a?.series?.profileViews || []).map((p, i) => ({
    label: prettyDate(p.date),
    views: p.count,
    engagement: a?.series?.engagement?.[i]?.count || 0,
  }));

  const reactions = Object.entries(a?.reactionBreakdown || {})
    .map(([type, count]) => ({ name: reactionMeta[type]?.label || type, emoji: reactionMeta[type]?.emoji || '👍', value: count }))
    .sort((x, y) => y.value - x.value);

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Analytics"
        description="Understand who sees your work, what resonates, and how your network is growing."
        action={
          <div className="flex rounded-xl border border-line bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setDays(p.value)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                  days === p.value ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:bg-canvas'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="p-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-7 w-16" />
              </Card>
            ))}
          </div>
          <Card className="p-5">
            <Skeleton className="h-56 w-full" />
          </Card>
        </div>
      ) : isError ? (
        <ErrorState message="Could not load your analytics." onRetry={refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Profile views"
              value={compactNumber(a.totals.viewsInPeriod)}
              icon={Eye}
              hint={
                a.totals.viewsInPeriod > 0 && (a.deltas.profileViewsPrev || 0) < 5 ? (
                  <span className="text-xs text-ink-400">
                    {a.deltas.profileViewsPrev
                      ? `Up from ${compactNumber(a.deltas.profileViewsPrev)} view${a.deltas.profileViewsPrev === 1 ? '' : 's'} last period`
                      : 'No views last period'}
                  </span>
                ) : (
                  <Delta value={a.deltas.profileViews} />
                )
              }
            />
            <MetricCard
              label="Post impressions"
              value={compactNumber(a.totals.postImpressions)}
              icon={BarChart3}
              hint={<span className="text-xs text-ink-400">Impressions across your posts</span>}
            />
            <MetricCard
              label="Engagement"
              value={compactNumber(a.totals.engagement)}
              icon={Sparkles}
              hint={<span className="text-xs text-ink-400">Reactions, comments and shares</span>}
            />
            <MetricCard
              label="Search appearances"
              value={compactNumber(a.totals.searchAppearances)}
              icon={Search}
              hint={<span className="text-xs text-ink-400">{compactNumber(a.totals.followers)} followers · {compactNumber(a.totals.connections)} connections</span>}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink-900">Audience activity</h2>
                <div className="flex items-center gap-3 text-xs text-ink-500">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-brand-600" /> Views
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Engagement
                  </span>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={audienceSeries} margin={{ left: -24, right: 6, top: 6 }}>
                    <defs>
                      <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#356dff" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#356dff" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="engagementFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#eef1f6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#667085' }} minTickGap={20} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#667085' }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="views" name="Profile views" stroke="#356dff" strokeWidth={2} fill="url(#viewsFill)" />
                    <Area type="monotone" dataKey="engagement" name="Engagement" stroke="#10b981" strokeWidth={2} fill="url(#engagementFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 border-t border-line pt-3 text-xs text-ink-500">
                <span>
                  New followers: <strong className="text-ink-800">{a.deltas.newFollowers}</strong>
                </span>
                <span>
                  New connections: <strong className="text-ink-800">{a.deltas.newConnections}</strong>
                </span>
                <span>
                  Views in period: <strong className="text-ink-800">{a.totals.viewsInPeriod}</strong>
                </span>
              </div>
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <h2 className="text-base font-semibold text-ink-900">Reactions received</h2>
                {reactions.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-500">No reactions yet. Post something to get started.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {reactions.map((r) => {
                      const max = Math.max(...reactions.map((x) => x.value), 1);
                      return (
                        <div key={r.name}>
                          <div className="mb-1 flex items-center justify-between text-xs text-ink-600">
                            <span>
                              {r.emoji} {r.name}
                            </span>
                            <span className="font-medium text-ink-800">{r.value}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                            <div className="h-full rounded-full bg-brand-500" style={{ width: `${(r.value / max) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="text-base font-semibold text-ink-900">Where your audience works</h2>
                {!a.audience?.industries?.length ? (
                  <p className="mt-3 text-sm text-ink-500">Connect with more people to see audience insights.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {a.audience.industries.map((row) => {
                      const max = Math.max(...a.audience.industries.map((x) => x.value), 1);
                      return (
                        <div key={row.name}>
                          <div className="mb-1 flex items-center justify-between text-xs text-ink-600">
                            <span className="truncate">{row.name}</span>
                            <span className="font-medium text-ink-800">{row.value}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(row.value / max) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="p-5">
              <h2 className="text-base font-semibold text-ink-900">Top posts</h2>
              {a.topPosts?.length === 0 ? (
                <EmptyState icon={BarChart3} title="No posts in this period" description="Share an update to start tracking post performance." />
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {a.topPosts.map((p) => (
                    <li key={p._id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <Link to={`/post/${p._id}`} className="line-clamp-2 text-sm text-ink-800 hover:text-brand-700">
                          {p.content || 'Media post'}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-ink-400">
                          {timeAgo(p.createdAt)} · {compactNumber(p.impressions || 0)} impressions
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-ink-700">{p.engagement} eng.</span>
                      <Button size="xs" variant="secondary" onClick={() => setPostId(p._id)}>
                        Details
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="text-base font-semibold text-ink-900">Audience locations</h2>
              {!a.audience?.locations?.length ? (
                <p className="mt-3 text-sm text-ink-500">Location data appears once you have connections.</p>
              ) : (
                <div className="mt-2 h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={a.audience.locations} layout="vertical" margin={{ left: 4, right: 10 }}>
                      <CartesianGrid stroke="#eef1f6" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#667085' }} />
                      <YAxis type="category" dataKey="name" width={94} tick={{ fontSize: 10, fill: '#667085' }} />
                      <Tooltip />
                      <Bar dataKey="value" name="People" radius={[0, 6, 6, 0]} maxBarSize={16}>
                        {a.audience.locations.map((row, i) => (
                          <Cell key={row.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <div className="mt-4">
            <Card className="p-5">
              <h2 className="text-base font-semibold text-ink-900">Audience seniority mix</h2>
              {!a.audience?.seniority?.length ? (
                <p className="mt-3 text-sm text-ink-500">Connect with more people to see this breakdown.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.audience.seniority.map((row) => (
                    <span key={row.name} className="rounded-full border border-line bg-canvas px-3 py-1.5 text-xs capitalize text-ink-600">
                      {row.name} · {row.value}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {postId && <PostAnalyticsModal open onClose={() => setPostId(null)} postId={postId} />}
    </PageContainer>
  );
}
