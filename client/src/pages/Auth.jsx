import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Briefcase, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, User, Users, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import { Button, Checkbox, Input, Logo, Select } from '../components/ui';
import { cn } from '../lib/utils';

const AuthShell = ({ title, subtitle, children, footer }) => (
  <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
    <div className="relative hidden overflow-hidden bg-ink-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(53,109,255,0.45),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(15,155,142,0.35),transparent_50%)]" />
      <div className="relative">
        <Logo className="[&>span:last-child]:text-white" />
        <h1 className="mt-16 max-w-md text-[42px] font-extrabold leading-[1.08] tracking-tight text-white">
          Connect. Collaborate. <span className="text-cyan-300">Grow.</span>
        </h1>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/70">
          LINKUP is where ambitious people share work in progress, find the right collaborators, and move their careers forward — together.
        </p>
        <div className="mt-10 space-y-4">
          {[
            { icon: Sparkles, title: 'A feed that respects your attention', body: 'Ranked by relevance, connection, and the topics you actually follow.' },
            { icon: Users, title: 'Real conversations', body: 'Groups, events, and messaging built for people who make things.' },
            { icon: Briefcase, title: 'Opportunity, made legible', body: 'Jobs, companies, and career tools with honest, transparent signals.' },
          ].map((f) => (
            <div key={f.title} className="flex gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-200">
                <f.icon size={18} />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{f.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-white/55">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="relative flex items-center gap-3 text-xs text-white/45">
        <span>LINKUP demo environment</span>
        <span>·</span>
        <span>No real payments are processed</span>
      </div>
    </div>

    <div className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10">
      <div className="mx-auto w-full max-w-[400px]">
        <div className="mb-8 lg:hidden">
          <Logo size={38} />
        </div>
        <h2 className="text-[26px] font-extrabold tracking-tight text-ink-900">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>}
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 text-sm text-ink-500">{footer}</div>}
      </div>
    </div>
  </div>
);

const demoAccounts = [
  { label: 'Member', email: 'alex.morgan@linkup.dev' },
  { label: 'Recruiter', email: 'jordan.reed@linkup.dev' },
  { label: 'Company admin', email: 'elena.petrova@linkup.dev' },
  { label: 'Platform admin', email: 'admin@linkup.dev' },
];

export const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login({ email, password, remember });
      toastSuccess(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(user.onboardingComplete ? location.state?.from || '/' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to pick up where you left off."
      footer={
        <p>
          New to LINKUP?{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</div>}
        <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">Password</span>
            <Link to="/forgot-password" className="text-xs font-semibold text-brand-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              autoComplete="current-password"
              required
              className="field pr-10"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700" aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Checkbox label="Remember me for 30 days" checked={remember} onChange={setRemember} />
        </div>
        <Button type="submit" size="lg" loading={busy} className="w-full">
          Sign in
        </Button>
      </form>

      <div className="mt-6 rounded-xl border border-dashed border-line bg-white p-3.5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">Demo accounts · password Password123!</p>
        <div className="grid grid-cols-2 gap-1.5">
          {demoAccounts.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => {
                setEmail(a.email);
                setPassword('Password123!');
                setError('');
              }}
              className="rounded-lg border border-line px-2.5 py-1.5 text-left text-[11px] font-semibold text-ink-600 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
            >
              {a.label}
              <span className="block truncate text-[10px] font-normal text-ink-400">{a.email}</span>
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
};

const strengthOf = (pw) => {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.min(4, score);
};

const strengthLabels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Excellent'];
const strengthColors = ['bg-rose-400', 'bg-rose-400', 'bg-amber-400', 'bg-emerald-500', 'bg-emerald-600'];

export const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', profileType: 'professional', country: '', acceptTerms: false });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const strength = strengthOf(form.password);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await register(form);
      toastSuccess('Account created');
      const devUrl = res.meta?.devVerificationUrl;
      if (devUrl) {
        navigate(`/onboarding?verify=${encodeURIComponent(devUrl)}`, { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Build your professional home"
      subtitle="A profile, a feed, and a network that works for you."
      footer={
        <p>
          Already a member?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-3.5">
        {error && <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</div>}
        <Input label="Full name" value={form.name} onChange={set('name')} placeholder="Ada Lovelace" autoComplete="name" required />
        <Input label="Email address" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" required />
        <div className="grid grid-cols-2 gap-3">
          <Select label="I am a…" value={form.profileType} onChange={set('profileType')}>
            <option value="student">Student</option>
            <option value="professional">Professional</option>
            <option value="freelancer">Freelancer</option>
            <option value="entrepreneur">Entrepreneur</option>
            <option value="recruiter">Recruiter</option>
          </Select>
          <Input label="Country" value={form.country} onChange={set('country')} placeholder="Optional" autoComplete="country-name" />
        </div>
        <div>
          <span className="label">Password</span>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              placeholder="At least 8 characters, a letter and a number"
              autoComplete="new-password"
              required
              className="field pr-10"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700" aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {form.password && (
            <div className="mt-2">
              <div className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < strength ? strengthColors[strength] : 'bg-ink-100')} />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-ink-400">Password strength: {strengthLabels[strength]}</p>
            </div>
          )}
        </div>
        <Input label="Confirm password" type={showPw ? 'text' : 'password'} value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="Repeat your password" autoComplete="new-password" required />
        <Checkbox
          checked={form.acceptTerms}
          onChange={set('acceptTerms')}
          label={<span>I agree to the LINKUP <span className="font-semibold text-brand-700">Terms</span> and <span className="font-semibold text-brand-700">Privacy Policy</span>.</span>}
        />
        <Button type="submit" size="lg" loading={busy} className="w-full" disabled={!form.acceptTerms}>
          Create account
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-ink-400">
          This is a demo environment. No email is sent unless SMTP is configured; verification links appear in-app.
        </p>
      </form>
    </AuthShell>
  );
};

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSent(true);
      setDevUrl(res.meta?.devResetUrl || '');
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell
      title="Reset your password"
      subtitle="We will send a reset link if an account exists for that email."
      footer={<Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"><ArrowLeft size={14} /> Back to sign in</Link>}
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={16} /> Check your inbox</p>
            <p className="mt-1 text-emerald-700">If an account exists for {email}, a reset link has been generated.</p>
          </div>
          {devUrl && (
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3.5 text-xs text-amber-800">
              <p className="font-semibold">Development mode: email delivery is not configured.</p>
              <Link to={devUrl.replace(window.location.origin, '')} className="mt-1 inline-block font-semibold underline">
                Open your reset link
              </Link>
            </div>
          )}
          <Button variant="secondary" className="w-full" onClick={() => setSent(false)}>Try another email</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          <Button type="submit" size="lg" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
};

const ResetPasswordInner = ({ token }) => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token, password, confirmPassword });
      setDone(true);
      toastSuccess('Password updated. Please sign in.');
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Choose a new password" subtitle="Make it memorable, and hard to guess." footer={<Link to="/login" className="font-semibold text-brand-700 hover:underline">Back to sign in</Link>}>
      {done ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={16} /> Password updated</p>
            <p className="mt-1">You can now sign in with your new password.</p>
          </div>
          <Button className="w-full" onClick={() => navigate('/login')}>Go to sign in</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {!token && <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">This reset link is missing its token. Request a new link.</div>}
          <Input label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Input label="Confirm new password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          <Button type="submit" size="lg" loading={busy} className="w-full" disabled={!token}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
};

export const ResetPassword = () => {
  const { token: pathToken } = useParams();
  const [params] = useSearchParams();
  return <ResetPasswordInner token={pathToken || params.get('token') || ''} />;
};

export const VerifyEmail = () => {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, setState] = useState({ status: token ? 'working' : 'idle', message: '' });
  useEffect(() => {
    if (!token) return;
    let alive = true;
    api
      .get('/auth/verify-email', { token })
      .then((res) => alive && setState({ status: 'ok', message: res.message || 'Email verified' }))
      .catch((err) => alive && setState({ status: 'error', message: err.message }));
    return () => {
      alive = false;
    };
  }, [token]);

  return (
    <AuthShell
      title="Email verification"
      subtitle="Verify your address to unlock account recovery and trusted signals."
      footer={<Link to={user ? '/' : '/login'} className="font-semibold text-brand-700 hover:underline">Continue to LINKUP</Link>}
    >
      {state.status === 'working' && (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm text-ink-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          Verifying your email…
        </div>
      )}
      {state.status === 'ok' && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={17} /> {state.message}</p>
          <p className="mt-1 text-emerald-700">Your email address is now verified.</p>
          <Button className="mt-4" onClick={() => navigate(user ? '/' : '/login')}>Continue</Button>
        </div>
      )}
      {state.status === 'error' && (
        <div className="rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="flex items-center gap-2 font-semibold"><XCircle size={17} /> Verification failed</p>
          <p className="mt-1">{state.message}</p>
          {user && (
            <Button
              className="mt-4"
              variant="secondary"
              onClick={async () => {
                try {
                  const res = await api.post('/auth/resend-verification');
                  const url = res.meta?.devVerificationUrl;
                  if (url) window.location.href = url;
                  else toastSuccess('Verification email sent');
                } catch (err) {
                  toastError(err.message);
                }
              }}
            >
              Resend verification email
            </Button>
          )}
        </div>
      )}
      {state.status === 'idle' && (
        <div className="space-y-4 text-sm text-ink-600">
          <p>Open the verification link from your inbox to confirm your email address.</p>
          {!user && (
            <p className="rounded-xl border border-line bg-white p-4 text-xs text-ink-500">
              In this demo, verification links are shown in-app because SMTP is not configured.
            </p>
          )}
          {user && !user.emailVerified && (
            <Button
              onClick={async () => {
                try {
                  const res = await api.post('/auth/resend-verification');
                  const url = res.meta?.devVerificationUrl;
                  if (url) window.location.href = url;
                  else toastSuccess('Verification email sent');
                } catch (err) {
                  toastError(err.message);
                }
              }}
            >
              Resend verification email
            </Button>
          )}
        </div>
      )}
    </AuthShell>
  );
};
