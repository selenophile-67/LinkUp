import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { getPlans, mySubscription, checkout, cancel } from '../controllers/subscriptionController.js';

const router = Router();
router.get('/plans', asyncHandler(getPlans));
router.get('/me', requireAuth, asyncHandler(mySubscription));
router.post('/checkout', requireAuth, asyncHandler(checkout));
router.post('/cancel', requireAuth, asyncHandler(cancel));

export default router;
