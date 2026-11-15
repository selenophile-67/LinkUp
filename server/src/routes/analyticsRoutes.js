import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { myAnalytics, postAnalytics, recruiterAnalytics, adminAnalytics } from '../controllers/analyticsController.js';

const router = Router();
router.get('/me', requireAuth, asyncHandler(myAnalytics));
router.get('/posts/:id', requireAuth, asyncHandler(postAnalytics));
router.get('/recruiter', requireAuth, asyncHandler(recruiterAnalytics));
router.get('/admin', requireAuth, requireRole('admin'), asyncHandler(adminAnalytics));

export default router;
