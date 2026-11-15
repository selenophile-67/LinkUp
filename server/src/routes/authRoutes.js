import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  me,
  logout,
  changePassword,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  googleAuth,
  config,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many attempts. Please wait a minute.' } });

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/[0-9]/, 'Password must include a number');

const registerSchema = z
  .object({
    name: z.string().min(2, 'Enter your full name').max(80),
    email: z.string().email('Enter a valid email address'),
    password: strongPassword,
    confirmPassword: z.string(),
    profileType: z.enum(['student', 'professional', 'recruiter', 'freelancer', 'entrepreneur', 'company']).optional(),
    country: z.string().max(80).optional(),
    location: z.string().max(120).optional(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms to continue' }) }),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(register));
router.post('/login', authLimiter, validate(z.object({ email: z.string().email(), password: z.string().min(1), remember: z.boolean().optional() })), asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.put(
  '/password',
  requireAuth,
  authLimiter,
  validate(
    z
      .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: strongPassword, confirmPassword: z.string() })
      .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
      .refine((d) => d.currentPassword !== d.newPassword, { message: 'Choose a password different from your current one', path: ['newPassword'] })
  ),
  asyncHandler(changePassword)
);
router.get('/me', requireAuth, asyncHandler(me));
router.get('/verify-email', asyncHandler(verifyEmail));
router.post('/verify-email', asyncHandler(verifyEmail));
router.post('/resend-verification', requireAuth, asyncHandler(resendVerification));
router.post('/forgot-password', authLimiter, validate(z.object({ email: z.string().email() })), asyncHandler(forgotPassword));
router.post(
  '/reset-password',
  authLimiter,
  validate(z.object({ token: z.string().min(10), password: strongPassword, confirmPassword: z.string() }).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })),
  asyncHandler(resetPassword)
);
router.post('/google', asyncHandler(googleAuth));
router.get('/config', asyncHandler(config));

export default router;
