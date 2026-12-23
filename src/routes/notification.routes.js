import { Router } from 'express';
import { listNotifications, markNotificationsRead } from '../controllers/notificationController.js';
import { asyncHandler } from '../middleware/error.js';

const router = Router();
router.get('/', asyncHandler(listNotifications));
router.post('/read', asyncHandler(markNotificationsRead));

export default router;