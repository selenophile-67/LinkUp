import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  ChevronDown,
  Home,
  MessageSquare,
  Search,
  UserPlus,
  Users,
  Sparkles,
  Bookmark,
  CalendarDays,
  Newspaper,
  BarChart3,
  Settings as SettingsIcon,
  ShieldCheck,
  LogOut,
  User as UserIcon,
  Crown,
  Eye,
  TrendingUp,
  Building2,
  Bot,
  FileText,
  Menu,
  X,
  MapPin,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../store/auth';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { Avatar, Badge, Button, Dropdown, IconButton, Logo, MenuItem } from './ui';
import { cn, compactNumber, profilePath, timeAgo, roleLabel } from '../lib/utils';

const navItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/network', label: 'My Network', icon: Users },
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/messaging', label: 'Messaging', icon: MessageSquare },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];

export const useUnread = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: async () => (await api.get('/notifications/unread-count')).data.count,
    enabled: Boolean(user),
    refetchInterval: 60000,
  });
};

export const useNotificationsSocket = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!user) return undefined;
    const socket = getSocket();
    const onNotification = (n) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications', 'unread'] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.setQueryData(['notifications', 'latest'], n);
    };
    const onMessage = () => {
      qc.invalidateQueries({ queryKey: ['conversations'] });
    };
    socket.on('notification:new', onNotification);
    socket.on('message:new', onMessage);
    return () => {
      socket.off('notification:new', onNotification);
      socket.off('message:new', onMessage);
    };
  }, [user, qc]);
};

const HeaderSearch = () => {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!location.pathname.startsWith('/search')) setQ('');
  }, [location.pathname]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim().length >= 2) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
      className="relative hidden w-full max-w-[280px] md:block"
      role="search"
    >
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search people, jobs, posts…"
        aria-label="Search LINKUP"
        className="h-9 w-full rounded-xl border border-transparent bg-ink-100/80 pl-9 pr-3 text-sm text-ink-800 placeholder:text-ink-400 transition focus:border-brand-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-50"
      />
    </form>
  );
};

