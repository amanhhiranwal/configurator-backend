import { createHash, randomBytes } from 'node:crypto';
import { authConfig } from '../config/auth.config.js';
import * as resetModel from '../models/passwordResetModel.js';
import { sendMail } from './mailService.js';

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function sendResetLink(user) {
  const token = randomBytes(32).toString('hex');
  await resetModel.replaceToken(user.id, hashToken(token), authConfig.resetTokenTtlMinutes);
  const link = `${authConfig.appUrl}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'Reset your password',
    text:
      `Hi ${user.name},\n\nUse this link to set a new password ` +
      `(valid for ${authConfig.resetTokenTtlMinutes} minutes):\n${link}\n\n` +
      `If you didn't ask for this, you can ignore this email.`,
  });
}