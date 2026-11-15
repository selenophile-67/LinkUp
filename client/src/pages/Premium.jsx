import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CreditCard,
  Crown,
  Info,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { fullDate, cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { toast, toastError, toastSuccess } from '../store/ui';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingBlock,
  Modal,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';

export default function Premium() {
  const { user, patchUser } = useAuth();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => api.get('/subscriptions/me'),
  });

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/subscriptions/plans'),
  });

  const checkout = useMutation({
    mutationFn: (plan) => api.post('/subscriptions/checkout', { plan }),
    onSuccess: (res) => {
      patchUser({ premium: res.data.user?.premium || { plan: res.data.plan } });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      if (res.data.plan === 'premium') {
        toastSuccess('Sandbox Premium activated — no real payment was charged');
      } else {
        toast('Downgraded to Free');
      }
      setConfirmOpen(false);
    },
    onError: (e) => toastError(e.message),
  });

  const cancel = useMutation({
    mutationFn: () => api.post('/subscriptions/cancel'),
    onSuccess: (res) => {
      toastSuccess(res.message || 'Subscription canceled');
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    onError: (e) => toastError(e.message),
  });

  const plans = plansQuery.data?.data?.plans || [];
  const paymentMode = plansQuery.data?.data?.paymentMode || 'sandbox';
  const notice = plansQuery.data?.data?.notice;
  const currentPlan = data?.data?.plan || user?.premium?.plan || 'free';
  const subscription = data?.data?.subscription;

  return (
    <PageContainer size="md">
      <PageHeader title="LINKUP Premium" description="Go deeper on insights and outreach — with transparent sandbox billing." />

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Info size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Sandbox payment environment</p>
          <p className="text-amber-800">
            {notice || 'Checkout runs in sandbox mode. No real charge is made and no card details are collected.'} Premium state is applied to your
            demo account for evaluation purposes only.
          </p>
        </div>
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading plans" />
      ) : isError ? (
        <ErrorState message="Could not load subscription details." onRetry={refetch} />
      ) : (
        <>
          {currentPlan === 'premium' && (
            <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 border-brand-200 bg-brand-50/60 p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white">
                  <Crown size={20} />
                </span>
                <div>
                  <p className="flex items-center gap-2 font-semibold text-ink-900">
                    Premium active <Badge tone="brand">Sandbox</Badge>
                  </p>
                  <p className="text-xs text-ink-500">
                    {subscription?.status === 'canceled'
                      ? `Canceled — stays active until ${subscription.renewsAt ? fullDate(subscription.renewsAt) : 'renewal'}`
                      : subscription?.renewsAt
                      ? `Renews ${fullDate(subscription.renewsAt)} in sandbox mode`
                      : 'Active on this demo account'}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                {subscription?.status !== 'canceled' && (
                  <Button variant="secondary" size="sm" onClick={() => cancel.mutate()} loading={cancel.isPending}>
                    Cancel subscription
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => checkout.mutate('free')}
                  loading={checkout.isPending && checkout.variables === 'free'}
                >
                  Downgrade to Free
                </Button>
              </div>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlan;
              const isPremium = plan.id === 'premium';
              return (
                <Card
                  key={plan.id}
                  className={cn('flex flex-col p-6', isPremium && 'border-brand-300 ring-2 ring-brand-100', isCurrent && 'bg-brand-50/30')}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="flex items-center gap-2 text-lg font-bold text-ink-900">
                        {plan.name}
                        {isPremium && <Crown size={17} className="text-brand-600" />}
                      </p>
                      <p className="mt-1 text-3xl font-bold text-ink-900">
                        {plan.price === 0 ? 'Free' : `$${plan.price.toFixed(2)}`}
                        {plan.price > 0 && <span className="text-sm font-normal text-ink-400"> / {plan.period}</span>}
                      </p>
                    </div>
                    {isCurrent && <Badge tone="brand">Current plan</Badge>}
                  </div>

                  <ul className="mt-5 flex-1 space-y-2.5">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-ink-600">
                        <Check size={15} className={cn('mt-0.5 shrink-0', isPremium ? 'text-brand-600' : 'text-emerald-600')} />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button
                    className="mt-6 w-full"
                    variant={isPremium ? 'primary' : 'secondary'}
                    icon={isPremium ? Sparkles : undefined}
                    disabled={isCurrent && isPremium}
                    onClick={() => (isPremium ? setConfirmOpen(true) : checkout.mutate('free'))}
                    loading={checkout.isPending && checkout.variables === plan.id}
                  >
                    {isPremium ? (isCurrent ? 'Premium active' : 'Activate sandbox Premium') : 'Stay on Free'}
                  </Button>
                </Card>
              );
            })}
          </div>

          <Card className="mt-4 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
              <ShieldCheck size={16} className="text-emerald-600" /> What is real here
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li className="flex gap-2">
        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-400" />
                Your plan state, premium label and subscription history are stored in the database for this demo account.
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-400" />
                {paymentMode === 'sandbox'
                  ? 'No card is collected and no external payment provider is contacted. The activation message says sandbox, not “payment successful”.'
                  : 'A payment gateway is configured for this environment.'}
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-400" />
                Premium is a demo entitlement; it does not unlock external services or create outside receipts.
              </li>
            </ul>
          </Card>
        </>
      )}

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Activate sandbox Premium?">
        <div className="space-y-3 text-sm text-ink-600">
          <div className="flex items-center gap-3 rounded-xl bg-canvas p-3">
            <CreditCard size={20} className="text-ink-400" />
            <p>No payment method is requested. This is a clearly labeled test activation.</p>
          </div>
          <p>
            Premium benefits will be applied to your demo account immediately. This is not a real purchase and no money will be charged.
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button icon={Crown} onClick={() => checkout.mutate('premium')} loading={checkout.isPending}>
            Activate sandbox Premium
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}
