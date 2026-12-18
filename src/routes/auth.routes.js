import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { loginThrottle } from '../middleware/loginThrottle.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = Router();

const resetLimit = rateLimit({ max: 5, windowMs: 15 * 60 * 1000 });
router.post('/forgot-password', resetLimit, asyncHandler(auth.forgotPassword));
router.post('/reset-password', resetLimit, asyncHandler(auth.resetPassword));

router.post('/login', loginThrottle, asyncHandler(auth.login));
router.post('/register', asyncHandler(auth.register)); // 403 unless ALLOW_SELF_REGISTRATION=true
router.get('/me', authenticate, auth.me);
router.post('/change-password', authenticate, asyncHandler(auth.changePassword));

export default router;
