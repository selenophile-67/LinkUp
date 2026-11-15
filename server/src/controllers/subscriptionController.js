import { Subscription } from '../models/Misc.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/helpers.js';

const plans = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    period: 'forever',
    features: ['Professional profile', 'Standard networking', 'Basic job search', 'Standard messaging', 'Basic analytics'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 29.99,
    period: 'month',
    features: ['Advanced search filters', 'Enhanced profile insights', 'Premium profile badge', 'Advanced job insights', 'Expanded messaging', 'Detailed analytics', 'See everyone who viewed you'],
  },
];

export const getPlans = async (req, res) => {
  res.json({ success: true, data: { plans, paymentMode: 'sandbox', notice: 'Demo environment: checkout runs in sandbox mode. No real charge is made.' } });
};

export const mySubscription = async (req, res) => {
  const sub = await Subscription.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: { subscription: sub, plan: req.user.premium?.plan || 'free', paymentMode: 'sandbox' } });
};

export const checkout = async (req, res) => {
  const planId = req.body.plan || 'premium';
  const plan = plans.find((p) => p.id === planId);
  if (!plan) throw new ApiError(400, 'Unknown plan');

  let sub = await Subscription.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  if (planId === 'free') {
    if (sub) {
      sub.plan = 'free';
      sub.status = 'canceled';
      sub.canceledAt = new Date();
      sub.history.push({ plan: 'free', amount: 0, status: 'canceled', note: 'Downgraded to Free plan' });
      await sub.save();
    }
    req.user.premium = { plan: 'free' };
    await req.user.save();
    return res.json({ success: true, data: { plan: 'free', subscription: sub }, meta: { sandbox: true, charged: false } });
  }

  if (!sub) sub = new Subscription({ user: req.user._id, history: [] });
  sub.plan = 'premium';
  sub.status = 'active';
  sub.provider = 'sandbox';
  sub.amount = plan.price;
  sub.currency = 'USD';
  sub.startedAt = new Date();
  sub.renewsAt = new Date(Date.now() + 30 * 86400000);
  sub.canceledAt = undefined;
  sub.history.push({ plan: 'premium', amount: plan.price, status: 'active', note: 'Sandbox activation — no real payment was charged' });
  await sub.save();

  req.user.premium = { plan: 'premium', since: new Date() };
  await req.user.save();
  res.json({
    success: true,
    data: { plan: 'premium', subscription: sub, user: { premium: req.user.premium } },
    meta: { sandbox: true, charged: false, notice: 'Sandbox activation completed. No real payment was processed.' },
  });
};

export const cancel = async (req, res) => {
  const sub = await Subscription.findOne({ user: req.user._id, plan: 'premium', status: 'active' }).sort({ createdAt: -1 });
  if (!sub) throw new ApiError(404, 'No active Premium subscription found');
  sub.status = 'canceled';
  sub.canceledAt = new Date();
  sub.history.push({ plan: 'premium', amount: 0, status: 'canceled', note: 'Subscription canceled; Premium remains until renewal date' });
  await sub.save();
  res.json({ success: true, data: sub, message: `Premium stays active until ${sub.renewsAt?.toISOString().slice(0, 10)}` });
};
