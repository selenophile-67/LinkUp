import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  overview,
  listUsers,
  updateUser,
  deleteUser,
  listReports,
  resolveReport,
  adminCompanies,
  verifyCompany,
  adminJobs,
  adminUpdateJob,
  adminSubscriptions,
  logs,
  adminStats,
} from '../controllers/adminController.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.get('/overview', asyncHandler(overview));
router.get('/stats', asyncHandler(adminStats));
router.get('/users', asyncHandler(listUsers));
router.patch('/users/:id', asyncHandler(updateUser));
router.delete('/users/:id', asyncHandler(deleteUser));
router.get('/reports', asyncHandler(listReports));
router.patch('/reports/:id', asyncHandler(resolveReport));
router.get('/companies', asyncHandler(adminCompanies));
router.patch('/companies/:id', asyncHandler(verifyCompany));
router.get('/jobs', asyncHandler(adminJobs));
router.patch('/jobs/:id', asyncHandler(adminUpdateJob));
router.get('/subscriptions', asyncHandler(adminSubscriptions));
router.get('/logs', asyncHandler(logs));

export default router;
