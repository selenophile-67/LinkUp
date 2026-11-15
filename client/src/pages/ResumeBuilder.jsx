import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import { Download, FileUp, Loader2, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { monthYear } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import { Button, Card, Textarea } from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const fmtRange = (start, end, current) =>
  `${monthYear(start) || '—'} – ${current ? 'Present' : monthYear(end) || 'Present'}`;

const SECTION_OPTIONS = [
  ['summary', 'Summary'],
  ['experience', 'Experience'],
  ['education', 'Education'],
  ['skills', 'Skills'],
  ['projects', 'Projects'],
  ['certifications', 'Certifications'],
  ['achievements', 'Achievements'],
];

function buildPdf(profile, { summary, include, accent }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const maxW = W - M * 2;
  const accentColor = accent ? [37, 99, 235] : [17, 24, 39];
  let y = M;

  const ensure = (h) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const write = (text, size, style = 'normal', color = [55, 65, 81], lh = null, indent = 0) => {
    if (!text) return;
    const lineHeight = lh || size * 1.45;
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text), maxW - indent);
    lines.forEach((line) => {
      ensure(lineHeight);
      doc.text(line, M + indent, y);
      y += lineHeight;
    });
  };
  const section = (title) => {
    y += 10;
    ensure(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...accentColor);
    doc.setCharSpace(0.7);
    doc.text(title.toUpperCase(), M, y);
    doc.setCharSpace(0);
    doc.setDrawColor(226, 232, 240);
    doc.line(M, y + 7, W - M, y + 7);
    y += 20;
  };
  const entryHeading = (title, meta) => {
    ensure(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(17, 24, 39);
    const lines = doc.splitTextToSize(title, maxW - 130);
    lines.forEach((line, i) => {
      ensure(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.8);
      doc.setTextColor(17, 24, 39);
      doc.text(line, M, y);
      if (i === 0 && meta) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(100, 116, 139);
        doc.text(meta, W - M, y, { align: 'right' });
      }
      y += 14;
    });
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...accentColor);
  doc.splitTextToSize(profile.name || 'Your name', maxW).forEach((line) => {
    doc.text(line, M, y);
    y += 27;
  });
  if (profile.headline) write(profile.headline, 11.5, 'normal', [71, 85, 105], 15);
  const contact = [
    profile.location,
    profile.website,
    profile.username ? `linkup.dev/in/${profile.username}` : null,
  ].filter(Boolean);
  if (contact.length) {
    y += 2;
    write(contact.join('  •  '), 9, 'normal', [100, 116, 139], 12);
  }
  y += 2;
  doc.setDrawColor(...accentColor);
  doc.setLineWidth(1.4);
  doc.line(M, y, W - M, y);
  doc.setLineWidth(0.4);
  y += 4;

  if (include.summary && summary?.trim()) {
    section('Summary');
    write(summary.trim(), 10, 'normal', [55, 65, 81], 14);
  }

  if (include.experience && profile.experience?.length) {
    section('Experience');
    profile.experience.forEach((exp) => {
      entryHeading(exp.title, fmtRange(exp.startDate, exp.endDate, exp.current));
      write([exp.company, exp.location].filter(Boolean).join(' · '), 9.6, 'normal', [71, 85, 105], 13);
      y += 1;
      if (exp.description) write(exp.description, 9.7, 'normal', [55, 65, 81], 13.2);
      if (exp.skills?.length) write(exp.skills.join(' · '), 8.8, 'italic', [100, 116, 139], 12);
      y += 7;
    });
  }

  if (include.education && profile.education?.length) {
    section('Education');
    profile.education.forEach((edu) => {
      const title = [edu.degree, edu.field].filter(Boolean).join(', ') || edu.institution;
      entryHeading(title, fmtRange(edu.startDate, edu.endDate, false));
      write([edu.degree || edu.field ? edu.institution : null, edu.grade ? `Grade: ${edu.grade}` : null].filter(Boolean).join(' · '), 9.6, 'normal', [71, 85, 105], 13);
      if (edu.description) write(edu.description, 9.6, 'normal', [55, 65, 81], 13);
      y += 7;
    });
  }

  if (include.skills && profile.skills?.length) {
    section('Skills');
    write(profile.skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean).join('  ·  '), 10, 'normal', [55, 65, 81], 14);
  }

  if (include.projects && profile.projects?.length) {
    section('Projects');
    profile.projects.forEach((p) => {
      entryHeading(p.title);
      if (p.technologies?.length) write(p.technologies.join(' · '), 8.8, 'italic', [100, 116, 139], 12);
      if (p.description) write(p.description, 9.7, 'normal', [55, 65, 81], 13.2);
      if (p.url) write(p.url, 8.8, 'normal', accentColor, 12);
      y += 7;
    });
  }

  if (include.certifications && profile.certifications?.length) {
    section('Certifications');
    profile.certifications.forEach((c) => {
      entryHeading(c.name, monthYear(c.issueDate));
      const meta = [c.organization, c.credentialId ? `ID ${c.credentialId}` : null].filter(Boolean).join(' · ');
      if (meta) write(meta, 9.4, 'normal', [71, 85, 105], 12.5);
      y += 6;
    });
  }

  if (include.achievements && profile.achievements?.length) {
    section('Achievements');
    profile.achievements.forEach((a) => {
      entryHeading(a.title, monthYear(a.date));
      const meta = [a.type, a.organization].filter(Boolean).join(' · ');
      if (meta) write(meta, 9.4, 'normal', [71, 85, 105], 12.5);
      if (a.description) write(a.description, 9.6, 'normal', [55, 65, 81], 13);
      y += 6;
    });
  }

  return doc;
}

