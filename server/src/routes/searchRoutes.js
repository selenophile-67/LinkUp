import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import { search, suggestions, trending, peopleAlsoViewed } from '../controllers/searchController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(search));
router.get('/suggestions', optionalAuth, asyncHandler(suggestions));
router.get('/trending', optionalAuth, asyncHandler(trending));
router.get('/people-also-viewed/:username', optionalAuth, asyncHandler(peopleAlsoViewed));

export default router;