const HeaderNav = () => {
  const { user } = useAuth();
  const { data: unread = 0 } = useUnread();
  const location = useLocation();
  const [meOpen, setMeOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const meRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (meRef.current && !meRef.current.contains(e.target)) setMeOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    setSideOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sideOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sideOpen]);

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md no-print">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-3 sm:px-5">
        <button
          type="button"
          onClick={() => setSideOpen(true)}
          className="-ml-1 rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 md:hidden"
          aria-label="Open profile menu"
        >
          <Menu size={20} />
        </button>
        <Link to="/" className="mr-1 shrink-0">
          <Logo />
        </Link>
        <HeaderSearch />
        <nav className="ml-auto hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex h-11 min-w-[58px] flex-col items-center justify-center rounded-lg px-2 text-[11px] font-medium transition',
                  isActive ? 'text-brand-700' : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <item.icon size={21} strokeWidth={isActive ? 2.4 : 1.8} />
                    {item.to === '/notifications' && unread > 0 && (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 hidden xl:block">{item.label.replace('My ', '')}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 lg:ml-2">
          <Link to="/premium" className="hidden md:block">
            <Button variant="soft" size="sm" className="gap-1.5">
              <Crown size={15} />
              Premium
            </Button>
          </Link>
          <div className="relative" ref={meRef}>
            <button
              type="button"
              onClick={() => setMeOpen((v) => !v)}
              className="flex items-center gap-1 rounded-full py-1 pl-1 pr-2 transition hover:bg-ink-100"
              aria-label="Account menu"
              aria-expanded={meOpen}
            >
              <Avatar user={user} size={32} />
              <ChevronDown size={14} className={cn('text-ink-400 transition', meOpen && 'rotate-180')} />
            </button>
            <AnimatePresence>
              {meOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-lift"
                >
                  <div className="mb-1 flex items-start gap-3 rounded-lg p-3">
                    <Avatar user={user} size={44} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink-900">{user?.name}</p>
                      <p className="line-clamp-2 text-xs text-ink-500">{user?.headline}</p>
                      <Badge tone="outline" className="mt-1.5">
                        {roleLabel[user?.role] || 'Member'}
                      </Badge>
                    </div>
                  </div>
                  <Link to={profilePath(user)} className="block" onClick={() => setMeOpen(false)}>
                    <MenuItem icon={UserIcon}>View profile</MenuItem>
                  </Link>
                  <Link to="/analytics" onClick={() => setMeOpen(false)}>
                    <MenuItem icon={BarChart3}>Analytics</MenuItem>
                  </Link>
                  <Link to="/settings" onClick={() => setMeOpen(false)}>
                    <MenuItem icon={SettingsIcon}>Settings & privacy</MenuItem>
                  </Link>
                  {(user?.role === 'recruiter' || user?.role === 'company_admin') && (
                    <Link to="/recruiter" onClick={() => setMeOpen(false)}>
                      <MenuItem icon={Briefcase}>Recruiter hub</MenuItem>
                    </Link>
                  )}
                  {user?.role === 'admin' && (
                    <Link to="/admin" onClick={() => setMeOpen(false)}>
                      <MenuItem icon={ShieldCheck}>Admin console</MenuItem>
                    </Link>
                  )}
                  <Link to="/premium" onClick={() => setMeOpen(false)}>
                    <MenuItem icon={Crown}>Premium sandbox</MenuItem>
                  </Link>
                  <div className="my-1 h-px bg-line" />
                  <SignOutItem onDone={() => setMeOpen(false)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
    <AnimatePresence>
      {sideOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 md:hidden"
        >
          <button type="button" className="absolute inset-0 bg-ink-900/40" aria-label="Close profile menu" onClick={() => setSideOpen(false)} />
          <motion.aside
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: 'tween', duration: 0.2 }}
            className="absolute left-0 top-0 flex h-full w-[300px] max-w-[85vw] flex-col overflow-y-auto bg-canvas px-3 py-3 shadow-lift"
            aria-label="Profile and navigation"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <Logo />
              <IconButton label="Close profile menu" onClick={() => setSideOpen(false)}>
                <X size={18} />
              </IconButton>
            </div>
            <SidebarContent />
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};

const SignOutItem = ({ onDone }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  return (
    <MenuItem
      icon={LogOut}
      danger
      onClick={async () => {
        onDone?.();
        await logout();
        navigate('/login');
      }}
    >
      Sign out
    </MenuItem>
  );
};

const MobileNav = () => {
  const { user } = useAuth();
  const { data: unread = 0 } = useUnread();
  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/network', label: 'Network', icon: UserPlus },
    { to: '/jobs', label: 'Jobs', icon: Briefcase },
    { to: '/messaging', label: 'Messages', icon: MessageSquare },
    { to: '/notifications', label: 'Alerts', icon: Bell, badge: unread },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden no-print" aria-label="Mobile">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn('relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold', isActive ? 'text-brand-700' : 'text-ink-500')
            }
          >
            <span className="relative">
              <item.icon size={22} />
              {item.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </span>
            {item.label}
          </NavLink>
        ))}
      </div>
      {user?.role === 'admin' && <span className="sr-only">Admin mode available</span>}
    </nav>
  );
};

const leftLinks = [
  { to: '/saved', label: 'Saved items', icon: Bookmark },
  { to: '/groups', label: 'Groups', icon: Users },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/articles', label: 'Articles', icon: Newspaper },
  { to: '/companies', label: 'Companies', icon: Building2 },
];

const toolLinks = [
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/ai', label: 'AI assistant', icon: Bot },
  { to: '/resume', label: 'Resume builder', icon: FileText },
];

const SidebarLink = ({ to, icon: Icon, label, badge, end }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      cn(
        'flex items-center gap-3 border-l-2 px-4 py-2.5 text-sm font-medium transition',
        isActive ? 'border-brand-600 bg-brand-50/60 text-brand-800' : 'border-transparent text-ink-600 hover:bg-ink-50'
      )
    }
  >
    <Icon size={17} className="shrink-0 opacity-80" />
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {badge > 0 && (
      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold leading-none text-white">
        {badge > 99 ? '99+' : badge}
      </span>
    )}
  </NavLink>
);

