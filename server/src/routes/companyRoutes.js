import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listCompanies,
  getCompany,
  createCompany,
  updateCompany,
  followCompany,
  companyFollowers,
  addReview,
  manageCompany,
  addEmployee,
  removeEmployee,
  companyAnalytics,
} from '../controllers/companyController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listCompanies));
router.get('/me/manage', requireAuth, asyncHandler(manageCompany));
router.post('/', requireAuth, asyncHandler(createCompany));
router.put('/:id', requireAuth, asyncHandler(updateCompany));
router.post('/:id/follow', requireAuth, asyncHandler(followCompany));
router.get('/:id/followers', optionalAuth, asyncHandler(companyFollowers));
router.post('/:id/reviews', requireAuth, asyncHandler(addReview));
router.get('/:id/analytics', requireAuth, asyncHandler(companyAnalytics));
router.post('/:id/employees', requireAuth, asyncHandler(addEmployee));
router.delete('/:id/employees/:userId', requireAuth, asyncHandler(removeEmployee));
router.get('/:slug', optionalAuth, asyncHandler(getCompany));

export default router;
