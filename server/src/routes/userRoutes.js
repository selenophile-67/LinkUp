import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import { setResume } from '../controllers/uploadController.js';
import {
  getProfile,
  updateProfile,
  updateOnboarding,
  addSectionItem,
  updateSectionItem,
  deleteSectionItem,
  addSkill,
  removeSkill,
  endorseSkill,
  updateSettings,
  blockUser,
  unblockUser,
  blockedUsers,
  suggestions,
  userConnections,
  followUser,
  followerList,
  recommendUser,
  recommendations,
  searchSkills,
} from '../controllers/userController.js';

const router = Router();

router.get('/suggestions', requireAuth, asyncHandler(suggestions));
router.get('/skills', asyncHandler(searchSkills));
router.get('/me/blocked', requireAuth, asyncHandler(blockedUsers));
router.put('/me/profile', requireAuth, asyncHandler(updateProfile));
router.put('/me/settings', requireAuth, asyncHandler(updateSettings));
router.put('/me/onboarding', requireAuth, asyncHandler(updateOnboarding));
router.put('/me/resume', requireAuth, asyncHandler(setResume));

router.post(
  '/me/skills',
  requireAuth,
  validate(z.object({ name: z.string().min(1), level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']).optional(), category: z.string().optional() })),
  asyncHandler(addSkill)
);
router.delete('/me/skills/:skillId', requireAuth, asyncHandler(removeSkill));
router.post('/me/:section(experience|education|certifications|projects|achievements)', requireAuth, asyncHandler(addSectionItem));
router.put('/me/:section(experience|education|certifications|projects|achievements)/:itemId', requireAuth, asyncHandler(updateSectionItem));
router.delete('/me/:section(experience|education|certifications|projects|achievements)/:itemId', requireAuth, asyncHandler(deleteSectionItem));

router.post('/:id/endorse', requireAuth, validate(z.object({ skillName: z.string().min(1) })), asyncHandler(endorseSkill));
router.post('/:id/recommend', requireAuth, validate(z.object({ text: z.string().min(20, 'Write at least 20 characters'), relationship: z.string().optional() })), asyncHandler(recommendUser));
router.get('/:username/recommendations', optionalAuth, asyncHandler(recommendations));
router.get('/:username/connections', optionalAuth, asyncHandler(userConnections));
router.post('/:id/follow', requireAuth, asyncHandler(followUser));
router.get('/:id/followers', optionalAuth, asyncHandler(followerList));
router.get('/:id/following', optionalAuth, asyncHandler(followerList));
router.post('/:id/block', requireAuth, asyncHandler(blockUser));
router.delete('/:id/block', requireAuth, asyncHandler(unblockUser));
router.get('/:username', optionalAuth, asyncHandler(getProfile));

export default router;
