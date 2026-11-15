import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, SearchX } from 'lucide-react';
import { useAuth } from '../store/auth';
import { Button, Card } from '../components/ui';
import { PageContainer } from '../components/layout';

export default function NotFound() {
  const user = useAuth((s) => s.user);
  return (
    <PageContainer size="md">
      <Card className="mx-auto max-w-lg px-8 py-14 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <SearchX size={26} />
        </span>
        <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-brand-600">404</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-900">This page isn’t here</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">
          The link may be broken, the page may have moved, or you may not have access to it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button as={Link} to={user ? '/' : '/login'} icon={user ? Compass : ArrowLeft}>
            {user ? 'Back to feed' : 'Sign in'}
          </Button>
          {user && (
            <Button as={Link} to="/search?q=product" variant="secondary">
              Search LINKUP
            </Button>
          )}
        </div>
      </Card>
    </PageContainer>
  );
}
