import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Briefcase, Check, GraduationCap, MapPin, Sparkles, Target, UserRound, Wand2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import { Avatar, Button, Input, Logo, Select, Textarea } from '../components/ui';
import { cn } from '../lib/utils';

const steps = [
  { key: 'type', label: 'Your goals', icon: Target },
  { key: 'basics', label: 'Basics', icon: UserRound },
  { key: 'story', label: 'Your story', icon: Sparkles },
  { key: 'skills', label: 'Skills', icon: Wand2 },
  { key: 'experience', label: 'Experience', icon: Briefcase },
  { key: 'education', label: 'Education', icon: GraduationCap },
  { key: 'interests', label: 'Interests', icon: Sparkles },
];

const profileTypes = [
  { value: 'student', label: 'Student', body: 'Learning, building projects, and looking for a first opportunity.' },
  { value: 'professional', label: 'Professional', body: 'Working in a role and growing expertise over time.' },
  { value: 'freelancer', label: 'Freelancer', body: 'Independent, project-based, or consulting work.' },
  { value: 'entrepreneur', label: 'Entrepreneur', body: 'Building a company, product, or community.' },
  { value: 'recruiter', label: 'Recruiter', body: 'Hiring and helping people find the right teams.' },
];

const openToOptions = ['Full-time roles', 'Part-time roles', 'Freelance projects', 'Mentoring', 'Being mentored', 'Speaking', 'Advisory', 'Collaboration'];
const interestOptions = ['design', 'frontend', 'react', 'accessibility', 'productdesign', 'uxresearch', 'productmanagement', 'leadership', 'careergrowth', 'remotework', 'data', 'analytics', 'marketing', 'backend', 'systemdesign', 'healthtech', 'sustainability', 'freelancing', 'javascript', 'learning'];

