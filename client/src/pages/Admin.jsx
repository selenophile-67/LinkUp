import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  Briefcase,
  Building2,
  CheckCircle2,
  Crown,
  Flag,
  LayoutDashboard,
  MoreHorizontal,
  PlayCircle,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { compactNumber, fullDate, timeAgo } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dropdown,
  EmptyState,
  Input,
  LoadingBlock,
  MenuItem,
  Modal,
  PageTabs,
  Select,
  Spinner,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const roleTone = { admin: 'brand', company_admin: 'violet', recruiter: 'amber', user: 'neutral' };
const statusTone = { active: 'success', suspended: 'danger', deleted: 'neutral' };

function StatCard({ label, value, icon: Icon, hint }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-ink-500">{label}</p>
        {Icon && <Icon size={16} className="text-ink-300" />}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-ink-900">{compactNumber(value)}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-400">{hint}</p>}
    </Card>
  );
}

export default function Admin() {
  const authUser = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [tab, setTab] = useState('overview');
  const [confirm, setConfirm] = useState(null);

  const [userFilters, setUserFilters] = useState({ q: '', role: 'all', status: 'all' });
  const [userPage, setUserPage] = useState(1);
  const [reportFilter, setReportFilter] = useState('pending');

  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api.get('/admin/overview'),
    enabled: tab === 'overview',
  });
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: () => api.get('/admin/stats'), enabled: tab === 'overview' });

  const users = useQuery({
    queryKey: ['admin-users', userFilters, userPage],
    queryFn: () => api.get('/admin/users', { ...userFilters, page: userPage, limit: 15 }),
    enabled: tab === 'users',
  });
  const reports = useQuery({
    queryKey: ['admin-reports', reportFilter],
    queryFn: () => api.get('/admin/reports', reportFilter === 'all' ? {} : { status: reportFilter }),
    enabled: tab === 'reports',
  });
  const companies = useQuery({
    queryKey: ['admin-companies'],
    queryFn: () => api.get('/admin/companies'),
    enabled: tab === 'companies',
  });
  const jobs = useQuery({ queryKey: ['admin-jobs'], queryFn: () => api.get('/admin/jobs'), enabled: tab === 'jobs' });
  const subs = useQuery({
    queryKey: ['admin-subs'],
    queryFn: () => api.get('/admin/subscriptions'),
    enabled: tab === 'premium',
  });
  const logs = useQuery({ queryKey: ['admin-logs'], queryFn: () => api.get('/admin/logs'), enabled: tab === 'logs' });

  const refresh = (...keys) => keys.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));

  const updateUser = useMutation({
    mutationFn: ({ id, body }) => api.patch(`/admin/users/${id}`, body),
    onSuccess: () => {
      toastSuccess('User updated');
      refresh('admin-users', 'admin-overview');
    },
    onError: (e) => toastError(e.message),
  });
  const deleteUser = useMutation({
    mutationFn: (id) => api.del(`/admin/users/${id}`),
    onSuccess: () => {
      toastSuccess('Account deleted and personal content removed');
      refresh('admin-users', 'admin-overview', 'admin-logs');
    },
    onError: (e) => toastError(e.message),
  });
  const resolveReport = useMutation({
    mutationFn: ({ id, action, note }) => api.patch(`/admin/reports/${id}`, { action, note }),
    onSuccess: () => {
      toastSuccess('Moderation action recorded');
      refresh('admin-reports', 'admin-overview', 'admin-logs');
    },
    onError: (e) => toastError(e.message),
  });
  const updateCompany = useMutation({
    mutationFn: ({ id, body }) => api.patch(`/admin/companies/${id}`, body),
    onSuccess: () => {
      toastSuccess('Company updated');
      refresh('admin-companies', 'admin-logs');
    },
    onError: (e) => toastError(e.message),
  });
  const updateJob = useMutation({
    mutationFn: ({ id, body }) => api.patch(`/admin/jobs/${id}`, body),
    onSuccess: () => {
      toastSuccess('Job updated');
      refresh('admin-jobs', 'admin-logs');
    },
    onError: (e) => toastError(e.message),
  });

  const chartData = useMemo(() => {
    const map = new Map();
    overview.data?.data?.postsByDay?.forEach((d) => map.set(d.date, { date: d.date, posts: d.count, users: 0 }));
    overview.data?.data?.usersByDay?.forEach((d) => map.set(d.date, { ...(map.get(d.date) || { date: d.date, posts: 0 }), users: d.count }));
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [overview.data]);

  const counts = overview.data?.data?.counts;
  const recentReports = overview.data?.data?.recentReports || [];

  const tabs = [
    { value: 'overview', label: 'Overview', icon: LayoutDashboard },
    { value: 'users', label: 'Users', icon: Users },
    { value: 'reports', label: 'Reports', icon: Flag, count: counts?.pendingReports || undefined },
    { value: 'companies', label: 'Companies', icon: Building2 },
    { value: 'jobs', label: 'Jobs', icon: Briefcase },
    { value: 'premium', label: 'Premium', icon: Crown },
    { value: 'logs', label: 'Audit log', icon: ScrollText },
  ];

  return (
    <PageContainer size="xl">
      <PageHeader
        title="Platform administration"
        description="Moderation, account management and platform health. Every action is recorded in the audit log."
        actions={<Badge tone="orange" className="gap-1"><ShieldCheck size={13} /> Admin only</Badge>}
      />

      <div className="mb-4 overflow-x-auto rounded-xl bg-canvas p-1">
        <PageTabs tabs={tabs} value={tab} onChange={setTab} className="border-none" />
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          {overview.isLoading ? (
            <LoadingBlock />
          ) : counts ? (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <StatCard label="Members" value={counts.users} icon={Users} hint={`${counts.newUsers} joined this week`} />
                <StatCard label="Active (7d)" value={counts.activeUsers} icon={CheckCircle2} />
                <StatCard label="Posts" value={counts.posts} icon={ScrollText} hint={`${counts.connections} connections`} />
                <StatCard label="Open jobs" value={counts.jobs} icon={Briefcase} hint={`${counts.applications} applications`} />
                <StatCard label="Companies" value={counts.companies} icon={Building2} />
                <StatCard label="Pending reports" value={counts.pendingReports} icon={Flag} hint={`${counts.suspended} suspended`} />
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-ink-900">Growth · last 14 days</h2>
                    <div className="flex items-center gap-3 text-[11px] text-ink-500">
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" /> Posts</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Signups</span>
                    </div>
                  </div>
                  <div className="mt-4 h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ left: -18, right: 6, top: 4 }}>
                        <defs>
                          <linearGradient id="adminPosts" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="adminUsers" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.22} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f5" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(d) => d.slice(5)} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} labelFormatter={(d) => fullDate(d)} />
                        <Area type="monotone" dataKey="posts" stroke="#3b82f6" fill="url(#adminPosts)" strokeWidth={2} />
                        <Area type="monotone" dataKey="users" stroke="#10b981" fill="url(#adminUsers)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  {stats.data?.data && (
                    <p className="mt-2 text-[11px] text-ink-400">
                      Community: {stats.data.data.groups} groups · {stats.data.data.events} events · {stats.data.data.articles} articles · {compactNumber(stats.data.data.messages)} messages
                    </p>
                  )}
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-ink-900">Reports needing review</h2>
                    <Button size="xs" variant="ghost" onClick={() => setTab('reports')}>View all</Button>
                  </div>
                  {recentReports.length === 0 ? (
                    <p className="mt-6 text-center text-sm text-ink-400">No pending reports.</p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {recentReports.map((r) => (
                        <li key={r._id} className="rounded-lg border border-line px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold capitalize text-ink-700">{r.targetType} · {r.reason}</span>
                            <span className="text-[11px] text-ink-400">{timeAgo(r.createdAt)}</span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{r.details || 'No extra details provided.'}</p>
                          <p className="mt-1 text-[11px] text-ink-400">Reported by {r.reporter?.name || 'a member'}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </>
          ) : (
            <EmptyState icon={AlertTriangle} title="Could not load overview" />
          )}
        </div>
      )}

      {tab === 'users' && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <Input
                className="pl-9"
                placeholder="Search name, email or username"
                value={userFilters.q}
                onChange={(e) => {
                  setUserPage(1);
                  setUserFilters((f) => ({ ...f, q: e.target.value }));
                }}
              />
            </div>
            <Select
              className="w-auto"
              value={userFilters.role}
              onChange={(e) => {
                setUserPage(1);
                setUserFilters((f) => ({ ...f, role: e.target.value }));
              }}
            >
              <option value="all">All roles</option>
              <option value="user">Member</option>
              <option value="recruiter">Recruiter</option>
              <option value="company_admin">Company admin</option>
              <option value="admin">Platform admin</option>
            </Select>
            <Select
              className="w-auto"
              value={userFilters.status}
              onChange={(e) => {
                setUserPage(1);
                setUserFilters((f) => ({ ...f, status: e.target.value }));
              }}
            >
              <option value="all">Active + suspended</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </Select>
          </div>

          {users.isLoading ? (
            <div className="p-6"><LoadingBlock /></div>
          ) : users.data?.data?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Member</th>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Joined</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.data.data.map((u) => {
                    const isSelf = String(u._id) === String(authUser?._id);
                    return (
                      <tr key={u._id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar user={u} size={34} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink-900">{u.name}{isSelf && <span className="ml-1 text-[11px] text-ink-400">(you)</span>}</p>
                              <p className="truncate text-xs text-ink-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><Badge tone={roleTone[u.role]}>{u.role.replace('_', ' ')}</Badge></td>
                        <td className="px-4 py-3"><Badge tone={statusTone[u.status] || 'neutral'}>{u.status}</Badge></td>
                        <td className="px-4 py-3 text-xs text-ink-500">{fullDate(u.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          {!isSelf && (
                            <Dropdown trigger={<button className="rounded-lg p-1.5 text-ink-400 hover:bg-canvas hover:text-ink-700" aria-label="Manage user"><MoreHorizontal size={17} /></button>}>
                              <MenuItem icon={Users} onClick={() => updateUser.mutate({ id: u._id, body: { role: 'user' } })}>Set as member</MenuItem>
                              <MenuItem icon={Briefcase} onClick={() => updateUser.mutate({ id: u._id, body: { role: 'recruiter' } })}>Set as recruiter</MenuItem>
                              <MenuItem icon={Building2} onClick={() => updateUser.mutate({ id: u._id, body: { role: 'company_admin' } })}>Set as company admin</MenuItem>
                              <MenuItem icon={ShieldCheck} onClick={() => updateUser.mutate({ id: u._id, body: { role: 'admin' } })}>Grant platform admin</MenuItem>
                              {u.status === 'suspended' ? (
                                <MenuItem icon={PlayCircle} onClick={() => updateUser.mutate({ id: u._id, body: { status: 'active' } })}>Reactivate account</MenuItem>
                              ) : (
                                <MenuItem icon={Ban} onClick={() => updateUser.mutate({ id: u._id, body: { status: 'suspended' } })}>Suspend account</MenuItem>
                              )}
                              <MenuItem icon={Trash2} danger onClick={() => setConfirm({
                                title: `Delete ${u.name}?`,
                                description: 'This removes the account, their posts, comments and applications. They will no longer be able to sign in. This cannot be undone.',
                                label: 'Delete account',
                                danger: true,
                                onConfirm: (done) => deleteUser.mutate(u._id, { onSettled: done }),
                              })}>Delete account</MenuItem>
                            </Dropdown>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6"><EmptyState icon={Users} title="No members match" description="Try a different search or role filter." /></div>
          )}

          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-ink-500">
            <span>{users.data?.meta?.total ?? 0} members</span>
            <div className="flex items-center gap-2">
              <Button size="xs" variant="secondary" disabled={userPage <= 1} onClick={() => setUserPage((p) => p - 1)}>Previous</Button>
              <span>Page {userPage}</span>
              <Button size="xs" variant="secondary" disabled={!users.data?.meta?.hasMore} onClick={() => setUserPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-canvas p-1">
            {['pending', 'reviewed', 'actioned', 'dismissed', 'all'].map((s) => (
              <button
                key={s}
                onClick={() => setReportFilter(s)}
                className={reportFilter === s ? 'rounded-lg bg-white px-3 py-1.5 text-xs font-semibold capitalize text-ink-900 shadow-soft' : 'rounded-lg px-3 py-1.5 text-xs font-medium capitalize text-ink-500 hover:text-ink-800'}
              >
                {s}
              </button>
            ))}
          </div>

          {reports.isLoading ? (
            <LoadingBlock />
          ) : reports.data?.data?.length ? (
            reports.data.data.map((r) => (
              <Card key={r._id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={r.status === 'pending' ? 'warning' : r.status === 'actioned' ? 'danger' : 'success'}>{r.status}</Badge>
                      <span className="text-xs font-semibold capitalize text-ink-700">{r.targetType} · {r.reason.replace(/_/g, ' ')}</span>
                      <span className="text-[11px] text-ink-400">{timeAgo(r.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm text-ink-600">{r.details || 'No extra details provided.'}</p>
                    <p className="mt-1 text-xs text-ink-400">Reported by {r.reporter?.name || 'a member'}</p>
                    {r.target && (
                      <div className="mt-2 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-600">
                        <span className="font-semibold text-ink-800">Target: </span>
                        {r.target.content || r.target.name || r.target.title || `${r.targetType} #${String(r.target._id || r.targetId).slice(-6)}`}
                        {r.target.author?.name && <span className="text-ink-400"> · by {r.target.author.name}</span>}
                      </div>
                    )}
                  </div>
                  {r.status === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="xs" variant="secondary" onClick={() => resolveReport.mutate({ id: r._id, action: 'dismiss' })}>Dismiss</Button>
                      {(r.targetType === 'post' || r.targetType === 'comment' || r.targetType === 'article') && (
                        <Button size="xs" variant="secondary" className="text-rose-600" onClick={() => setConfirm({
                          title: 'Remove this content?',
                          description: 'The content is deleted immediately and the report is marked as actioned.',
                          label: 'Remove content',
                          danger: true,
                          onConfirm: (done) => resolveReport.mutate({ id: r._id, action: 'remove_content' }, { onSettled: done }),
                        })}>Remove content</Button>
                      )}
                      <Button size="xs" variant="secondary" className="text-rose-600" onClick={() => setConfirm({
                        title: 'Suspend the author?',
                        description: 'Suspending blocks sign-in until an admin reactivates the account.',
                        label: 'Suspend author',
                        danger: true,
                        onConfirm: (done) => resolveReport.mutate({ id: r._id, action: 'suspend_user' }, { onSettled: done }),
                      })}>Suspend author</Button>
                      <Button size="xs" onClick={() => resolveReport.mutate({ id: r._id, action: 'resolve' })}>Mark reviewed</Button>
                    </div>
                  )}
                </div>
              </Card>
            ))
          ) : (
            <EmptyState icon={Flag} title="Nothing in this queue" description="Reports you moderate will show up here." />
          )}
        </div>
      )}

      {tab === 'companies' && (
        <Card className="overflow-hidden">
          {companies.isLoading ? <div className="p-6"><LoadingBlock /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Company</th>
                    <th className="px-4 py-2.5 font-semibold">Industry</th>
                    <th className="px-4 py-2.5 font-semibold">Admin</th>
                    <th className="px-4 py-2.5 font-semibold">Verification</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(companies.data?.data || []).map((c) => (
                    <tr key={c._id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">{c.name}</p>
                        <p className="text-xs text-ink-400">/{c.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-ink-600">{c.industry || '—'}</td>
                      <td className="px-4 py-3 text-ink-600">{c.admin?.name || <span className="text-ink-400">Unassigned</span>}</td>
                      <td className="px-4 py-3">{c.verified ? <Badge tone="success"><CheckCircle2 size={12} /> Verified</Badge> : <Badge>Unverified</Badge>}</td>
                      <td className="px-4 py-3"><Badge tone={c.status === 'active' ? 'success' : 'danger'}>{c.status}</Badge></td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button size="xs" variant="secondary" onClick={() => updateCompany.mutate({ id: c._id, body: { verified: !c.verified } })}>
                            {c.verified ? 'Unverify' : 'Verify'}
                          </Button>
                          <Button size="xs" variant="secondary" onClick={() => updateCompany.mutate({ id: c._id, body: { status: c.status === 'active' ? 'suspended' : 'active' } })}>
                            {c.status === 'active' ? 'Suspend' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'jobs' && (
        <Card className="overflow-hidden">
          {jobs.isLoading ? <div className="p-6"><LoadingBlock /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                    <th className="px-4 py-2.5 font-semibold">Company</th>
                    <th className="px-4 py-2.5 font-semibold">Recruiter</th>
                    <th className="px-4 py-2.5 font-semibold">Posted</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Set status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(jobs.data?.data || []).map((j) => (
                    <tr key={j._id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">{j.title}</p>
                        <p className="text-xs text-ink-400">{j.location || j.workplace || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-ink-600">{j.company?.name || '—'}</td>
                      <td className="px-4 py-3 text-ink-600">{j.recruiter?.name || '—'}</td>
                      <td className="px-4 py-3 text-xs text-ink-500">{fullDate(j.createdAt)}</td>
                      <td className="px-4 py-3"><Badge tone={j.status === 'open' ? 'success' : j.status === 'draft' ? 'warning' : 'neutral'}>{j.status}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <Select
                          className="ml-auto w-32 py-1.5 text-xs"
                          value={j.status}
                          onChange={(e) => updateJob.mutate({ id: j._id, body: { status: e.target.value } })}
                        >
                          <option value="open">Open</option>
                          <option value="closed">Closed</option>
                          <option value="draft">Draft</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'premium' && (
        <Card className="overflow-hidden">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink-900">Sandbox subscriptions</h2>
            <p className="text-xs text-ink-500">Subscriptions created in the development payment sandbox — no real charges exist.</p>
          </div>
          {subs.isLoading ? <div className="p-6"><LoadingBlock /></div> : subs.data?.data?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Member</th>
                    <th className="px-4 py-2.5 font-semibold">Plan</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Started</th>
                    <th className="px-4 py-2.5 font-semibold">Renews</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {subs.data.data.map((s) => (
                    <tr key={s._id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">{s.user?.name || '—'}</p>
                        <p className="text-xs text-ink-400">{s.user?.email}</p>
                      </td>
                      <td className="px-4 py-3 capitalize text-ink-600">{s.plan}</td>
                      <td className="px-4 py-3"><Badge tone={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge></td>
                      <td className="px-4 py-3 text-xs text-ink-500">{fullDate(s.createdAt)}</td>
                      <td className="px-4 py-3 text-xs text-ink-500">{s.currentPeriodEnd ? fullDate(s.currentPeriodEnd) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6"><EmptyState icon={Crown} title="No subscriptions yet" description="Sandbox checkouts will appear here." /></div>
          )}
        </Card>
      )}

      {tab === 'logs' && (
        <Card className="overflow-hidden">
          {logs.isLoading ? <div className="p-6"><LoadingBlock /></div> : (
            <ul className="divide-y divide-line">
              {(logs.data?.data || []).map((entry) => (
                <li key={entry._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <p className="text-sm text-ink-800">
                      <span className="font-semibold">{entry.admin?.name || 'Admin'}</span>{' '}
                      <span className="font-mono text-xs text-brand-700">{entry.action}</span>{' '}
                      <span className="text-ink-500">on {entry.targetType}</span>
                    </p>
                    <p className="text-[11px] text-ink-400">Target {String(entry.targetId || '').slice(-8) || '—'}</p>
                  </div>
                  <span className="text-xs text-ink-400">{timeAgo(entry.createdAt)}</span>
                </li>
              ))}
              {!logs.data?.data?.length && <li className="px-4 py-8 text-center text-sm text-ink-400">No admin actions recorded yet.</li>}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.title}
        description={confirm?.description}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              variant={confirm?.danger ? 'danger' : 'primary'}
              onClick={() => {
                if (!confirm) return;
                confirm.onConfirm(() => setConfirm(null));
              }}
            >
              {confirm?.label || 'Confirm'}
            </Button>
          </>
        }
      />
    </PageContainer>
  );
}
