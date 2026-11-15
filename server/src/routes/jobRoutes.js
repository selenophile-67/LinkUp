import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listJobs,
  getJob,
  createJob,
  updateJob,
  deleteJob,
  applyToJob,
  myApplications,
  withdrawApplication,
  jobApplicants,
  updateApplicationStatus,
  recruiterOverview,
  jobAnalytics,
  trackClick,
} from '../controllers/jobController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listJobs));
router.get('/recruiter/overview', requireAuth, asyncHandler(recruiterOverview));
router.post('/', requireAuth, asyncHandler(createJob));
router.get('/:id', requireAuth, asyncHandler(getJob));
router.put('/:id', requireAuth, asyncHandler(updateJob));
router.delete('/:id', requireAuth, asyncHandler(deleteJob));
router.post('/:id/apply', requireAuth, asyncHandler(applyToJob));
router.post('/:id/click', optionalAuth, asyncHandler(trackClick));
router.get('/:id/applicants', requireAuth, asyncHandler(jobApplicants));
router.get('/:id/analytics', requireAuth, asyncHandler(jobAnalytics));

export default router;

export const applicationRoutes = Router();
applicationRoutes.get('/me', requireAuth, asyncHandler(myApplications));
applicationRoutes.post('/:id/withdraw', requireAuth, asyncHandler(withdrawApplication));
applicationRoutes.patch('/:id/status', requireAuth, asyncHandler(updateApplicationStatus));
