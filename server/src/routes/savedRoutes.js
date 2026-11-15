import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listSaved,
  saveItem,
  removeSaved,
  moveSaved,
  listCollections,
  createCollection,
  updateCollection,
  deleteCollection,
} from '../controllers/savedController.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(listSaved));
router.post('/', validate(z.object({ itemType: z.enum(['post', 'article', 'job', 'event']), itemId: z.string().min(1), collectionId: z.string().optional() })), asyncHandler(saveItem));
router.delete('/:id', asyncHandler(removeSaved));
router.post('/:id/move', asyncHandler(moveSaved));
router.get('/collections/all', asyncHandler(listCollections));
router.post('/collections', asyncHandler(createCollection));
router.put('/collections/:id', asyncHandler(updateCollection));
router.delete('/collections/:id', asyncHandler(deleteCollection));

export default router;
