import { assist } from '../services/aiService.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/helpers.js';

const tasks = ['headline', 'about', 'post', 'connection_note', 'resume', 'skills', 'career', 'interview'];

export const assistContent = async (req, res) => {
  const { task, input = '' } = req.body;
  if (!tasks.includes(task)) throw new ApiError(400, 'Unknown assistant task');
  const result = await assist(task, input, req.user);
  res.json({ success: true, data: result, meta: { configured: result.provider !== 'local' } });
};

export const suggestSkills = async (req, res) => {
  const result = await assist('skills', req.body.input || req.user.headline || '', req.user);
  res.json({ success: true, data: result });
};
