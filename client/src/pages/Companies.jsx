import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  BadgeCheck,
  Building2,
  CalendarDays,
  ExternalLink,
  Globe,
  MapPin,
  Pencil,
  Plus,
  Search,
  Star,
  Users,
  Briefcase,
  TrendingUp,
  Eye,
  MousePointerClick,
  Share2,
} from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, compactNumber, monthYear, salaryLabel, timeAgo, cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess, toast } from '../store/ui';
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
  PageTabs,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';
import { Composer, PostCard } from '../components/Social';

const SIZES = ['1-10 employees', '11-50 employees', '51-200 employees', '201-500 employees', '501-1,000 employees', '1,001-5,000 employees', '5,001+ employees'];

export function CompanyFormModal({ open, onClose, company }) {
  const queryClient = useQueryClient();
  const patchUser = useAuth((s) => s.patchUser);
  const [form, setForm] = useState({
    name: company?.name || '',
    industry: company?.industry || '',
    size: company?.size || '11-50 employees',
    headquarters: company?.headquarters || '',
    website: company?.website || '',
    founded: company?.founded || '',
    description: company?.description || '',
    specialties: (company?.specialties || []).join(', '),
  });
  const [logo, setLogo] = useState(company?.logo || '');
  const [cover, setCover] = useState(company?.cover || '');
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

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
    mutationFn: (payload) => (company ? api.put(`/companies/${company._id}`, payload) : api.post('/companies', payload)),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['company'] });
      if (!company) {
        patchUser({ role: 'company_admin', companyId: res.data._id });
        toastSuccess('Company page created');
      } else {
        toastSuccess('Company page updated');
      }
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    mutation.mutate({
      ...form,
      logo,
      cover,
      specialties: form.specialties.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={company ? 'Edit company page' : 'Create a company page'} size="xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas/60 p-4">
          <div className="relative">
            {logo ? (
              <img src={logo} alt="Logo" className="h-16 w-16 rounded-xl border border-line bg-white object-cover" />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-xl bg-brand-50 text-xl font-bold text-brand-700">
                {(form.name || 'C')[0]}
              </span>
            )}
            <label className="absolute -bottom-1 -right-1 cursor-pointer rounded-full border border-line bg-white p-1.5 shadow-sm hover:bg-ink-50">
              <Pencil size={12} />
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0], 'logo', setLogo)} />
            </label>
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-ink-800">Company logo</p>
            <p className="text-xs text-ink-400">{uploading === 'logo' ? 'Uploading…' : 'Square image works best'}</p>
          </div>
          <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50">
            {uploading === 'cover' ? 'Uploading…' : 'Upload cover'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0], 'cover', setCover)} />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Company name" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <Input label="Industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Software Development" />
          <Select label="Company size" value={form.size} onChange={(e) => set('size', e.target.value)}>
            {SIZES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Input label="Headquarters" value={form.headquarters} onChange={(e) => set('headquarters', e.target.value)} placeholder="Berlin, Germany" />
          <Input label="Website" type="url" value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
          <Input label="Founded" value={form.founded} onChange={(e) => set('founded', e.target.value)} placeholder="2015" />
        </div>
        <Textarea label="About the company" rows={5} value={form.description} onChange={(e) => set('description', e.target.value)} />
        <Input
          label="Specialties (comma separated)"
          value={form.specialties}
          onChange={(e) => set('specialties', e.target.value)}
          placeholder="Design systems, Developer tools, Accessibility"
        />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {company ? 'Save changes' : 'Create page'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Stars({ value = 0, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-ink-200'}
        />
      ))}
    </span>
  );
}

