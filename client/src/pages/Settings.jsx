import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Bell,
  Globe2,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  Settings as SettingsIcon,
  ShieldCheck,
  UserRound,
  UserX,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { toastError, toastSuccess } from '../store/ui';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  LoadingBlock,
  PageTabs,
  Select,
  Switch,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

const TABS = [
  { value: 'account', label: 'Account', icon: UserRound },
  { value: 'privacy', label: 'Privacy', icon: Lock },
  { value: 'notifications', label: 'Notifications', icon: Bell },
  { value: 'security', label: 'Security', icon: ShieldCheck },
];

const passwordChecks = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p), label: 'Contains a letter' },
  { test: (p) => /[0-9]/.test(p), label: 'Contains a number' },
];

export default function Settings() {
  const user = useAuth((s) => s.user);
  const patchUser = useAuth((s) => s.patchUser);
  const logout = useAuth((s) => s.logout);
  const qc = useQueryClient();
  const [tab, setTab] = useState('account');

  const [account, setAccount] = useState({ name: '', headline: '', location: '', website: '', username: '' });
  const [privacy, setPrivacy] = useState({});
  const [notif, setNotif] = useState({ emailNotifications: true, pushNotifications: true, notificationTypes: {} });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  useEffect(() => {
    if (!user) return;
    setAccount({
      name: user.name || '',
      headline: user.headline || '',
      location: user.location || '',
      website: user.website || '',
      username: user.username || '',
    });
    setPrivacy({
      profileVisibility: user.settings?.profileVisibility || 'public',
      showConnections: user.settings?.showConnections ?? true,
      showActivity: user.settings?.showActivity ?? true,
      whoCanMessage: user.settings?.whoCanMessage || 'anyone',
      whoCanSeeEmail: user.settings?.whoCanSeeEmail || 'connections',
      whoCanConnect: user.settings?.whoCanConnect || 'anyone',
    });
    setNotif({
      emailNotifications: user.settings?.emailNotifications ?? true,
      pushNotifications: user.settings?.pushNotifications ?? true,
      notificationTypes: { ...(user.settings?.notificationTypes || {}) },
    });
  }, [user]);

  const blocked = useQuery({
    queryKey: ['blocked-users'],
    queryFn: () => api.get('/users/me/blocked'),
  });

  const saveAccount = useMutation({
    mutationFn: () => api.put('/users/me/profile', account),
    onSuccess: (res) => {
      patchUser(res.data);
      toastSuccess('Account details saved');
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (e) => toastError(e.message),
  });

  const savePrivacy = useMutation({
    mutationFn: () => api.put('/users/me/settings', privacy),
    onSuccess: (res) => {
      patchUser({ settings: res.data });
      toastSuccess('Privacy settings saved');
    },
    onError: (e) => toastError(e.message),
  });

  const saveNotifications = useMutation({
    mutationFn: () => api.put('/users/me/settings', notif),
    onSuccess: (res) => {
      patchUser({ settings: res.data });
      toastSuccess('Notification preferences saved');
    },
    onError: (e) => toastError(e.message),
  });

  const resend = useMutation({
    mutationFn: () => api.post('/auth/resend-verification'),
    onSuccess: (res) => {
      toastSuccess('Verification email queued');
      if (res.meta?.devVerificationUrl) {
        window.prompt('Mail is not configured in this environment. Use this verification link:', res.meta.devVerificationUrl);
      }
    },
    onError: (e) => toastError(e.message),
  });

  const unblock = useMutation({
    mutationFn: (id) => api.del(`/users/${id}/block`),
    onSuccess: () => {
      toastSuccess('Account unblocked');
      qc.invalidateQueries({ queryKey: ['blocked-users'] });
    },
    onError: (e) => toastError(e.message),
  });

  const changePassword = useMutation({
    mutationFn: () => api.put('/auth/password', passwords),
    onSuccess: async () => {
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toastSuccess('Password updated — sign in again with your new password');
      await logout();
    },
    onError: (e) => toastError(e.message),
  });

  const passwordValid = useMemo(
    () =>
      passwordChecks.every((c) => c.test(passwords.newPassword)) &&
      passwords.newPassword === passwords.confirmPassword &&
      passwords.currentPassword.length > 0 &&
      passwords.newPassword !== passwords.currentPassword,
    [passwords]
  );

  const customUrl = useMemo(() => (account.username || '').toLowerCase().replace(/[^a-z0-9-]/g, ''), [account.username]);

  return (
    <PageContainer size="lg">
      <PageHeader title="Settings" description="Control your account, what others can see and how LINKUP contacts you." />

      <div className="mb-4 overflow-x-auto rounded-xl bg-canvas p-1">
        <PageTabs tabs={TABS} value={tab} onChange={setTab} className="border-none" />
      </div>

      {tab === 'account' && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar user={user} size={52} />
                <div>
                  <p className="font-semibold text-ink-900">{user?.name}</p>
                  <p className="text-sm text-ink-500">{user?.email}</p>
                </div>
              </div>
              {user?.emailVerified ? (
                <Badge tone="success"><BadgeCheck size={13} /> Email verified</Badge>
              ) : (
                <div className="flex items-center gap-2">
                  <Badge tone="warning">Email not verified</Badge>
                  <Button size="xs" variant="secondary" icon={MailCheck} onClick={() => resend.mutate()} loading={resend.isPending}>
                    Resend email
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink-900">Basic information</h2>
            <p className="mt-0.5 text-sm text-ink-500">This appears on your profile and in search results.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input label="Full name" value={account.name} maxLength={80} onChange={(e) => setAccount((a) => ({ ...a, name: e.target.value }))} />
              <Input label="Location" value={account.location} maxLength={120} onChange={(e) => setAccount((a) => ({ ...a, location: e.target.value }))} placeholder="City, Country" />
              <div className="sm:col-span-2">
                <Input label="Headline" value={account.headline} maxLength={220} onChange={(e) => setAccount((a) => ({ ...a, headline: e.target.value }))} />
              </div>
              <Input label="Website" value={account.website} onChange={(e) => setAccount((a) => ({ ...a, website: e.target.value }))} placeholder="https://" />
              <Input
                label="Custom profile URL"
                value={account.username}
                onChange={(e) => setAccount((a) => ({ ...a, username: e.target.value }))}
                hint={`linkup.dev/in/${customUrl || 'yourname'}`}
              />
              <div className="sm:col-span-2">
                <Input label="Email address" value={user?.email || ''} disabled hint="Contact support to change the email on your account." />
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={() => saveAccount.mutate()} loading={saveAccount.isPending} disabled={!account.name.trim()}>
                Save changes
              </Button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink-900">Profile visibility</h2>
            <p className="mt-0.5 text-sm text-ink-500">Choose what people see when they open your profile.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Select label="Who can view your profile" value={privacy.profileVisibility} onChange={(e) => setPrivacy((p) => ({ ...p, profileVisibility: e.target.value }))}>
                <option value="public">Anyone on LINKUP</option>
                <option value="connections">Connections only</option>
                <option value="private">Only me</option>
              </Select>
              <Select label="Who can send you connection requests" value={privacy.whoCanConnect} onChange={(e) => setPrivacy((p) => ({ ...p, whoCanConnect: e.target.value }))}>
                <option value="anyone">Anyone</option>
                <option value="connections_of_connections">Friends of connections</option>
              </Select>
              <Select label="Who can message you" value={privacy.whoCanMessage} onChange={(e) => setPrivacy((p) => ({ ...p, whoCanMessage: e.target.value }))}>
                <option value="anyone">Anyone</option>
                <option value="connections">Connections only</option>
              </Select>
              <Select label="Who can see your email" value={privacy.whoCanSeeEmail} onChange={(e) => setPrivacy((p) => ({ ...p, whoCanSeeEmail: e.target.value }))}>
                <option value="connections">Connections only</option>
                <option value="nobody">Nobody</option>
              </Select>
            </div>
            <div className="mt-4 space-y-3 rounded-xl bg-canvas p-4">
              <Switch label="Show my connections on my profile" checked={privacy.showConnections ?? true} onChange={(v) => setPrivacy((p) => ({ ...p, showConnections: v }))} />
              <Switch label="Show my activity (posts, comments, reactions)" checked={privacy.showActivity ?? true} onChange={(v) => setPrivacy((p) => ({ ...p, showActivity: v }))} />
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={() => savePrivacy.mutate()} loading={savePrivacy.isPending}>Save privacy settings</Button>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink-900">Blocked accounts</h2>
            <p className="mt-0.5 text-sm text-ink-500">Blocked people cannot view your profile, message you or send invitations.</p>
            {blocked.isLoading ? (
              <div className="mt-3"><LoadingBlock /></div>
            ) : blocked.data?.data?.length ? (
              <ul className="mt-3 divide-y divide-line">
                {blocked.data.data.map((u) => (
                  <li key={u._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <Link to={`/profile/${u.username}`} className="flex min-w-0 items-center gap-3 hover:underline">
                      <Avatar user={u} size={38} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink-900">{u.name}</span>
                        <span className="block truncate text-xs text-ink-500">{u.headline || u.username}</span>
                      </span>
                    </Link>
                    <Button size="xs" variant="secondary" icon={UserX} onClick={() => unblock.mutate(u._id)} loading={unblock.isPending}>
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-canvas px-3 py-3 text-sm text-ink-500">
                <Globe2 size={15} /> You have not blocked anyone.
              </p>
            )}
          </Card>
        </div>
      )}

      {tab === 'notifications' && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-ink-900">Notification preferences</h2>
          <p className="mt-0.5 text-sm text-ink-500">These control email/push delivery. In-app notifications still appear in your notification centre unless you turn off a category.</p>

          <div className="mt-4 space-y-3 rounded-xl bg-canvas p-4">
            <Switch label="Email notifications" checked={notif.emailNotifications} onChange={(v) => setNotif((n) => ({ ...n, emailNotifications: v }))} />
            <Switch label="Push notifications" checked={notif.pushNotifications} onChange={(v) => setNotif((n) => ({ ...n, pushNotifications: v }))} />
          </div>

          <h3 className="mt-6 text-sm font-semibold text-ink-900">Categories</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {[
              ['connections', 'Connection requests & accepts'],
              ['reactions', 'Reactions on your posts'],
              ['comments', 'Comments and replies'],
              ['messages', 'New messages'],
              ['jobs', 'Job and application updates'],
              ['events', 'Event reminders'],
            ].map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                <span className="text-sm text-ink-700">{label}</span>
                <Switch
                  checked={notif.notificationTypes?.[key] ?? true}
                  onChange={(v) => setNotif((n) => ({ ...n, notificationTypes: { ...n.notificationTypes, [key]: v } }))}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end">
            <Button onClick={() => saveNotifications.mutate()} loading={saveNotifications.isPending}>Save preferences</Button>
          </div>
        </Card>
      )}

      {tab === 'security' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink-900"><KeyRound size={17} /> Change password</h2>
            <p className="mt-0.5 text-sm text-ink-500">You will be signed out after changing your password.</p>
            {user?.provider === 'google' ? (
              <p className="mt-4 rounded-lg bg-canvas px-3 py-3 text-sm text-ink-600">This account signs in with Google. Password changes are managed by Google.</p>
            ) : (
              <>
                <div className="mt-4 grid gap-4 sm:max-w-md">
                  <Input label="Current password" type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} />
                  <Input label="New password" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} />
                  <Input label="Confirm new password" type="password" autoComplete="new-password" error={passwords.confirmPassword && passwords.confirmPassword !== passwords.newPassword ? 'Passwords do not match' : ''} value={passwords.confirmPassword} onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))} />
                </div>
                <ul className="mt-3 grid gap-1.5">
                  {passwordChecks.map((c) => (
                    <li key={c.label} className={c.test(passwords.newPassword) ? 'text-xs text-emerald-600' : 'text-xs text-ink-400'}>
                      {c.test(passwords.newPassword) ? '✓' : '•'} {c.label}
                    </li>
                  ))}
                </ul>
                <div className="mt-4">
                  <Button onClick={() => changePassword.mutate()} loading={changePassword.isPending} disabled={!passwordValid}>Update password</Button>
                </div>
              </>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink-900"><SettingsIcon size={17} /> Session</h2>
            <p className="mt-0.5 text-sm text-ink-500">Signing out clears your session cookie on this device.</p>
            <div className="mt-4">
              <Button variant="secondary" icon={LogOut} onClick={() => logout()}>Sign out</Button>
            </div>
          </Card>
        </div>
      )}
    </PageContainer>
  );
}
