import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import { listNotifications, unreadCount, markRead, markAllRead, deleteNotification } from '../controllers/notificationController.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(listNotifications));
router.get('/unread-count', asyncHandler(unreadCount));
router.post('/read-all', asyncHandler(markAllRead));
router.post('/:id/read', asyncHandler(markRead));
router.delete('/:id', asyncHandler(deleteNotification));

export default router;
