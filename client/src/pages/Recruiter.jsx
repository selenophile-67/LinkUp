import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  ChartNoAxesColumn,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  MapPin,
  MousePointerClick,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { avatarUrl, compactNumber, monthYear, salaryLabel, timeAgo, cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess, toast } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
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
import { PageContainer, PageHeader } from '../components/layout';

const STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Rejected', 'Offered'];

const CHART_COLORS = ['#356dff', '#7c9cff', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444'];

const EMPTY_JOB = {
  title: '',
  description: '',
  location: '',
  workplace: 'On-site',
  employmentType: 'Full-time',
  experienceLevel: 'Mid-Senior level',
  industry: '',
  salaryMin: '',
  salaryMax: '',
  currency: 'USD',
  deadline: '',
  easyApply: true,
  status: 'open',
  responsibilities: '',
  qualifications: '',
  skills: '',
  questions: [],
};

function JobFormModal({ open, onClose, job }) {
  const company = useAuth((s) => s.user)?.company;
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => {
    if (!job) return EMPTY_JOB;
    return {
      title: job.title || '',
      description: job.description || '',
      location: job.location || '',
      workplace: job.workplace || 'On-site',
      employmentType: job.employmentType || 'Full-time',
      experienceLevel: job.experienceLevel || 'Mid-Senior level',
      industry: job.industry || '',
      salaryMin: job.salaryMin || '',
      salaryMax: job.salaryMax || '',
      currency: job.currency || 'USD',
      deadline: job.deadline ? String(job.deadline).slice(0, 10) : '',
      easyApply: job.easyApply ?? true,
      status: job.status || 'open',
      responsibilities: (job.responsibilities || []).join('\n'),
      qualifications: (job.qualifications || []).join('\n'),
      skills: (job.skills || []).join(', '),
      questions: job.questions || [],
    };
  });
  const [error, setError] = useState('');
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload) => (job ? api.put(`/jobs/${job._id}`, payload) : api.post('/jobs', payload)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiter-overview'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      toastSuccess(job ? 'Job updated' : 'Job published');
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined,
      salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
      deadline: form.deadline || undefined,
      responsibilities: form.responsibilities.split('\n').map((s) => s.trim()).filter(Boolean),
      qualifications: form.qualifications.split('\n').map((s) => s.trim()).filter(Boolean),
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      questions: form.questions.filter((q) => q.question?.trim()).map((q) => ({ ...q, required: Boolean(q.required) })),
    });
  };

  const addQuestion = () => setForm((f) => ({ ...f, questions: [...f.questions, { question: '', required: false, type: 'text' }] }));

  return (
    <Modal open={open} onClose={onClose} title={job ? 'Edit job' : 'Post a new job'} size="xl">
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Job title" required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Senior Product Designer" />
          <Input label="Location" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Berlin, Germany or Remote" />
          <Select label="Workplace" value={form.workplace} onChange={(e) => set('workplace', e.target.value)}>
            {['On-site', 'Remote', 'Hybrid'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
          <Select label="Employment type" value={form.employmentType} onChange={(e) => set('employmentType', e.target.value)}>
            {['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
          <Select label="Experience level" value={form.experienceLevel} onChange={(e) => set('experienceLevel', e.target.value)}>
            {['Entry level', 'Associate', 'Mid-Senior level', 'Director', 'Executive'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
          <Input label="Industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Software Development" />
          <Input label="Salary minimum" type="number" min="0" value={form.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} />
          <Input label="Salary maximum" type="number" min="0" value={form.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} />
          <Select label="Currency" value={form.currency} onChange={(e) => set('currency', e.target.value)}>
            {['USD', 'EUR', 'GBP', 'CAD', 'INR', 'BRL'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
          <Input label="Application deadline" type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} />
          <Select label="Status" value={form.status} onChange={(e) => set('status', e.target.value)}>
            <option value="open">Open</option>
            <option value="draft">Draft</option>
            <option value="closed">Closed</option>
          </Select>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
            <input type="checkbox" className="h-4 w-4 rounded border-line text-brand-600" checked={form.easyApply} onChange={(e) => set('easyApply', e.target.checked)} />
            Enable Easy Apply
          </label>
        </div>

        <Textarea label="Job description" required rows={6} value={form.description} onChange={(e) => set('description', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea label="Responsibilities (one per line)" rows={5} value={form.responsibilities} onChange={(e) => set('responsibilities', e.target.value)} />
          <Textarea label="Qualifications (one per line)" rows={5} value={form.qualifications} onChange={(e) => set('qualifications', e.target.value)} />
        </div>
        <Input label="Skills (comma separated)" value={form.skills} onChange={(e) => set('skills', e.target.value)} placeholder="Figma, Design systems, Prototyping" />

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="label mb-0">Screening questions</p>
            <Button size="xs" variant="ghost" icon={Plus} onClick={addQuestion}>
              Add question
            </Button>
          </div>
          {form.questions.length === 0 ? (
            <p className="text-xs text-ink-400">Optional. Applicants answer these before submitting.</p>
          ) : (
            <div className="space-y-2">
              {form.questions.map((q, i) => (
                <div key={i} className="flex items-start gap-2 rounded-xl border border-line p-3">
                  <Input
                    className="flex-1"
                    placeholder={`Question ${i + 1}`}
                    value={q.question}
                    onChange={(e) => {
                      const next = [...form.questions];
                      next[i] = { ...next[i], question: e.target.value };
                      set('questions', next);
                    }}
                  />
                  <label className="flex shrink-0 items-center gap-1.5 pt-2.5 text-xs text-ink-600">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-line text-brand-600"
                      checked={Boolean(q.required)}
                      onChange={(e) => {
                        const next = [...form.questions];
                        next[i] = { ...next[i], required: e.target.checked };
                        set('questions', next);
                      }}
                    />
                    Required
                  </label>
                  <IconButton
                    label="Remove question"
                    onClick={() => set('questions', form.questions.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {job ? 'Save changes' : 'Publish job'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicantsModal({ open, onClose, job }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('All');
  const [expanded, setExpanded] = useState(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['job-applicants', job?._id, statusFilter],
    queryFn: () => api.get(`/jobs/${job._id}/applicants?status=${statusFilter}`),
    enabled: open && Boolean(job?._id),
  });

  const update = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/applications/${id}/status`, { status }),
    onSuccess: () => {
      toastSuccess('Application status updated');
      queryClient.invalidateQueries({ queryKey: ['job-applicants', job?._id] });
      queryClient.invalidateQueries({ queryKey: ['recruiter-overview'] });
    },
    onError: (e) => toastError(e.message),
  });

  const apps = data?.data || [];
  const counts = data?.meta?.counts || {};

  return (
    <Modal open={open} onClose={onClose} title={`Applicants · ${job?.title || ''}`} size="xl">
      <div className="mb-4 flex flex-wrap gap-1.5">
        {['All', ...STATUSES].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition',
              statusFilter === s ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-500 hover:bg-canvas'
            )}
          >
            {s}
            {s !== 'All' && counts[s] ? ` · ${counts[s]}` : ''}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading applicants" />
      ) : isError ? (
        <ErrorState message="Could not load applicants." onRetry={refetch} />
      ) : apps.length === 0 ? (
        <EmptyState icon={Users} title="No applicants in this view" description="Applications will appear here as soon as candidates apply." />
      ) : (
        <ul className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
          {apps.map((app) => {
            const person = app.applicant || {};
            return (
              <li key={app._id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <Avatar src={avatarUrl(person.avatar)} name={person.name} size={42} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${person.username}`} className="text-sm font-semibold text-ink-900 hover:text-brand-700">
                      {person.name || 'Applicant'}
                    </Link>
                    <p className="truncate text-xs text-ink-500">{person.headline}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-400">
                      {person.location && <span>{person.location}</span>}
                      <span>Applied {timeAgo(app.createdAt)}</span>
                      {person.email && <span>{person.email}</span>}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Select
                      value={app.status}
                      onChange={(e) => update.mutate({ id: app._id, status: e.target.value })}
                      className="h-8 py-0 text-xs"
                      disabled={update.isPending}
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </Select>
                    <button
                      type="button"
                      className="text-xs font-medium text-brand-700 hover:underline"
                      onClick={() => setExpanded(expanded === app._id ? null : app._id)}
                    >
                      {expanded === app._id ? 'Hide details' : 'Details'}
                    </button>
                  </div>
                </div>

                {expanded === app._id && (
                  <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm text-ink-600">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral">{app.status}</Badge>
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                        >
                          <FileText size={13} /> {app.resumeName || 'Resume'}
                        </a>
                      )}
                    </div>
                    {app.coverLetter && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Cover letter</p>
                        <p className="mt-1 whitespace-pre-line text-sm">{app.coverLetter}</p>
                      </div>
                    )}
                    {app.answers?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Answers</p>
                        <ul className="mt-1 space-y-1.5">
                          {app.answers.map((a, i) => (
                            <li key={i}>
                              <span className="font-medium text-ink-800">{a.question}</span>
                              <span className="block">{a.answer}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {app.history?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">History</p>
                        <p className="mt-1 text-xs">
                          {app.history.map((h) => `${h.status} (${monthYear(h.at)})`).join(' → ')}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

function AnalyticsModal({ open, onClose, job }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['job-analytics', job?._id],
    queryFn: () => api.get(`/jobs/${job._id}/analytics`),
    enabled: open && Boolean(job?._id),
  });

  const a = data?.data;
  const statusData = a ? Object.entries(a.breakdown || {}).map(([name, value]) => ({ name, value })) : [];

  return (
    <Modal open={open} onClose={onClose} title={`Analytics · ${job?.title || ''}`} size="lg">
      {isLoading ? (
        <LoadingBlock label="Loading analytics" />
      ) : isError ? (
        <ErrorState message="Could not load analytics." onRetry={refetch} />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Views', compactNumber(a.job.views || 0), Eye],
              ['Clicks', compactNumber(a.job.clicks || 0), MousePointerClick],
              ['Applications', compactNumber(a.applications || 0), Users],
              ['View → Apply', `${a.conversionRate || 0}%`, TrendingUp],
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-xl border border-line p-3">
                <p className="flex items-center gap-1 text-xs text-ink-400">
                  <Icon size={13} /> {label}
                </p>
                <p className="mt-1 text-lg font-bold text-ink-900">{value}</p>
              </div>
            ))}
          </div>

          {statusData.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold text-ink-800">Pipeline</p>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={78} paddingAngle={2}>
                        {statusData.map((entry, i) => (
                          <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2">
                  {statusData.map((s, i) => (
                    <span key={s.name} className="flex items-center gap-1.5 text-xs text-ink-500">
                      <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      {s.name} · {s.value}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-ink-800">Applicant locations</p>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={(a.locations || []).slice(0, 6)} layout="vertical" margin={{ left: 8, right: 12 }}>
                      <CartesianGrid stroke="#eef1f6" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} />
                      <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 11, fill: '#667085' }} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#356dff" radius={[0, 6, 6, 0]} maxBarSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="No applications yet" description="Analytics will populate as candidates apply." />
          )}

          <p className="text-xs text-ink-400">
            Posted {monthYear(a.job.postedAt)}. Metrics update from real job views, clicks and applications on platform.
          </p>
        </div>
      )}
    </Modal>
  );
}

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold text-ink-900">{value}</p>
      {hint && <p className="text-xs text-ink-400">{hint}</p>}
    </Card>
  );
}

export default function Recruiter() {
  const user = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const [jobModal, setJobModal] = useState({ open: false, job: null });
  const [applicants, setApplicants] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const allowed = ['recruiter', 'company_admin', 'admin'].includes(user?.role);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['recruiter-overview'],
    queryFn: () => api.get('/jobs/recruiter/overview'),
    enabled: allowed,
  });

  const remove = useMutation({
    mutationFn: (id) => api.del(`/jobs/${id}`),
    onSuccess: () => {
      toastSuccess('Job removed');
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ['recruiter-overview'] });
    },
    onError: (e) => toastError(e.message),
  });

  if (!allowed) {
    return (
      <PageContainer size="md">
        <Card>
          <EmptyState
            icon={Briefcase}
            title="Recruiters only"
            description="Your account does not have access to the hiring dashboard. Switch to a recruiter or company admin account to manage jobs."
          />
        </Card>
      </PageContainer>
    );
  }

  const overview = data?.data;
  const jobs = overview?.jobs || [];
  const breakdown = overview?.statusBreakdown || {};
  const chartData = Object.entries(breakdown).map(([name, value]) => ({ name, value }));

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Hiring dashboard"
        description="Manage your job posts, applications and pipeline in one place."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => window.location.assign('/companies/me')}>
              Company page
            </Button>
            <Button icon={Plus} onClick={() => setJobModal({ open: true, job: null })}>
              Post a job
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-7 w-16" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="Could not load your hiring dashboard." onRetry={refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard icon={Briefcase} label="Jobs" value={overview.totals.jobs} hint={`${overview.totals.openJobs} open`} />
            <StatCard icon={Eye} label="Views" value={compactNumber(overview.totals.views)} />
            <StatCard icon={MousePointerClick} label="Clicks" value={compactNumber(overview.totals.clicks)} />
            <StatCard icon={Users} label="Applications" value={compactNumber(overview.totals.applications)} />
            <StatCard icon={TrendingUp} label="Click → apply" value={`${overview.conversionRate || 0}%`} />
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink-900">Your job posts</h2>
                <span className="text-sm text-ink-400">{jobs.length} total</span>
              </div>

              {jobs.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={Briefcase}
                    title="No job posts yet"
                    description="Publish your first role and start collecting applications."
                    action={<Button onClick={() => setJobModal({ open: true, job: null })}>Post a job</Button>}
                  />
                </Card>
              ) : (
                jobs.map((job) => (
                  <Card key={job._id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-semibold text-ink-900">{job.title}</h3>
                          <Badge tone={job.status === 'open' ? 'success' : job.status === 'draft' ? 'neutral' : 'warning'}>
                            {job.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                          <span className="flex items-center gap-1">
                            <MapPin size={12} /> {job.location || 'Flexible'}
                          </span>
                          <span>{job.workplace}</span>
                          <span>{job.employmentType}</span>
                          <span>Posted {timeAgo(job.createdAt)}</span>
                          {(job.salaryMin || job.salaryMax) && <span>{salaryLabel(job)}</span>}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-4 text-xs text-ink-500">
                          <span className="flex items-center gap-1">
                            <Eye size={12} /> {compactNumber(job.viewCount || 0)} views
                          </span>
                          <span className="flex items-center gap-1">
                            <MousePointerClick size={12} /> {compactNumber(job.clickCount || 0)} clicks
                          </span>
                          <span className="flex items-center gap-1">
                            <Users size={12} /> {compactNumber(job.applicationsCount || 0)} applicant{job.applicationsCount === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" icon={Users} onClick={() => setApplicants(job)}>
                          Applicants
                        </Button>
                        <Button size="sm" variant="secondary" icon={ChartNoAxesColumn} onClick={() => setAnalytics(job)}>
                          Analytics
                        </Button>
                        <Dropdown
                          trigger={
                            <IconButton label="Job actions" className="border border-line bg-white">
                              <ChevronDown size={16} />
                            </IconButton>
                          }
                        >
                          <MenuItem icon={Pencil} onClick={() => setJobModal({ open: true, job })}>
                            Edit job
                          </MenuItem>
                          <MenuItem icon={EyeOff} onClick={() => window.location.assign(`/jobs/${job._id}`)}>
                            View public page
                          </MenuItem>
                          <MenuItem icon={Trash2} danger onClick={() => setDeleting(job)}>
                            Delete job
                          </MenuItem>
                        </Dropdown>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>

            <aside className="space-y-4">
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-ink-900">Pipeline breakdown</h3>
                {chartData.length === 0 ? (
                  <p className="mt-3 text-xs text-ink-400">No applications yet.</p>
                ) : (
                  <>
                    <div className="mt-2 h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ left: -22, right: 4, top: 8 }}>
                          <CartesianGrid stroke="#eef1f6" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#667085' }} interval={0} angle={-25} textAnchor="end" height={44} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#667085' }} />
                          <Tooltip />
                          <Bar dataKey="value" fill="#356dff" radius={[4, 4, 0, 0]} maxBarSize={26} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {Object.entries(breakdown).map(([status, count], i) => (
                        <li key={status} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-ink-600">
                            <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                            {status}
                          </span>
                          <span className="font-medium text-ink-800">{count}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-ink-900">Recent applications</h3>
                {overview.recentApplications?.length ? (
                  <ul className="mt-3 space-y-3">
                    {overview.recentApplications.slice(0, 6).map((app) => (
                      <li key={app._id} className="flex items-center gap-2.5">
                        <Avatar src={avatarUrl(app.applicant?.avatar)} name={app.applicant?.name} size={34} />
                        <div className="min-w-0 flex-1">
                          <Link to={`/profile/${app.applicant?.username}`} className="block truncate text-sm font-medium text-ink-800 hover:text-brand-700">
                            {app.applicant?.name}
                          </Link>
                          <p className="truncate text-xs text-ink-400">
                            {app.job?.title} · {timeAgo(app.createdAt)}
                          </p>
                        </div>
                        <Badge tone="neutral">{app.status}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-ink-400">No applications yet.</p>
                )}
              </Card>
            </aside>
          </div>
        </>
      )}

      {jobModal.open && (
        <JobFormModal open onClose={() => setJobModal({ open: false, job: null })} job={jobModal.job} />
      )}
      {applicants && <ApplicantsModal open onClose={() => setApplicants(null)} job={applicants} />}
      {analytics && <AnalyticsModal open onClose={() => setAnalytics(null)} job={analytics} />}

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete this job?">
        <p className="text-sm text-ink-600">
          “{deleting?.title}” and all of its applications will be permanently removed. Candidates will no longer see it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => remove.mutate(deleting._id)} loading={remove.isPending}>
            Delete job
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}
