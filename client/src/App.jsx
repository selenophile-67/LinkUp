import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from './store/auth';
import { ToastHost } from './components/ui';
import { GuestOnly, Protected, Shell } from './components/layout';
import { Login, Register, ForgotPassword, ResetPassword, VerifyEmail } from './pages/Auth';
import Onboarding from './pages/Onboarding';
import { Feed, PostDetail } from './pages/Feed';
import Profile from './pages/Profile';
import Network from './pages/Network';
import Messaging from './pages/Messaging';
import Notifications from './pages/Notifications';
import { Jobs, JobDetail, MyApplications } from './pages/Jobs';
import Recruiter from './pages/Recruiter';
import { Companies, CompanyDetail } from './pages/Companies';
import { Groups, GroupDetail } from './pages/Groups';
import { Events, EventDetail } from './pages/Events';
import { Articles, ArticleDetail, ArticleEditor } from './pages/Articles';
import SearchPage from './pages/SearchPage';
import Saved from './pages/Saved';
import Analytics from './pages/Analytics';
import Premium from './pages/Premium';
import AIAssistant from './pages/AIAssistant';
import ResumeBuilder from './pages/ResumeBuilder';
import Admin from './pages/Admin';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

export default function App() {
  const bootstrap = useAuth((s) => s.bootstrap);
  const loading = useAuth((s) => s.loading);
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-2xl font-extrabold text-white shadow-soft">L</div>
        <div className="h-1 w-40 overflow-hidden rounded-full bg-brand-100">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-brand-500" />
        </div>
        <p className="text-xs font-medium tracking-wide text-ink-400">Connecting people, ideas, and opportunity.</p>
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
        <Route path="/reset-password/:token" element={<GuestOnly><ResetPassword /></GuestOnly>} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/onboarding" element={<Protected><Onboarding /></Protected>} />

        <Route element={<Protected><Shell /></Protected>}>
          <Route index element={<Feed />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/profile/:username" element={<Profile />} />
          <Route path="/network" element={<Network />} />
          <Route path="/messaging" element={<Messaging />} />
          <Route path="/messaging/:id" element={<Messaging />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/applications" element={<MyApplications />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/recruiter" element={<Recruiter />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/companies/:slug" element={<CompanyDetail />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/groups/:slug" element={<GroupDetail />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:slug" element={<EventDetail />} />
          <Route path="/articles" element={<Articles />} />
          <Route path="/articles/new" element={<ArticleEditor />} />
          <Route path="/articles/:slug/edit" element={<ArticleEditor />} />
          <Route path="/articles/:slug" element={<ArticleDetail />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/premium" element={<Premium />} />
          <Route path="/ai" element={<AIAssistant />} />
          <Route path="/resume" element={<ResumeBuilder />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <ToastHost />
    </>
  );
}
