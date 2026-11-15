import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler } from '../utils/helpers.js';
import { uploadFile } from '../controllers/uploadController.js';
import { assistContent, suggestSkills } from '../controllers/aiController.js';

const router = Router();
router.post('/', requireAuth, upload.single('file'), asyncHandler(uploadFile));

export default router;

export const aiRoutes = Router();
aiRoutes.post('/assist', requireAuth, asyncHandler(assistContent));
aiRoutes.post('/skills', requireAuth, asyncHandler(suggestSkills));
