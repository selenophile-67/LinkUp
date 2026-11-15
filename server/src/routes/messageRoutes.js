import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  reactToMessage,
  toggleFlag,
  updateGroup,
  leaveConversation,
} from '../controllers/messageController.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(listConversations));
router.post('/', requireAuth, asyncHandler(getOrCreateConversation));
router.get('/:id/messages', requireAuth, asyncHandler(getMessages));
router.post('/:id/messages', requireAuth, asyncHandler(sendMessage));
router.put('/:id', requireAuth, asyncHandler(updateGroup));
router.delete('/:id', requireAuth, asyncHandler(leaveConversation));
router.post('/:id/:flag(mute|archive)', requireAuth, asyncHandler(toggleFlag));

export default router;

export const messageRoutes = Router();
messageRoutes.put('/:id', requireAuth, asyncHandler(editMessage));
messageRoutes.delete('/:id', requireAuth, asyncHandler(deleteMessage));
messageRoutes.post('/:id/react', requireAuth, asyncHandler(reactToMessage));
