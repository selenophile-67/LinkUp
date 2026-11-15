import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError, publicUser, slugify } from '../utils/helpers.js';
import { setAuthCookie, clearAuthCookie, signToken } from '../utils/token.js';
import { sendMail, mailStatus } from '../utils/mailer.js';
import { env, isDev, googleEnabled } from '../config/env.js';

const uniqueUsername = async (name) => {
  let base = slugify(name).replace(/-/g, '');
  if (base.length < 3) base = `member${base}`;
  let username = base;
  let i = 0;
  while (await User.exists({ username })) {
    i += 1;
    username = `${base}${i}${Math.floor(Math.random() * 90 + 10)}`;
    if (i > 30) username = `${base}${Date.now()}`;
  }
  return username;
};

export const register = async (req, res) => {
  const { name, email, password, profileType, country, location } = req.body;
  if (await User.exists({ email: email.toLowerCase() })) throw new ApiError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, 12);
  const verificationToken = crypto.randomBytes(24).toString('hex');
  const user = await User.create({
    name,
    email,
    passwordHash,
    username: await uniqueUsername(name),
    profileType,
    country,
    location,
    verificationToken,
    onboardingStep: 1,
    provider: 'local',
  });

  const verifyUrl = `${env.clientUrl}/verify-email?token=${verificationToken}`;
  await sendMail({
    to: email,
    subject: 'Verify your LINKUP email',
    text: `Welcome to LINKUP! Verify your email: ${verifyUrl}`,
    html: `<p>Welcome to LINKUP, ${name}.</p><p><a href="${verifyUrl}">Verify your email address</a></p>`,
  });

  setAuthCookie(res, signToken(user._id), true);
  res.status(201).json({
    success: true,
    data: publicUser(user),
    meta: {
      emailDelivery: mailStatus() ? 'sent' : 'not-configured',
      ...(isDev && !mailStatus() ? { devVerificationUrl: verifyUrl } : {}),
    },
  });
};

export const login = async (req, res) => {
  const { email, password, remember } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) throw new ApiError(401, 'Incorrect email or password');
  if (user.provider === 'google' && !user.passwordHash) throw new ApiError(400, 'This account uses Google sign-in');
  const match = await bcrypt.compare(password, user.passwordHash || '');
  if (!match) throw new ApiError(401, 'Incorrect email or password');
  if (user.status !== 'active') throw new ApiError(403, 'This account is suspended. Contact support.');

  user.lastActiveAt = new Date();
  await user.save();
  setAuthCookie(res, signToken(user._id), Boolean(remember));
  res.json({ success: true, data: publicUser(user) });
};

export const me = async (req, res) => {
  res.json({ success: true, data: publicUser(req.user) });
};

export const logout = async (req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: 'Signed out' });
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user.passwordHash) throw new ApiError(400, 'This account uses Google sign-in, so there is no password to change.');
  const match = await bcrypt.compare(currentPassword || '', user.passwordHash);
  if (!match) throw new ApiError(401, 'Your current password is incorrect');
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  clearAuthCookie(res);
  res.json({ success: true, message: 'Password updated. Please sign in again.' });
};

export const verifyEmail = async (req, res) => {
  const token = req.body.token || req.query.token;
  if (!token) throw new ApiError(400, 'Verification token is required');
  const user = await User.findOne({ verificationToken: token }).select('+verificationToken');
  if (!user) throw new ApiError(400, 'This verification link is invalid or has already been used');
  user.emailVerified = true;
  user.verificationToken = undefined;
  await user.save();
  res.json({ success: true, message: 'Email verified', data: publicUser(user) });
};

export const resendVerification = async (req, res) => {
  if (req.user.emailVerified) throw new ApiError(400, 'Email is already verified');
  const verificationToken = crypto.randomBytes(24).toString('hex');
  req.user.verificationToken = verificationToken;
  await req.user.save();
  const verifyUrl = `${env.clientUrl}/verify-email?token=${verificationToken}`;
  await sendMail({ to: req.user.email, subject: 'Verify your LINKUP email', text: `Verify: ${verifyUrl}` });
  res.json({ success: true, message: 'Verification email sent', meta: isDev && !mailStatus() ? { devVerificationUrl: verifyUrl } : {} });
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });
  let devResetUrl;
  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    user.resetToken = token;
    user.resetTokenExpires = new Date(Date.now() + 1000 * 60 * 30);
    await user.save();
    const resetUrl = `${env.clientUrl}/reset-password?token=${token}`;
    await sendMail({ to: user.email, subject: 'Reset your LINKUP password', text: `Reset your password: ${resetUrl}` });
    if (isDev && !mailStatus()) devResetUrl = resetUrl;
  }
  res.json({
    success: true,
    message: 'If an account exists with that email, a reset link has been sent.',
    meta: devResetUrl ? { devResetUrl } : {},
  });
};

export const resetPassword = async (req, res) => {
  const { token, password } = req.body;
  const user = await User.findOne({ resetToken: token, resetTokenExpires: { $gt: new Date() } }).select('+resetToken +resetTokenExpires');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired');
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
  clearAuthCookie(res);
  res.json({ success: true, message: 'Password updated. You can now sign in.' });
};

export const googleAuth = async (req, res) => {
  if (!googleEnabled) {
    throw new ApiError(501, 'Google sign-in is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.');
  }
  throw new ApiError(501, 'Google OAuth token exchange is not enabled in this build.');
};

export const config = async (req, res) => {
  res.json({
    success: true,
    data: {
      appName: 'LINKUP',
      googleEnabled,
      mailEnabled: mailStatus(),
      aiEnabled: Boolean(env.openaiKey),
      environment: env.nodeEnv,
      payments: { provider: 'sandbox', live: false },
    },
  });
};
