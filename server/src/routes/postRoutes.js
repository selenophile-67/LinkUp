import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  getFeed,
  getPost,
  myDrafts,
  createPost,
  updatePost,
  deletePost,
  reactToPost,
  getComments,
  addComment,
  deleteComment,
  reactToComment,
  repost,
  sharePost,
  toggleBookmark,
  votePoll,
  reportPost,
  trendingHashtags,
  userPosts,
} from '../controllers/postController.js';

const router = Router();

router.get('/', optionalAuth, asyncHandler(getFeed));
router.get('/drafts', requireAuth, asyncHandler(myDrafts));
router.get('/trending/tags', asyncHandler(trendingHashtags));
router.get('/user/:username', optionalAuth, asyncHandler(userPosts));
router.post('/', requireAuth, asyncHandler(createPost));
router.get('/:id', optionalAuth, asyncHandler(getPost));
router.put('/:id', requireAuth, asyncHandler(updatePost));
router.delete('/:id', requireAuth, asyncHandler(deletePost));
router.post('/:id/react', requireAuth, validate(z.object({ type: z.enum(['like', 'celebrate', 'support', 'love', 'insightful', 'funny']) })), asyncHandler(reactToPost));
router.get('/:id/comments', optionalAuth, asyncHandler(getComments));
router.post('/:id/comments', requireAuth, validate(z.object({ content: z.string().min(1, 'Comment cannot be empty'), parent: z.string().optional() })), asyncHandler(addComment));
router.post('/:id/repost', requireAuth, asyncHandler(repost));
router.post('/:id/share', requireAuth, asyncHandler(sharePost));
router.post('/:id/bookmark', requireAuth, asyncHandler(toggleBookmark));
router.post('/:id/vote', requireAuth, validate(z.object({ optionIndex: z.number().int().min(0) })), asyncHandler(votePoll));
router.post('/:id/report', requireAuth, validate(z.object({ reason: z.string().min(3), details: z.string().optional() })), asyncHandler(reportPost));

export default router;

export const commentRoutes = Router();
commentRoutes.delete('/:id', requireAuth, asyncHandler(deleteComment));
commentRoutes.post('/:id/react', requireAuth, asyncHandler(reactToComment));
