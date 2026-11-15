import nodemailer from 'nodemailer';
import { env, mailEnabled } from '../config/env.js';

let transporter = null;
if (mailEnabled) {
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPass },
  });
}

export const sendMail = async ({ to, subject, html, text }) => {
  if (!transporter) {
    console.log(`[mail:dev] To: ${to} | Subject: ${subject} | ${text || ''}`);
    return { delivered: false, reason: 'SMTP not configured' };
  }
  await transporter.sendMail({ from: env.mailFrom, to, subject, html, text });
  return { delivered: true };
};

export const mailStatus = () => mailEnabled;
