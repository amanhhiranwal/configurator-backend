import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { loginThrottle } from '../middleware/loginThrottle.js';

const router = Router();

router.post('/login', loginThrottle, asyncHandler(auth.login));
router.post('/register', asyncHandler(auth.register)); // 403 unless ALLOW_SELF_REGISTRATION=true
router.get('/me', authenticate, auth.me);
router.post('/change-password', authenticate, asyncHandler(auth.changePassword));

export default router;
