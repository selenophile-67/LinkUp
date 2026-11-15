import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/helpers.js';
import {
  listGroups,
  getGroup,
  createGroup,
  updateGroup,
  joinGroup,
  leaveGroup,
  approveMember,
  removeMember,
  setMemberRole,
  groupPosts,
  deleteGroupPost,
  pinPost,
} from '../controllers/groupController.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listGroups));
router.post('/', requireAuth, asyncHandler(createGroup));
router.get('/:slug', optionalAuth, asyncHandler(getGroup));
router.put('/:slug', requireAuth, asyncHandler(updateGroup));
router.post('/:id/join', requireAuth, asyncHandler(joinGroup));
router.post('/:id/leave', requireAuth, asyncHandler(leaveGroup));
router.post('/:id/members/:userId/respond', requireAuth, asyncHandler(approveMember));
router.delete('/:id/members/:userId', requireAuth, asyncHandler(removeMember));
router.patch('/:id/members/:userId/role', requireAuth, asyncHandler(setMemberRole));
router.get('/:id/posts', optionalAuth, asyncHandler(groupPosts));
router.delete('/:id/posts/:postId', requireAuth, asyncHandler(deleteGroupPost));
router.post('/:id/posts/:postId/pin', requireAuth, asyncHandler(pinPost));

export default router;
