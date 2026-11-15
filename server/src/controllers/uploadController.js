import { fileUrl } from '../middleware/upload.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/helpers.js';

export const uploadFile = async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file uploaded');
  const kind = req.query.kind || 'image';
  res.status(201).json({
    success: true,
    data: {
      url: fileUrl(req, req.file),
      name: req.file.originalname,
      type: req.file.mimetype,
      size: req.file.size,
      kind,
    },
  });
};

export const setResume = async (req, res) => {
  const { url, name } = req.body;
  if (!url) throw new ApiError(422, 'Resume URL is required');
  req.user.resume = { url, name: name || 'Resume.pdf', updatedAt: new Date() };
  await req.user.save();
  res.json({ success: true, data: req.user.resume });
};
