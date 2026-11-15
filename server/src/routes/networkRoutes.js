import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import { overview, listConnections, sendRequest, respondRequest, removeConnection, mutualConnections } from '../controllers/networkController.js';

const router = Router();
router.get('/overview', requireAuth, asyncHandler(overview));
router.get('/', requireAuth, asyncHandler(listConnections));
router.post('/request', requireAuth, validate(z.object({ userId: z.string().min(1), message: z.string().max(300).optional() })), asyncHandler(sendRequest));
router.post('/:id/respond', requireAuth, validate(z.object({ action: z.enum(['accept', 'reject', 'withdraw']) })), asyncHandler(respondRequest));
router.delete('/:id', requireAuth, asyncHandler(removeConnection));
router.get('/mutual/:id', requireAuth, asyncHandler(mutualConnections));

export default router;
