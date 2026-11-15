import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/helpers.js';

const allowed = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
};

const dirMap = { avatar: 'avatars', cover: 'covers', image: 'posts', video: 'posts', document: 'documents', resume: 'resumes' };
const groupFor = (kind) => (kind === 'avatar' || kind === 'cover' || kind === 'image' ? 'image' : kind === 'video' ? 'video' : 'document');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(env.uploadDir, dirMap[req.query.kind] || 'posts');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const kind = req.query.kind || 'image';
  const types = allowed[groupFor(kind)] || allowed.image;
  if (!types.includes(file.mimetype)) return cb(new ApiError(400, `Unsupported file type for ${kind} upload`));
  cb(null, true);
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 },
});

export const fileUrl = (req, file) => {
  const rel = path.relative(env.uploadDir, file.path).split(path.sep).join('/');
  return `/uploads/${rel}`;
};