export function Companies() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const user = useAuth((s) => s.user);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['companies', search, industry],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search) params.set('q', search);
      if (industry) params.set('industry', industry);
      params.set('limit', '12');
      return api.get(`/companies?${params.toString()}`);
    },
  });

  const follow = useMutation({
    mutationFn: (id) => api.post(`/companies/${id}/follow`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (e) => toastError(e.message),
  });

  const companies = data?.data || [];
  const canCreate = ['recruiter', 'company_admin', 'admin'].includes(user?.role);

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Companies"
        description="Follow companies you care about and see their people, jobs and updates."
        action={
          canCreate && (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Create company page
            </Button>
          )
        }
      />

      <Card className="mb-4 p-3">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
          }}
        >
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="field h-10 w-full pl-9"
              placeholder="Search companies, industries or specialties"
            />
          </div>
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="field h-10 sm:max-w-[220px]"
            placeholder="Filter by industry"
          />
          <Button type="submit" className="sm:w-28">
            Search
          </Button>
        </form>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-20 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-8 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="Could not load companies." onRetry={refetch} />
      ) : companies.length === 0 ? (
        <Card>
          <EmptyState icon={Building2} title="No companies found" description="Try a different search term or industry." />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => (
            <Card key={c._id} className="hover-lift overflow-hidden">
              <Link to={`/companies/${c.slug}`}>
                <div
                  className="h-20 bg-brand-100 bg-cover bg-center"
                  style={{ backgroundImage: c.cover ? `url(${c.cover})` : undefined }}
                />
              </Link>
              <div className="p-4 pt-0">
                <Link to={`/companies/${c.slug}`} className="block">
                  {c.logo ? (
                    <img src={c.logo} alt="" className="-mt-7 h-14 w-14 rounded-xl border-2 border-white bg-white object-cover" />
                  ) : (
                    <span className="-mt-7 grid h-14 w-14 place-items-center rounded-xl border-2 border-white bg-brand-50 font-bold text-brand-700">
                      {c.name[0]}
                    </span>
                  )}
                  <p className="mt-2 flex items-center gap-1 font-semibold text-ink-900 hover:text-brand-700">
                    {c.name}
                    {c.verified && <BadgeCheck size={14} className="text-brand-600" />}
                  </p>
                  <p className="text-xs text-ink-500">{c.industry || 'Company'}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-400">
                    <span className="flex items-center gap-1">
                      <MapPin size={11} /> {c.headquarters || 'Global'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={11} /> {compactNumber(c.followerCount || 0)} followers
                    </span>
                    {c.rating > 0 && (
                      <span className="flex items-center gap-1">
                        <Star size={11} className="fill-amber-400 text-amber-400" /> {c.rating}
                      </span>
                    )}
                  </div>
                </Link>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-500">{c.openJobs || 0} open job{c.openJobs === 1 ? '' : 's'}</span>
                  <Button
                    size="xs"
                    variant={c.isFollowing ? 'secondary' : 'soft'}
                    onClick={() => follow.mutate(c._id)}
                    disabled={follow.isPending && follow.variables === c._id}
                  >
                    {c.isFollowing ? 'Following' : 'Follow'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {createOpen && <CompanyFormModal open onClose={() => setCreateOpen(false)} />}
    </PageContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Detail                                                              */
/* ------------------------------------------------------------------ */

function ReviewModal({ open, onClose, company }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => api.post(`/companies/${company._id}/reviews`, { rating, title, body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company', company.slug] });
      toastSuccess('Review published');
      onClose();
    },
    onError: (e) => setError(e.message),
  });

  return (
    <Modal open={open} onClose={onClose} title={`Review ${company.name}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError('');
          mutation.mutate();
        }}
      >
        <div>
          <p className="label">Rating</p>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>
                <Star size={26} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-ink-300'} />
              </button>
            ))}
          </div>
        </div>
        <Input label="Headline" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Great place to grow" />
        <Textarea label="Your review" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Publish review
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CompanyAnalyticsModal({ open, onClose, company }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['company-analytics', company?._id],
    queryFn: () => api.get(`/companies/${company._id}/analytics`),
    enabled: open && Boolean(company?._id),
  });
  const a = data?.data;
  return (
    <Modal open={open} onClose={onClose} title={`${company?.name} analytics`} size="lg">
      {isLoading ? (
        <LoadingBlock label="Loading analytics" />
      ) : isError ? (
        <ErrorState message="Could not load analytics." onRetry={refetch} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Followers', compactNumber(a.followers || 0), Users],
            ['Open jobs', a.openJobs, Briefcase],
            ['Applications', compactNumber(a.applications || 0), Users],
            ['Job views', compactNumber(a.views || 0), Eye],
            ['Job clicks', compactNumber(a.clicks || 0), MousePointerClick],
            ['View → apply', `${a.conversionRate || 0}%`, TrendingUp],
            ['Employees on LINKUP', a.employees, Users],
            ['Average rating', a.rating ? `${a.rating}/5` : '—', Star],
            ['Reviews', a.reviews, Star],
          ].map(([label, value, Icon]) => (
            <div key={label} className="rounded-xl border border-line p-3">
              <p className="flex items-center gap-1 text-xs text-ink-400">
                <Icon size={13} /> {label}
              </p>
              <p className="mt-1 text-lg font-bold text-ink-900">{value}</p>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function CompanyDetailBody({ company, isFollowing, onFollow, followPending, onReview, onEdit, onAnalytics, isAdmin }) {
  const [tab, setTab] = useState('home');
  const queryClient = useQueryClient();

  const tabs = [
    { key: 'home', label: 'Home' },
    { key: 'jobs', label: `Jobs (${company.openJobs || company.jobs?.length || 0})` },
    { key: 'people', label: `People (${company.employees?.length || 0})` },
    { key: 'reviews', label: `Reviews (${company.reviews?.length || 0})` },
  ];

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div
              className="h-40 bg-cover bg-center"
              style={{
                backgroundImage: company.cover
                  ? `url(${company.cover})`
                  : 'linear-gradient(120deg, #0f2e78 0%, #356dff 60%, #9cc0ff 100%)',
              }}
            />
            <div className="px-5 pb-5 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                {company.logo ? (
                  <img src={company.logo} alt={`${company.name} logo`} className="-mt-10 h-20 w-20 rounded-2xl border-4 border-white bg-white object-cover" />
                ) : (
                  <span className="-mt-10 grid h-20 w-20 place-items-center rounded-2xl border-4 border-white bg-brand-50 text-2xl font-bold text-brand-700">
                    {company.name[0]}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  {isAdmin && (
                    <>
                      <Button variant="secondary" size="sm" icon={Pencil} onClick={onEdit}>
                        Edit page
                      </Button>
                      <Button variant="secondary" size="sm" icon={BarChart3} onClick={onAnalytics}>
                        Analytics
                      </Button>
                    </>
                  )}
                  <Button
                    variant={isFollowing ? 'secondary' : 'primary'}
                    size="sm"
                    icon={isFollowing ? undefined : Plus}
                    onClick={onFollow}
                    loading={followPending}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </Button>
                </div>
              </div>
              <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold tracking-tight text-ink-900">
                {company.name}
                {company.verified && <BadgeCheck size={20} className="text-brand-600" />}
              </h1>
              <p className="text-sm text-ink-600">{company.industry}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                <span className="flex items-center gap-1">
                  <MapPin size={13} /> {company.headquarters || 'Global'}
                </span>
                <span className="flex items-center gap-1">
                  <Users size={13} /> {compactNumber(company.followerCount || 0)} followers
                </span>
                {company.size && <span>{company.size}</span>}
                {company.rating > 0 && (
                  <span className="flex items-center gap-1">
                    <Stars value={company.rating} size={12} /> {company.rating} · {company.reviews?.length || 0} reviews
                  </span>
                )}
                {company.website && (
                  <a href={company.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-700 hover:underline">
                    <Globe size={13} /> {company.website.replace(/^https?:\/\//, '')}
                  </a>
                )}
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-2">
              <PageTabs tabs={tabs} value={tab} onChange={setTab} />
            </div>

            {tab === 'home' && (
              <div className="space-y-5 p-5">
                {company.description && (
                  <div>
                    <h2 className="text-base font-semibold text-ink-900">About</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{company.description}</p>
                  </div>
                )}
                {company.specialties?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {company.specialties.map((s) => (
                      <span key={s} className="rounded-full bg-canvas px-2.5 py-1 text-xs text-ink-600">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                {isAdmin && (
                  <div className="border-t border-line pt-4">
                    <p className="mb-2 text-sm font-semibold text-ink-800">Share an update as {company.name}</p>
                    <Composer
                      company={company}
                      placeholder="Share company news, hiring updates or a milestone…"
                      compact
                      onPosted={() => queryClient.invalidateQueries({ queryKey: ['company', company.slug] })}
                    />
                  </div>
                )}
                <div className="border-t border-line pt-4">
                  <h2 className="mb-3 text-base font-semibold text-ink-900">Updates</h2>
                  {company.posts?.length ? (
                    <div className="space-y-4">
                      {company.posts.map((post) => (
                        <PostCard key={post._id} post={post} onDeleted={() => queryClient.invalidateQueries({ queryKey: ['company', company.slug] })} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-ink-500">No company posts yet.</p>
                  )}
                </div>
              </div>
            )}

            {tab === 'jobs' && (
              <div className="space-y-3 p-5">
                {company.jobs?.length ? (
                  company.jobs.map((job) => (
                    <Link key={job._id} to={`/jobs/${job._id}`} className="block rounded-xl border border-line p-4 hover:border-brand-200 hover:bg-brand-50/30">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">{job.title}</p>
                          <p className="text-xs text-ink-500">
                            {job.location || 'Flexible'} · {job.workplace} · {job.employmentType}
                          </p>
                          {(job.salaryMin || job.salaryMax) && <p className="mt-1 text-xs font-medium text-ink-700">{salaryLabel(job)}</p>}
                        </div>
                        <span className="text-xs text-ink-400">{timeAgo(job.createdAt)}</span>
                      </div>
                    </Link>
                  ))
                ) : (
                  <EmptyState icon={Briefcase} title="No open roles" description="Check back soon or follow the company for updates." />
                )}
              </div>
            )}

            {tab === 'people' && (
              <div className="p-5">
                {company.employees?.length ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {company.employees.map((p) => (
                      <Link key={p._id} to={`/profile/${p.username}`} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-canvas/70">
                        <Avatar src={avatarUrl(p.avatar)} name={p.name} size={40} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-900">{p.name}</p>
                          <p className="truncate text-xs text-ink-500">{p.headline}</p>
                          <p className="truncate text-[11px] text-ink-400">{p.location}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={Users} title="No employees listed" description="Employees who add this company to their profile will appear here." />
                )}
              </div>
            )}

            {tab === 'reviews' && (
              <div className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-4">
                  <div>
                    <p className="flex items-center gap-2 text-2xl font-bold text-ink-900">
                      {company.rating ? company.rating.toFixed(1) : '—'}
                      <Stars value={company.rating || 0} size={16} />
                    </p>
                    <p className="text-xs text-ink-500">{company.reviews?.length || 0} employee reviews</p>
                  </div>
                  <Button size="sm" variant="secondary" icon={Star} onClick={onReview}>
                    Write a review
                  </Button>
                </div>
                {company.reviews?.length ? (
                  <ul className="space-y-4">
                    {[...company.reviews].reverse().map((r) => (
                      <li key={r._id} className="rounded-xl border border-line p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Avatar src={avatarUrl(r.user?.avatar)} name={r.user?.name} size={32} />
                            <div>
                              <Link to={`/profile/${r.user?.username}`} className="text-sm font-medium text-ink-800 hover:text-brand-700">
                                {r.user?.name || 'Member'}
                              </Link>
                              <p className="text-[11px] text-ink-400">{monthYear(r.createdAt)}</p>
                            </div>
                          </div>
                          <Stars value={r.rating} />
                        </div>
                        {r.title && <p className="mt-2 text-sm font-semibold text-ink-800">{r.title}</p>}
                        {r.body && <p className="mt-1 text-sm leading-relaxed text-ink-600">{r.body}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon={Star} title="No reviews yet" description="Be the first to share your experience with this company." />
                )}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900">Company overview</h3>
            <ul className="mt-3 space-y-3 text-sm text-ink-600">
              {company.website && (
                <li>
                  <a href={company.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 break-all text-brand-700 hover:underline">
                    <Globe size={15} className="shrink-0 text-ink-400" /> {company.website.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
              {company.industry && (
                <li className="flex items-center gap-2">
                  <Building2 size={15} className="text-ink-400" /> {company.industry}
                </li>
              )}
              {company.size && (
                <li className="flex items-center gap-2">
                  <Users size={15} className="text-ink-400" /> {company.size}
                </li>
              )}
              {company.headquarters && (
                <li className="flex items-center gap-2">
                  <MapPin size={15} className="text-ink-400" /> {company.headquarters}
                </li>
              )}
              {company.founded && (
                <li className="flex items-center gap-2">
                  <CalendarDays size={15} className="text-ink-400" /> Founded {company.founded}
                </li>
              )}
            </ul>
            <Button
              className="mt-4 w-full"
              variant="secondary"
              size="sm"
              icon={Share2}
              onClick={async () => {
                const url = `${window.location.origin}/companies/${company.slug}`;
                try {
                  await navigator.clipboard.writeText(url);
                  toastSuccess('Company link copied');
                } catch {
                  toastError('Could not copy link');
                }
              }}
            >
              Share company
            </Button>
          </Card>

          {company.admin && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-ink-900">Page admin</h3>
              <Link to={`/profile/${company.admin.username}`} className="mt-3 flex items-center gap-3 hover:opacity-80">
                <Avatar src={avatarUrl(company.admin.avatar)} name={company.admin.name} size={38} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-800">{company.admin.name}</p>
                  <p className="truncate text-xs text-ink-500">{company.admin.headline}</p>
                </div>
              </Link>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}

export function CompanyDetail() {
  const { slug } = useParams();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['company', slug],
    queryFn: () => api.get(`/companies/${slug}`),
  });

  const company = data?.data;

  const follow = useMutation({
    mutationFn: () => api.post(`/companies/${company._id}/follow`),
    onSuccess: (res) => {
      toast(res.data.following ? `Following ${company.name}` : `Unfollowed ${company.name}`);
      queryClient.invalidateQueries({ queryKey: ['company', slug] });
    },
    onError: (e) => toastError(e.message),
  });

  if (isLoading) {
    return (
      <PageContainer size="lg">
        <LoadingBlock label="Loading company" />
      </PageContainer>
    );
  }

  if (isError || !company) {
    return (
      <PageContainer size="md">
        <ErrorState message="This company page could not be found." onRetry={refetch} />
      </PageContainer>
    );
  }

  return (
    <PageContainer size="lg">
      <CompanyDetailBody
        company={company}
        isFollowing={company.isFollowing}
        onFollow={() => follow.mutate()}
        followPending={follow.isPending}
        onReview={() => setReviewOpen(true)}
        onEdit={() => setEditOpen(true)}
        onAnalytics={() => setAnalyticsOpen(true)}
        isAdmin={company.canManage}
      />
      {editOpen && <CompanyFormModal open onClose={() => setEditOpen(false)} company={company} />}
      {reviewOpen && <ReviewModal open onClose={() => setReviewOpen(false)} company={company} />}
      {analyticsOpen && <CompanyAnalyticsModal open onClose={() => setAnalyticsOpen(false)} company={company} />}
    </PageContainer>
  );
}
