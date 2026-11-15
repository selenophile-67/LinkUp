import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { listEvents, getEvent, createEvent, updateEvent, deleteEvent, rsvp, attendees } from '../controllers/eventController.js';
import { upcomingEventsForSidebar } from '../controllers/groupController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listEvents));
router.get('/sidebar/upcoming', asyncHandler(upcomingEventsForSidebar));
router.post('/', requireAuth, asyncHandler(createEvent));
router.get('/:slug', optionalAuth, asyncHandler(getEvent));
router.put('/:id', requireAuth, asyncHandler(updateEvent));
router.delete('/:id', requireAuth, asyncHandler(deleteEvent));
router.post('/:id/rsvp', requireAuth, asyncHandler(rsvp));
router.get('/:id/attendees', optionalAuth, asyncHandler(attendees));

export default router;