export default function Onboarding() {
  const { user, patchUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const sentSections = useRef(new Set());
  const [form, setForm] = useState({
    profileType: user?.profileType || 'professional',
    headline: user?.headline || '',
    location: user?.location || '',
    country: user?.country || '',
    industry: user?.industry || '',
    about: user?.about || '',
    openTo: user?.openTo || [],
    skillsText: user?.skills?.map((s) => s.name).join(', ') || '',
    experience: { title: '', company: '', startDate: '', current: true, description: '' },
    education: { institution: '', degree: '', field: '', endDate: '' },
    interests: user?.interests || [],
    avatar: user?.avatar || '',
  });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const toggle = (key, value) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const skills = useMemo(
    () =>
      form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
    [form.skillsText]
  );

  const stepData = () => {
    switch (steps[step].key) {
      case 'type':
        return { profileType: form.profileType };
      case 'basics':
        return { headline: form.headline, location: form.location, country: form.country, industry: form.industry };
      case 'story':
        return { about: form.about, openTo: form.openTo };
      case 'skills':
        return { skills: skills.map((name) => ({ name, level: 'Intermediate' })) };
      case 'experience':
        return form.experience.title && form.experience.company && !sentSections.current.has('experience')
          ? { experience: [{ ...form.experience, employmentType: 'Full-time' }] }
          : {};
      case 'education':
        return form.education.institution && !sentSections.current.has('education')
          ? { education: [{ ...form.education, endDate: form.education.endDate || undefined }] }
          : {};
      case 'interests':
        return { interests: form.interests, avatar: form.avatar };
      default:
        return {};
    }
  };

  const persist = async (complete = false) => {
    const data = stepData();
    const res = await api.put('/users/me/onboarding', { step: step + 1, data, complete });
    if (data.experience) sentSections.current.add('experience');
    if (data.education) sentSections.current.add('education');
    patchUser(res.data);
    return res.data;
  };

  const next = async () => {
    setBusy(true);
    try {
      const updated = await persist(false);
      if (step === steps.length - 1 || updated.onboardingComplete) {
        toastSuccess('Your profile is ready');
        navigate('/', { replace: true });
      } else {
        setStep((s) => Math.min(steps.length - 1, s + 1));
      }
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const skip = async () => {
    setBusy(true);
    try {
      await persist(true);
      navigate('/', { replace: true });
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const uploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.upload(file, 'avatar');
      setForm((f) => ({ ...f, avatar: res.data.url }));
      toastSuccess('Photo uploaded');
    } catch (err) {
      toastError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const key = steps[step].key;
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <Logo />
          <button onClick={skip} disabled={busy} className="text-xs font-semibold text-ink-500 hover:text-ink-900 disabled:opacity-50">
            Skip for now
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
        <div className="mb-7">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink-500">
            <span>Step {step + 1} of {steps.length}</span>
            <span>{Math.round(((step + 1) / steps.length) * 100)}% complete</span>
          </div>
          <div className="flex gap-1.5">
            {steps.map((s, i) => (
              <div key={s.key} className={cn('h-1.5 flex-1 rounded-full transition', i <= step ? 'bg-brand-600' : 'bg-ink-100')} />
            ))}
          </div>
          <div className="mt-5 flex items-center gap-2 text-sm font-bold text-brand-700">
            {(() => {
              const Icon = steps[step].icon;
              return <Icon size={18} />;
            })()}
            {steps[step].label}
          </div>
        </div>

        <div className="card p-5 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div key={key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }}>
              {key === 'type' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">What brings you to LINKUP?</h1>
                  <p className="mt-1 text-sm text-ink-500">This shapes your feed and suggestions. You can change it later.</p>
                  <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                    {profileTypes.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, profileType: t.value }))}
                        className={cn(
                          'rounded-xl border p-4 text-left transition',
                          form.profileType === t.value ? 'border-brand-400 bg-brand-50/60 ring-2 ring-brand-100' : 'border-line hover:border-brand-200 hover:bg-ink-50'
                        )}
                      >
                        <span className="flex items-center justify-between">
                          <span className="text-sm font-bold text-ink-900">{t.label}</span>
                          {form.profileType === t.value && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white"><Check size={12} strokeWidth={3} /></span>}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-500">{t.body}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {key === 'basics' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Let’s set up the essentials</h1>
                  <p className="mt-1 text-sm text-ink-500">A clear headline helps the right people find you.</p>
                  <div className="mt-5 flex items-center gap-4">
                    <Avatar user={{ ...user, avatar: form.avatar }} size={72} />
                    <div>
                      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadAvatar} />
                      <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>Upload photo</Button>
                      <p className="mt-1 text-[11px] text-ink-400">JPG, PNG, WebP or GIF. Max 15 MB.</p>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3.5">
                    <Input label="Headline" value={form.headline} onChange={set('headline')} placeholder="e.g. Product designer focused on design systems" maxLength={160} />
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Input label="Location" value={form.location} onChange={set('location')} placeholder="Berlin, Germany" />
                      <Input label="Country" value={form.country} onChange={set('country')} placeholder="Germany" />
                    </div>
                    <Input label="Industry" value={form.industry} onChange={set('industry')} placeholder="Design, Software Development…" />
                  </div>
                </div>
              )}

              {key === 'story' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Tell people what you do</h1>
                  <p className="mt-1 text-sm text-ink-500">Write like a person, not a brochure. Two or three honest paragraphs go a long way.</p>
                  <div className="mt-5 space-y-4">
                    <Textarea label="About" value={form.about} onChange={set('about')} rows={7} maxLength={2600} placeholder="What are you working on? What do you care about? What are you looking for next?" hint={`${form.about.length}/2600`} />
                    <div>
                      <span className="label">Open to</span>
                      <div className="flex flex-wrap gap-2">
                        {openToOptions.map((o) => (
                          <button
                            key={o}
                            type="button"
                            onClick={() => toggle('openTo', o)}
                            className={cn(
                              'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                              form.openTo.includes(o) ? 'border-brand-300 bg-brand-50 text-brand-800' : 'border-line text-ink-600 hover:border-ink-300'
                            )}
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {key === 'skills' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">What are you good at?</h1>
                  <p className="mt-1 text-sm text-ink-500">Add up to 20 skills, separated by commas. You can fine-tune levels later.</p>
                  <div className="mt-5">
                    <Textarea label="Skills" value={form.skillsText} onChange={set('skillsText')} rows={4} placeholder="Design systems, Accessibility, React, User research…" />
                    {skills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {skills.map((s) => (
                          <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {key === 'experience' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Add your most recent role</h1>
                  <p className="mt-1 text-sm text-ink-500">Optional — but it is the first thing most people look for.</p>
                  <div className="mt-5 grid gap-3.5">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Input label="Job title" value={form.experience.title} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, title: e.target.value } }))} placeholder="Product Designer" />
                      <Input label="Company" value={form.experience.company} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, company: e.target.value } }))} placeholder="Company name" />
                    </div>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Input label="Start date" type="date" value={form.experience.startDate} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, startDate: e.target.value } }))} />
                      <Input label="End date" type="date" value={form.experience.endDate || ''} disabled={form.experience.current} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, endDate: e.target.value } }))} />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-ink-600">
                      <input type="checkbox" className="accent-brand-600" checked={form.experience.current} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, current: e.target.checked } }))} />
                      I currently work here
                    </label>
                    <Textarea label="Description" value={form.experience.description} onChange={(e) => setForm((f) => ({ ...f, experience: { ...f.experience, description: e.target.value } }))} rows={4} placeholder="What did you own? What changed because of your work?" />
                  </div>
                </div>
              )}

              {key === 'education' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Where did you study?</h1>
                  <p className="mt-1 text-sm text-ink-500">Optional. Add the programme most relevant to your work.</p>
                  <div className="mt-5 grid gap-3.5">
                    <Input label="Institution" value={form.education.institution} onChange={(e) => setForm((f) => ({ ...f, education: { ...f.education, institution: e.target.value } }))} placeholder="University name" />
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Input label="Degree" value={form.education.degree} onChange={(e) => setForm((f) => ({ ...f, education: { ...f.education, degree: e.target.value } }))} placeholder="BSc, MA, Diploma…" />
                      <Input label="Field of study" value={form.education.field} onChange={(e) => setForm((f) => ({ ...f, education: { ...f.education, field: e.target.value } }))} placeholder="Computer Science" />
                    </div>
                    <Input label="Graduation date" type="date" value={form.education.endDate} onChange={(e) => setForm((f) => ({ ...f, education: { ...f.education, endDate: e.target.value } }))} />
                  </div>
                </div>
              )}

              {key === 'interests' && (
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-ink-900">Pick a few interests</h1>
                  <p className="mt-1 text-sm text-ink-500">We use these to rank your feed and suggestions. Choose at least three.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {interestOptions.map((i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => toggle('interests', i)}
                        className={cn(
                          'rounded-full border px-3.5 py-2 text-sm font-semibold transition',
                          form.interests.includes(i) ? 'border-brand-300 bg-brand-50 text-brand-800' : 'border-line text-ink-600 hover:border-ink-300'
                        )}
                      >
                        #{i}
                      </button>
                    ))}
                  </div>
                  <div className="mt-8 rounded-xl border border-dashed border-line bg-ink-50/50 p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-ink-800"><Sparkles size={15} className="text-brand-600" /> Almost there</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-500">
                      You can skip this step and add interests later. Your profile completion indicator will show what is still missing.
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between border-t border-line pt-4">
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || busy} className="gap-1.5">
              <ArrowLeft size={15} /> Back
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={skip} disabled={busy}>Skip</Button>
              <Button onClick={next} loading={busy} className="gap-1.5">
                {step === steps.length - 1 ? 'Finish' : 'Continue'} <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
