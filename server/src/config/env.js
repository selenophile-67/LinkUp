import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'linkup-dev-only-secret-change-me',
  jwtExpires: process.env.JWT_EXPIRES || '7d',
  cookieName: 'linkup_token',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || 'LINKUP <no-reply@linkup.dev>',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  openaiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(path.resolve(__dirname, '../../..'), process.env.UPLOAD_DIR)
    : path.resolve(__dirname, '../../uploads'),
};

export const isDev = env.nodeEnv !== 'production';
export const mailEnabled = Boolean(env.smtpHost && env.smtpUser);
export const googleEnabled = Boolean(env.googleClientId && env.googleClientSecret);
export const aiEnabled = Boolean(env.openaiKey);