function fileSafeName(name = 'resume') {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume';
}

function ResumeSheet({ profile, summary, include, accent }) {
  const exp = include.experience ? profile.experience || [] : [];
  const edu = include.education ? profile.education || [] : [];
  const skills = include.skills ? profile.skills || [] : [];
  const projects = include.projects ? profile.projects || [] : [];
  const certs = include.certifications ? profile.certifications || [] : [];
  const achievements = include.achievements ? profile.achievements || [] : [];
  const accentText = accent ? 'text-brand-700' : 'text-ink-900';

  const Section = ({ title, children }) => (
    <section className="mt-5">
      <h3 className={`text-[10px] font-bold uppercase tracking-[0.14em] ${accentText}`}>{title}</h3>
      <div className="mt-1 border-t border-ink-200" />
      <div className="mt-2.5 space-y-3">{children}</div>
    </section>
  );

  return (
    <div className="rounded-xl border border-line bg-white p-8 text-ink-800 shadow-soft sm:p-10">
      <header>
        <h1 className={`text-3xl font-bold tracking-tight ${accentText}`}>{profile.name}</h1>
        {profile.headline && <p className="mt-1 text-sm text-ink-600">{profile.headline}</p>}
        <p className="mt-2 text-[11px] text-ink-400">
          {[profile.location, profile.website, profile.username && `linkup.dev/in/${profile.username}`].filter(Boolean).join('  •  ')}
        </p>
        <div className={`mt-3 h-px ${accent ? 'bg-brand-600' : 'bg-ink-800'}`} />
      </header>

      {include.summary && summary?.trim() && (
        <Section title="Summary">
          <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-ink-700">{summary.trim()}</p>
        </Section>
      )}

      {exp.length > 0 && (
        <Section title="Experience">
          {exp.map((e) => (
            <div key={e._id || `${e.title}-${e.company}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-semibold text-ink-900">{e.title}</p>
                <p className="text-[10.5px] text-ink-400">{fmtRange(e.startDate, e.endDate, e.current)}</p>
              </div>
              <p className="text-[12px] text-ink-600">{[e.company, e.location].filter(Boolean).join(' · ')}</p>
              {e.description && <p className="mt-1 whitespace-pre-line text-[11.5px] leading-relaxed text-ink-600">{e.description}</p>}
              {e.skills?.length > 0 && <p className="mt-1 text-[10.5px] italic text-ink-400">{e.skills.join(' · ')}</p>}
            </div>
          ))}
        </Section>
      )}

      {edu.length > 0 && (
        <Section title="Education">
          {edu.map((e) => (
            <div key={e._id || e.institution}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-semibold text-ink-900">{[e.degree, e.field].filter(Boolean).join(', ') || e.institution}</p>
                <p className="text-[10.5px] text-ink-400">{fmtRange(e.startDate, e.endDate, false)}</p>
              </div>
              <p className="text-[12px] text-ink-600">{[e.degree || e.field ? e.institution : null, e.grade && `Grade: ${e.grade}`].filter(Boolean).join(' · ')}</p>
              {e.description && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{e.description}</p>}
            </div>
          ))}
        </Section>
      )}

      {skills.length > 0 && (
        <Section title="Skills">
          <p className="text-[12px] leading-relaxed text-ink-700">
            {skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean).join('  ·  ')}
          </p>
        </Section>
      )}

      {projects.length > 0 && (
        <Section title="Projects">
          {projects.map((p) => (
            <div key={p._id || p.title}>
              <p className="text-sm font-semibold text-ink-900">{p.title}</p>
              {p.technologies?.length > 0 && <p className="text-[10.5px] italic text-ink-400">{p.technologies.join(' · ')}</p>}
              {p.description && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{p.description}</p>}
              {p.url && <p className={`mt-0.5 break-all text-[10.5px] ${accentText}`}>{p.url}</p>}
            </div>
          ))}
        </Section>
      )}

      {certs.length > 0 && (
        <Section title="Certifications">
          {certs.map((c) => (
            <div key={c._id || c.name}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-semibold text-ink-900">{c.name}</p>
                <p className="text-[10.5px] text-ink-400">{monthYear(c.issueDate)}</p>
              </div>
              <p className="text-[12px] text-ink-600">
                {[c.organization, c.credentialId && `ID ${c.credentialId}`].filter(Boolean).join(' · ')}
              </p>
            </div>
          ))}
        </Section>
      )}

      {achievements.length > 0 && (
        <Section title="Achievements">
          {achievements.map((a) => (
            <div key={a._id || a.title}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-semibold text-ink-900">{a.title}</p>
                <p className="text-[10.5px] text-ink-400">{monthYear(a.date)}</p>
              </div>
              <p className="text-[12px] text-ink-600">{[a.type, a.organization].filter(Boolean).join(' · ')}</p>
              {a.description && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{a.description}</p>}
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

export default function ResumeBuilder() {
  const authUser = useAuth((s) => s.user);
  const patchUser = useAuth((s) => s.patchUser);
  const { data, isLoading } = useQuery({
    queryKey: ['profile', authUser?.username],
    queryFn: () => api.get(`/users/${authUser.username}`),
    enabled: !!authUser?.username,
  });
  const profile = data?.user || authUser;

  const [summary, setSummary] = useState('');
  const [accent, setAccent] = useState(true);
  const [include, setInclude] = useState({
    summary: true,
    experience: true,
    education: true,
    skills: true,
    projects: true,
    certifications: true,
    achievements: true,
  });
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (profile && !initialized) {
      setSummary(profile.about || '');
      setInitialized(true);
    }
  }, [profile, initialized]);

  const counts = useMemo(
    () => ({
      summary: summary.trim() ? 1 : 0,
      experience: profile?.experience?.length || 0,
      education: profile?.education?.length || 0,
      skills: profile?.skills?.length || 0,
      projects: profile?.projects?.length || 0,
      certifications: profile?.certifications?.length || 0,
      achievements: profile?.achievements?.length || 0,
    }),
    [profile, summary]
  );

  const opts = { summary, include, accent };

  const download = () => {
    if (!profile?.name) return;
    const doc = buildPdf(profile, opts);
    doc.save(`${fileSafeName(profile.name)}-resume.pdf`);
  };

  const attach = useMutation({
    mutationFn: async () => {
      const blob = buildPdf(profile, opts).output('blob');
      const file = new File([blob], `${fileSafeName(profile.name)}-resume.pdf`, { type: 'application/pdf' });
      const upload = await api.upload(file, 'resume');
      const res = await api.put('/users/me/resume', { url: upload.data.url, name: upload.data.name });
      return res.data;
    },
    onSuccess: (resume) => {
      patchUser({ resume });
      toastSuccess('Resume attached to your profile');
    },
    onError: (e) => toastError(e.message),
  });

  if (isLoading && !profile) {
    return (
      <PageContainer size="lg">
        <div className="flex items-center justify-center py-24 text-ink-400">
          <Loader2 size={22} className="animate-spin" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer size="lg">
      <PageHeader
        title="Resume builder"
        description="Turn your LINKUP profile into a clean PDF. Fix anything missing on your profile first for the best result."
        actions={
          <>
            {profile?.resume?.url && (
              <Button as="a" href={profile.resume.url} target="_blank" rel="noreferrer" variant="ghost" size="sm">
                Current resume
              </Button>
            )}
            <Button variant="secondary" icon={Download} onClick={download}>
              Download PDF
            </Button>
            <Button icon={FileUp} onClick={() => attach.mutate()} loading={attach.isPending}>
              Attach to profile
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink-900">Sections</h2>
            <p className="mt-0.5 text-xs text-ink-500">Include only what strengthens the version you are sending.</p>
            <div className="mt-3 space-y-1">
              {SECTION_OPTIONS.map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-canvas"
                >
                  <span className="flex items-center gap-2 text-sm text-ink-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                      checked={include[key]}
                      onChange={(e) => setInclude((s) => ({ ...s, [key]: e.target.checked }))}
                    />
                    {label}
                  </span>
                  <span className="text-[11px] text-ink-400">{counts[key] || '—'}</span>
                </label>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink-900">Summary</h2>
            <p className="mt-0.5 text-xs text-ink-500">Defaults to your profile About. Edit it for this version of the resume.</p>
            <Textarea className="mt-2" rows={7} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={1200} />
            <p className="mt-1 text-right text-[11px] text-ink-400">{summary.length}/1200</p>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink-900">Style</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                onClick={() => setAccent(true)}
                className={accent ? 'rounded-lg border border-brand-300 bg-brand-50 p-3 text-left' : 'rounded-lg border border-line p-3 text-left hover:bg-canvas'}
              >
                <span className="block text-sm font-semibold text-brand-700">Accent</span>
                <span className="text-[11px] text-ink-500">Blue headings</span>
              </button>
              <button
                onClick={() => setAccent(false)}
                className={!accent ? 'rounded-lg border border-brand-300 bg-brand-50 p-3 text-left' : 'rounded-lg border border-line p-3 text-left hover:bg-canvas'}
              >
                <span className="block text-sm font-semibold text-ink-900">Classic</span>
                <span className="text-[11px] text-ink-500">Monochrome</span>
              </button>
            </div>
            <p className="mt-3 flex items-start gap-2 text-[11px] text-ink-400">
              <Printer size={13} className="mt-0.5 shrink-0" />
              Uses your profile name, contact details and real entries. Empty sections are skipped automatically.
            </p>
          </Card>
        </div>

        <div className="min-w-0">
          <ResumeSheet profile={profile || {}} summary={summary} include={include} accent={accent} />
        </div>
      </div>
    </PageContainer>
  );
}
