import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listArticles,
  getArticle,
  myArticles,
  createArticle,
  updateArticle,
  deleteArticle,
  reactToArticle,
  articleComments,
  addArticleComment,
  deleteArticleComment,
  saveArticle,
} from '../controllers/articleController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listArticles));
router.get('/me', requireAuth, asyncHandler(myArticles));
router.post('/', requireAuth, asyncHandler(createArticle));
router.get('/:slug', optionalAuth, asyncHandler(getArticle));
router.put('/:id', requireAuth, asyncHandler(updateArticle));
router.delete('/:id', requireAuth, asyncHandler(deleteArticle));
router.post('/:id/react', requireAuth, asyncHandler(reactToArticle));
router.get('/:slug/comments', optionalAuth, asyncHandler(articleComments));
router.post('/:slug/comments', requireAuth, asyncHandler(addArticleComment));
router.post('/:slug/bookmark', requireAuth, asyncHandler(saveArticle));

export default router;

export const articleCommentRoutes = Router();
articleCommentRoutes.delete('/:id', requireAuth, asyncHandler(deleteArticleComment));
