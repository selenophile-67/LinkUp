import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  MapPin,
  Search,
  Send,
  Sparkles,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  avatarUrl,
  compactNumber,
  fullDate,
  monthYear,
  salaryLabel,
  timeAgo,
  cn,
} from '../lib/utils';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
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

const STATUS_TONE = {
  Applied: 'neutral',
  'Under Review': 'info',
  Shortlisted: 'brand',
  Interview: 'warning',
  Rejected: 'danger',
  Offered: 'success',
  Withdrawn: 'neutral',
};

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] || 'neutral'}>{status}</Badge>;
}

const WORKPLACE = ['On-site', 'Remote', 'Hybrid'];
const EMPLOYMENT = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'];
const LEVELS = ['Entry level', 'Associate', 'Mid-Senior level', 'Director', 'Executive'];

function CompanyMark({ company, size = 52 }) {
  if (company?.logo) {
    return (
      <img
        src={company.logo}
        alt={`${company.name} logo`}
        className="shrink-0 rounded-xl border border-line bg-white object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl bg-brand-50 font-bold text-brand-700"
      style={{ width: size, height: size }}
    >
      {(company?.name || 'C')[0]}
    </span>
  );
}

function JobCard({ job, onSave }) {
  const navigate = useNavigate();
  return (
    <Card className="hover-lift cursor-pointer p-5" onClick={() => navigate(`/jobs/${job._id}`)}>
      <div className="flex items-start gap-4">
        <CompanyMark company={job.company} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-ink-900 hover:text-brand-700">{job.title}</h3>
              <p className="flex items-center gap-1 truncate text-sm text-ink-600">
                {job.company?.name}
                {job.company?.verified && <BadgeCheck size={14} className="shrink-0 text-brand-600" />}
              </p>
            </div>
            <IconButton
              label={job.isSaved ? 'Unsave job' : 'Save job'}
              onClick={(e) => {
                e.stopPropagation();
                onSave(job);
              }}
              className={cn(job.isSaved && 'text-brand-700')}
            >
              <Bookmark size={17} fill={job.isSaved ? 'currentColor' : 'none'} />
            </IconButton>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
            <span className="flex items-center gap-1">
              <MapPin size={13} /> {job.location || 'Location flexible'}
            </span>
            <span>{job.workplace}</span>
            <span>{job.employmentType}</span>
            <span className="hidden sm:inline">{job.experienceLevel}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(job.salaryMin || job.salaryMax) && (
                <span className="text-sm font-medium text-ink-700">{salaryLabel(job)}</span>
              )}
              {job.easyApply && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                  <Sparkles size={11} /> Easy Apply
                </span>
              )}
            </div>
            <span className="text-xs text-ink-400">
              {timeAgo(job.createdAt)} · {compactNumber(job.applicantCount || 0)} applicant{job.applicantCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Job list                                                            */
/* ------------------------------------------------------------------ */

export function Jobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [showFilters, setShowFilters] = useState(false);

  const filters = useMemo(
    () => ({
      q: searchParams.get('q') || '',
      location: searchParams.get('location') || '',
      workplace: searchParams.get('workplace') || '',
      employmentType: searchParams.get('employmentType') || '',
      experienceLevel: searchParams.get('experienceLevel') || '',
      salaryMin: searchParams.get('salaryMin') || '',
      datePosted: searchParams.get('datePosted') || '',
      easyApply: searchParams.get('easyApply') || '',
      sort: searchParams.get('sort') || 'recent',
    }),
    [searchParams]
  );

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const submitSearch = (e) => {
    e?.preventDefault();
    const next = new URLSearchParams(searchParams);
    q ? next.set('q', q) : next.delete('q');
    location ? next.set('location', location) : next.delete('location');
    setSearchParams(next);
  };

  const query = useInfiniteQuery({
    queryKey: ['jobs', filters],
    queryFn: ({ pageParam = 1 }) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
      params.set('page', pageParam);
      params.set('limit', '8');
      return api.get(`/jobs?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.page || 1) + 1 : undefined),
  });

  const jobs = query.data?.pages.flatMap((p) => p.data) || [];

  const save = useMutation({
    mutationFn: (job) => api.post('/saved', { itemType: 'job', itemId: job._id }),
    onSuccess: (res) => {
      toastSuccess(res.data.saved ? 'Job saved' : 'Removed from saved jobs');
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (e) => toastError(e.message),
  });

  const activeCount = ['workplace', 'employmentType', 'experienceLevel', 'salaryMin', 'datePosted', 'easyApply'].filter(
    (k) => filters[k]
  ).length;

  const FiltersPanel = (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">Workplace</p>
        <div className="space-y-1.5">
          {WORKPLACE.map((w) => (
            <label key={w} className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
              <input
                type="radio"
                name="workplace"
                className="h-4 w-4 border-line text-brand-600"
                checked={filters.workplace === w}
                onChange={() => setFilter('workplace', filters.workplace === w ? '' : w)}
              />
              {w}
            </label>
          ))}
        </div>
      </div>
      <Select label="Employment type" value={filters.employmentType} onChange={(e) => setFilter('employmentType', e.target.value)}>
        <option value="">Any</option>
        {EMPLOYMENT.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </Select>
      <Select label="Experience level" value={filters.experienceLevel} onChange={(e) => setFilter('experienceLevel', e.target.value)}>
        <option value="">Any</option>
        {LEVELS.map((l) => (
          <option key={l}>{l}</option>
        ))}
      </Select>
      <Input
        label="Minimum salary (USD)"
        type="number"
        min="0"
        step="5000"
        value={filters.salaryMin}
        onChange={(e) => setFilter('salaryMin', e.target.value)}
        placeholder="e.g. 80000"
      />
      <Select label="Date posted" value={filters.datePosted} onChange={(e) => setFilter('datePosted', e.target.value)}>
        <option value="">Any time</option>
        <option value="24h">Past 24 hours</option>
        <option value="7d">Past week</option>
        <option value="30d">Past month</option>
      </Select>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-line text-brand-600"
          checked={filters.easyApply === 'true'}
          onChange={(e) => setFilter('easyApply', e.target.checked ? 'true' : '')}
        />
        Easy Apply only
      </label>
      {activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            ['workplace', 'employmentType', 'experienceLevel', 'salaryMin', 'datePosted', 'easyApply'].forEach((k) => next.delete(k));
            setSearchParams(next);
          }}
        >
          Clear all filters
        </Button>
      )}
    </div>
  );

  return (
    <PageContainer size="lg">
      <PageHeader title="Jobs" description="Find your next role at a company that values what you do." />

      <Card className="mb-4 p-3">
        <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="field h-10 w-full pl-9"
              placeholder="Search jobs, skills or companies"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="relative flex-1 sm:max-w-[260px]">
            <MapPin size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="field h-10 w-full pl-9"
              placeholder="City or remote"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <Button type="submit" className="sm:w-32">
            Search
          </Button>
          <Button
            type="button"
            variant="secondary"
            icon={Filter}
            className="lg:hidden"
            onClick={() => setShowFilters((v) => !v)}
          >
            Filters{activeCount ? ` (${activeCount})` : ''}
          </Button>
        </form>
        {showFilters && <div className="mt-4 border-t border-line pt-4 lg:hidden">{FiltersPanel}</div>}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <Card className="sticky top-20 p-5">{FiltersPanel}</Card>
        </aside>

        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm text-ink-500">
              {query.data ? `${compactNumber(query.data.pages[0]?.meta?.total || 0)} open roles` : 'Loading jobs…'}
            </p>
            <Select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} className="h-9 w-auto text-sm">
              <option value="recent">Most recent</option>
              <option value="salary">Highest salary</option>
              <option value="applicants">Most applicants</option>
            </Select>
          </div>

          {query.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Card key={i} className="p-5">
                  <div className="flex gap-4">
                    <Skeleton className="h-13 w-13 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : query.isError ? (
            <ErrorState message="We couldn't load jobs." onRetry={query.refetch} />
          ) : jobs.length === 0 ? (
            <Card>
              <EmptyState
                icon={Briefcase}
                title="No jobs match those filters"
                description="Try widening your search or clearing a filter or two."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchParams(new URLSearchParams());
                      setQ('');
                      setLocation('');
                    }}
                  >
                    Reset search
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => (
                <JobCard key={job._id} job={job} onSave={(j) => save.mutate(j)} />
              ))}
              {query.hasNextPage && (
                <div className="pt-2 text-center">
                  <Button variant="secondary" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
                    Load more jobs
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Job detail                                                          */
/* ------------------------------------------------------------------ */

function ApplyModal({ open, onClose, job }) {
  const user = useAuth((s) => s.user);
  const patchUser = useAuth((s) => s.patchUser);
  const queryClient = useQueryClient();
  const [coverLetter, setCoverLetter] = useState('');
  const [answers, setAnswers] = useState(() => Object.fromEntries((job.questions || []).map((qq) => [qq.question, ''])));
  const [resume, setResume] = useState(user.resume || null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const uploadResume = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.upload(file, 'resume');
      const saved = await api.put('/users/me/resume', { url: res.data.url, name: res.data.name });
      setResume(saved.data);
      patchUser({ resume: saved.data });
      toastSuccess('Resume attached');
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const apply = useMutation({
    mutationFn: () =>
      api.post(`/jobs/${job._id}/apply`, {
        coverLetter,
        resumeUrl: resume?.url,
        resumeName: resume?.name,
        answers: (job.questions || []).map((qq) => ({ question: qq.question, answer: answers[qq.question] || '' })),
      }),
    onSuccess: () => {
      toastSuccess('Application submitted');
      queryClient.invalidateQueries({ queryKey: ['job', job._id] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  return (
    <Modal open={open} onClose={onClose} title={`Apply · ${job.title}`} size="lg">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          apply.mutate();
        }}
      >
        <div className="rounded-xl border border-line bg-canvas/60 p-4">
          <div className="flex items-center gap-3">
            <CompanyMark company={job.company} size={40} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-900">{job.title}</p>
              <p className="text-xs text-ink-500">
                {job.company?.name} · {job.location || 'Flexible'} · {job.workplace}
              </p>
            </div>
          </div>
        </div>

        <div>
          <p className="label">Resume</p>
          {resume?.url ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <span className="truncate text-sm text-ink-700">{resume.name || 'Resume.pdf'}</span>
              <label className="cursor-pointer text-xs font-medium text-brand-700 hover:underline">
                Replace
                <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={(e) => uploadResume(e.target.files?.[0])} />
              </label>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-500 hover:bg-canvas">
              <Upload size={20} className="text-ink-400" />
              {uploading ? 'Uploading…' : 'Upload a PDF or DOCX resume (max 15MB)'}
              <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={(e) => uploadResume(e.target.files?.[0])} />
            </label>
          )}
          {!resume?.url && (
            <p className="mt-1.5 text-xs text-ink-400">
              You can also build one in the{' '}
              <Link to="/resume" className="text-brand-700 hover:underline">
                resume builder
              </Link>
              .
            </p>
          )}
        </div>

        {(job.questions || []).length > 0 && (
          <div className="space-y-3">
            <p className="label">Screening questions</p>
            {job.questions.map((qq) => (
              <div key={qq.question}>
                <Textarea
                  label={`${qq.question}${qq.required ? ' *' : ''}`}
                  rows={2}
                  required={qq.required}
                  value={answers[qq.question] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [qq.question]: e.target.value }))}
                />
              </div>
            ))}
          </div>
        )}

        <Textarea
          label="Cover letter (optional)"
          rows={6}
          maxLength={5000}
          value={coverLetter}
          onChange={(e) => setCoverLetter(e.target.value)}
          placeholder="Why are you a great fit for this role?"
          hint={`${coverLetter.length}/5000`}
        />

        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
          <p className="text-xs text-ink-400">Your application goes directly to the hiring team.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" icon={Send} loading={apply.isPending} disabled={!resume?.url}>
              Submit application
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [applyOpen, setApplyOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['job', id],
    queryFn: () => api.get(`/jobs/${id}`),
  });

  const job = data?.data;

  const save = useMutation({
    mutationFn: () => api.post('/saved', { itemType: 'job', itemId: job._id }),
    onSuccess: (res) => {
      toastSuccess(res.data.saved ? 'Job saved' : 'Removed from saved jobs');
      queryClient.invalidateQueries({ queryKey: ['job', id] });
    },
    onError: (e) => toastError(e.message),
  });

  if (isLoading) {
    return (
      <PageContainer size="lg">
        <LoadingBlock label="Loading job" />
      </PageContainer>
    );
  }

  if (isError || !job) {
    return (
      <PageContainer size="md">
        <ErrorState message="This job could not be found." onRetry={refetch} />
      </PageContainer>
    );
  }

  const applied = job.myApplication;
  const canApply = job.status === 'open' && !applied;

  return (
    <PageContainer size="lg">
      <button onClick={() => navigate(-1)} className="mb-3 flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
        <ChevronRight size={15} className="rotate-180" /> Back to jobs
      </button>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card className="p-6">
            <div className="flex flex-wrap items-start gap-4">
              <CompanyMark company={job.company} size={64} />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold tracking-tight text-ink-900">{job.title}</h1>
                <Link to={`/companies/${job.company?.slug}`} className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-700">
                  {job.company?.name}
                  {job.company?.verified && <BadgeCheck size={14} className="text-brand-600" />}
                </Link>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
                  <span className="flex items-center gap-1">
                    <MapPin size={14} /> {job.location || 'Flexible'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> {job.employmentType}
                  </span>
                  <span>{job.workplace}</span>
                  <span>{job.experienceLevel}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {canApply ? (
                <Button icon={Send} onClick={() => setApplyOpen(true)}>
                  {job.easyApply ? 'Easy Apply' : 'Apply now'}
                </Button>
              ) : applied ? (
                <Button variant="secondary" icon={CheckCircle2} disabled>
                  Applied · {applied.status}
                </Button>
              ) : (
                <Badge tone="neutral">This job is closed</Badge>
              )}
              <Button variant="secondary" icon={Bookmark} onClick={() => save.mutate()} loading={save.isPending}>
                {job.isSaved ? 'Saved' : 'Save'}
              </Button>
              {applied && (
                <Button variant="ghost" onClick={() => navigate('/jobs/applications')}>
                  View my applications
                </Button>
              )}
            </div>

            <div className="mt-5 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Salary</p>
                <p className="mt-0.5 font-medium text-ink-800">{job.salaryMin || job.salaryMax ? salaryLabel(job) : 'Not disclosed'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Posted</p>
                <p className="mt-0.5 font-medium text-ink-800">{timeAgo(job.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Applicants</p>
                <p className="mt-0.5 font-medium text-ink-800">{compactNumber(job.applicantCount || 0)}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold text-ink-900">About the job</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{job.description}</p>

            {job.responsibilities?.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold text-ink-900">Responsibilities</h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-600">
                  {job.responsibilities.map((r) => (
                    <li key={r} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-400" />
                      {r}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {job.qualifications?.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold text-ink-900">Qualifications</h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-600">
                  {job.qualifications.map((r) => (
                    <li key={r} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-400" />
                      {r}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {job.skills?.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold text-ink-900">Skills</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {job.skills.map((s) => (
                    <span key={s} className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-ink-600">
                      {s}
                    </span>
                  ))}
                </div>
              </>
            )}

            {job.questions?.length > 0 && (
              <>
                <h3 className="mt-6 font-semibold text-ink-900">Screening questions</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-600">
                  {job.questions.map((qq) => (
                    <li key={qq.question}>{qq.question}</li>
                  ))}
                </ol>
              </>
            )}

            {job.deadline && (
              <p className="mt-6 flex items-center gap-1.5 text-sm text-ink-500">
                <CalendarClock size={15} /> Apply before {fullDate(job.deadline)}
              </p>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900">About the company</h3>
            <Link to={`/companies/${job.company?.slug}`} className="mt-3 flex items-center gap-3 hover:opacity-80">
              <CompanyMark company={job.company} size={44} />
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink-900">
                  {job.company?.name}
                  {job.company?.verified && <BadgeCheck size={13} className="text-brand-600" />}
                </p>
                <p className="truncate text-xs text-ink-500">{job.company?.industry || 'Company'}</p>
              </div>
            </Link>
            <ul className="mt-4 space-y-2 text-sm text-ink-600">
              {job.company?.size && (
                <li className="flex items-center gap-2">
                  <Users size={14} className="text-ink-400" /> {job.company.size}
                </li>
              )}
              {job.company?.headquarters && (
                <li className="flex items-center gap-2">
                  <MapPin size={14} className="text-ink-400" /> {job.company.headquarters}
                </li>
              )}
              {job.company?.followerCount > 0 && (
                <li className="flex items-center gap-2">
                  <Building2 size={14} className="text-ink-400" /> {compactNumber(job.company.followerCount)} followers
                </li>
              )}
            </ul>
            <Button as="a" variant="secondary" size="sm" className="mt-4 w-full" onClick={() => navigate(`/companies/${job.company?.slug}`)}>
              View company
            </Button>
          </Card>

          {job.recruiter && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Posted by</h3>
              <Link to={`/profile/${job.recruiter.username}`} className="mt-3 flex items-center gap-3 hover:opacity-80">
                <Avatar src={avatarUrl(job.recruiter.avatar)} name={job.recruiter.name} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">{job.recruiter.name}</p>
                  <p className="truncate text-xs text-ink-500">{job.recruiter.headline}</p>
                </div>
              </Link>
            </Card>
          )}

          {job.relatedJobs?.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Similar jobs</h3>
              <ul className="mt-3 space-y-3">
                {job.relatedJobs.map((r) => (
                  <li key={r._id}>
                    <Link to={`/jobs/${r._id}`} className="block hover:opacity-80">
                      <p className="text-sm font-medium text-ink-800">{r.title}</p>
                      <p className="text-xs text-ink-500">
                        {r.company?.name} · {r.location || 'Flexible'}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>

      {applyOpen && <ApplyModal open onClose={() => setApplyOpen(false)} job={job} />}
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* My applications                                                     */
/* ------------------------------------------------------------------ */

export function MyApplications() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['applications'],
    queryFn: () => api.get('/applications/me'),
  });

  const withdraw = useMutation({
    mutationFn: (id) => api.post(`/applications/${id}/withdraw`),
    onSuccess: () => {
      toastSuccess('Application withdrawn');
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (e) => toastError(e.message),
  });

  const apps = data?.data || [];

  return (
    <PageContainer size="md">
      <PageHeader title="My applications" description="Track every role you have applied for and its current status." />
      {isLoading ? (
        <LoadingBlock label="Loading applications" />
      ) : isError ? (
        <ErrorState message="Could not load your applications." onRetry={refetch} />
      ) : apps.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title="No applications yet"
            description="Browse open roles and apply with your resume in a couple of clicks."
            action={<Button onClick={() => window.location.assign('/jobs')}>Find jobs</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <Card key={app._id} className="p-5">
              <div className="flex flex-wrap items-start gap-4">
                <CompanyMark company={app.job?.company} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={`/jobs/${app.job?._id}`} className="text-[15px] font-semibold text-ink-900 hover:text-brand-700">
                        {app.job?.title || 'Job no longer available'}
                      </Link>
                      <p className="text-sm text-ink-600">{app.job?.company?.name}</p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                    <span>Applied {timeAgo(app.createdAt)}</span>
                    {app.job?.location && (
                      <span className="flex items-center gap-1">
                        <MapPin size={12} /> {app.job.location}
                      </span>
                    )}
                    {app.resumeName && <span>Resume: {app.resumeName}</span>}
                  </div>

                  {app.history?.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {app.history.map((h, i) => (
                        <span key={i} className="flex items-center gap-2 text-xs text-ink-500">
                          {i > 0 && <ChevronRight size={12} className="text-ink-300" />}
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5',
                              i === app.history.length - 1 ? 'bg-brand-50 font-medium text-brand-700' : 'bg-canvas'
                            )}
                          >
                            {h.status} · {monthYear(h.at)}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => window.location.assign(`/jobs/${app.job?._id}`)}>
                      View job
                    </Button>
                    {!['Offered', 'Withdrawn', 'Rejected'].includes(app.status) && (
                      <Button
                        size="sm"
                        variant="danger-soft"
                        icon={XCircle}
                        onClick={() => withdraw.mutate(app._id)}
                        loading={withdraw.isPending && withdraw.variables === app._id}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