const SidebarContent = () => {
  const { user } = useAuth();
  const { data: overview } = useQuery({
    queryKey: ['network', 'overview'],
    queryFn: async () => (await api.get('/connections/overview')).data,
    enabled: Boolean(user),
  });
  const { data: unreadNotifications = 0 } = useUnread();
  const { data: conversations } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api.get('/conversations')).data,
    enabled: Boolean(user),
    staleTime: 60000,
  });
  if (!user) return null;
  const unreadMessages = (conversations || []).reduce((sum, c) => sum + (c.unread || 0), 0);
  const pendingInvites = overview?.counts?.receivedInvitations || 0;
  const stats = [
    { label: 'Profile views', value: user.stats?.profileViews || 0 },
    { label: 'Post impressions', value: user.stats?.postImpressions || 0 },
    { label: 'Connections', value: overview?.counts?.connections ?? user.stats?.connectionCount ?? 0 },
  ];
  const location = [user.location, user.country && !String(user.location || '').toLowerCase().includes(String(user.country).toLowerCase()) ? user.country : null]
    .filter(Boolean)
    .join(', ');
  const completion = Math.min(100, Math.max(0, Number(user.profileCompletion) || 0));
  return (
    <div className="space-y-3">
      <div className="card overflow-hidden">
          <Link to={profilePath(user)} className="group block">
            <div className="h-16 bg-gradient-to-r from-brand-700 via-brand-500 to-cyan-400">
              {user.cover && <img src={user.cover} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="-mt-7 px-4 pb-3 text-center">
              <Avatar user={user} size={56} ring className="mx-auto" />
              <p className="mt-2 truncate text-sm font-bold text-ink-900 hover:underline">{user.name}</p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-ink-500">{user.headline}</p>
              {location && (
                <p className="mt-1 flex items-center justify-center gap-1 truncate text-[11px] text-ink-400">
                  <MapPin size={11} className="shrink-0" />
                  <span className="truncate">{location}</span>
                </p>
              )}
              {completion > 0 && completion < 100 && (
                <div className="mt-3 text-left">
                  <div className="flex items-center justify-between text-[11px] text-ink-500">
                    <span>Profile completeness</span>
                    <span className="font-semibold text-brand-700">{completion}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${completion}%` }} />
                  </div>
                </div>
              )}
              <span className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-brand-200 py-1.5 text-xs font-semibold text-brand-700 transition group-hover:bg-brand-50">
                View profile
              </span>
            </div>
          </Link>
          <div className="border-t border-line py-2">
            {stats.map((s) => (
              <Link key={s.label} to="/analytics" className="flex items-center justify-between px-4 py-1.5 text-xs transition hover:bg-ink-50">
                <span className="text-ink-500">{s.label}</span>
                <span className="font-bold text-brand-700">{compactNumber(s.value)}</span>
              </Link>
            ))}
          </div>
          <div className="border-t border-line px-4 py-3">
            <Link to="/premium" className="group flex items-center gap-2 text-xs text-ink-600">
              <Crown size={14} className="text-amber-500" />
              <span>
                Try <span className="font-semibold text-ink-900">Premium</span> free in sandbox
              </span>
            </Link>
          </div>
        </div>
        <nav className="card overflow-hidden py-2" aria-label="Primary navigation">
          <SidebarLink to="/" label="Home" icon={Home} end />
          <SidebarLink to="/network" label="My Network" icon={Users} badge={pendingInvites} />
          <SidebarLink to="/jobs" label="Jobs" icon={Briefcase} />
          <SidebarLink to="/messaging" label="Messaging" icon={MessageSquare} badge={unreadMessages} />
          <SidebarLink to="/notifications" label="Notifications" icon={Bell} badge={unreadNotifications} />
        </nav>
        <nav className="card overflow-hidden py-2" aria-label="My items">
          <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">My items</p>
          {leftLinks.map((l) => (
            <SidebarLink key={l.to} to={l.to} label={l.label} icon={l.icon} />
          ))}
        </nav>
        <nav className="card overflow-hidden py-2" aria-label="Tools">
          <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">Tools</p>
          {toolLinks.map((l) => (
            <SidebarLink key={l.to} to={l.to} label={l.label} icon={l.icon} />
          ))}
          {user.role === 'admin' && <SidebarLink to="/admin" label="Admin console" icon={ShieldCheck} />}
        </nav>
        <div className="px-3 text-[11px] leading-5 text-ink-400">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <Link to="/settings" className="hover:underline">About</Link>
            <Link to="/settings" className="hover:underline">Accessibility</Link>
            <Link to="/settings" className="hover:underline">Privacy</Link>
            <span>© {new Date().getFullYear()} LINKUP</span>
          </div>
          <p className="mt-2">Connect. Collaborate. Grow.</p>
        </div>
      </div>
  );
};

export const LeftRail = () => (
  <aside className="hidden md:block no-print">
    <div className="sticky top-[72px]">
      <SidebarContent />
    </div>
  </aside>
);

const TrendRow = ({ tag, posts }) => (
  <Link to={`/search?q=${encodeURIComponent('#' + tag)}`} className="flex items-start justify-between gap-3 rounded-lg px-3 py-2 transition hover:bg-ink-50">
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-ink-800">#{tag}</p>
      <p className="text-[11px] text-ink-400">{posts} post{posts === 1 ? '' : 's'} this week</p>
    </div>
    <TrendingUp size={15} className="mt-1 shrink-0 text-ink-300" />
  </Link>
);

export const RightRail = () => {
  const { data: trending } = useQuery({
    queryKey: ['trending'],
    queryFn: async () => (await api.get('/search/trending')).data,
    staleTime: 120000,
  });
  const { data: suggestions } = useQuery({
    queryKey: ['suggestions', 'rail'],
    queryFn: async () => (await api.get('/users/suggestions', { limit: 4 })).data,
    staleTime: 120000,
  });
  const { data: events } = useQuery({
    queryKey: ['events', 'sidebar'],
    queryFn: async () => (await api.get('/events/sidebar/upcoming')).data,
    staleTime: 120000,
  });
  return (
    <aside className="hidden xl:block no-print">
      <div className="sticky top-[72px] space-y-3">
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink-900">Trending now</h2>
            <Link to="/search" className="text-xs font-semibold text-brand-600 hover:underline">See all</Link>
          </div>
          <div className="space-y-0.5">
            {(trending?.hashtags || []).slice(0, 5).map((h) => (
              <TrendRow key={h.tag} tag={h.tag} posts={h.posts} />
            ))}
            {!trending?.hashtags?.length && <p className="px-3 py-3 text-xs text-ink-400">No trends yet this week.</p>}
          </div>
        </section>

        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink-900">People you may know</h2>
            <Link to="/network" className="text-xs font-semibold text-brand-600 hover:underline">View all</Link>
          </div>
          <div className="space-y-1">
            {(suggestions || []).map((p) => (
              <div key={p._id} className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-ink-50">
                <Link to={profilePath(p)}>
                  <Avatar user={p} size={38} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={profilePath(p)} className="block truncate text-[13px] font-semibold text-ink-900 hover:underline">
                    {p.name}
                  </Link>
                  <p className="truncate text-[11px] text-ink-500">{p.headline}</p>
                  {p.mutualConnections > 0 && <p className="text-[10px] text-ink-400">{p.mutualConnections} mutual</p>}
                </div>
                <Link to={profilePath(p)} aria-label={`View ${p.name}`}>
                  <Button variant="secondary" size="xs">View</Button>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {events?.length > 0 && (
          <section className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-900">Upcoming events</h2>
              <Link to="/events" className="text-xs font-semibold text-brand-600 hover:underline">See all</Link>
            </div>
            <div className="space-y-2">
              {events.map((e) => (
                <Link key={e._id} to={`/events/${e.slug}`} className="block rounded-lg px-2 py-2 transition hover:bg-ink-50">
                  <p className="text-[13px] font-semibold leading-snug text-ink-800">{e.title}</p>
                  <p className="mt-0.5 text-[11px] text-ink-400">{timeAgo(e.startsAt)} · {e.online ? 'Online' : e.location}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="px-3 text-[11px] leading-5 text-ink-400">
          <p>LINKUP demo environment. Data is seeded for demonstration.</p>
        </div>
      </div>
    </aside>
  );
};

export const PageContainer = ({ children, className }) => (
  <div className={cn('mx-auto w-full min-w-0 pb-24 pt-1 sm:pb-8', className)}>{children}</div>
);

export const PageHeader = ({ title, subtitle, actions, icon: Icon }) => (
  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3">
      {Icon && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Icon size={21} />
        </span>
      )}
      <div>
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const AppShell = ({ children }) => {
  const location = useLocation();
  useNotificationsSocket();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  const immersive = location.pathname.startsWith('/messaging');
  const withRightRail = location.pathname === '/' || location.pathname.startsWith('/post/');
  return (
    <div className="min-h-screen">
      <HeaderNav />
      {immersive ? (
        <main>{children}</main>
      ) : (
        <div
          className={cn(
            'mx-auto grid w-full max-w-[1240px] grid-cols-1 gap-4 px-3 pb-24 pt-4 sm:px-5 md:grid-cols-[220px_minmax(0,1fr)] md:pb-8 lg:grid-cols-[236px_minmax(0,1fr)]',
            withRightRail && 'xl:grid-cols-[236px_minmax(0,1fr)_304px]'
          )}
        >
          <LeftRail />
          <main className="min-w-0">{children}</main>
          {withRightRail && <RightRail />}
        </div>
      )}
      <MobileNav />
    </div>
  );
};

export const Protected = ({ children, roles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.onboardingComplete === false) return <Navigate to="/onboarding" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
};

export const GuestOnly = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (user) {
    const from = location.state?.from;
    return <Navigate to={user.onboardingComplete ? from || '/' : '/onboarding'} replace />;
  }
  return children;
};

export const HomeLayout = ({ children }) => <div className="min-w-0">{children}</div>;

export const Shell = () => (
  <AppShell>
    <Outlet />
  </AppShell>
);
