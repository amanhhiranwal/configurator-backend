import { Router } from 'express';
import * as users from '../controllers/userController.js';
import { PERMISSIONS } from '../config/auth.config.js';
import { authorize } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';

const router = Router();
router.use(authorize(PERMISSIONS.USERS_MANAGE));

router.get('/', asyncHandler(users.list));
router.get('/types', asyncHandler(users.types));
router.post('/', asyncHandler(users.create));
router.get('/:id', asyncHandler(users.get));
router.put('/:id', asyncHandler(users.update));
router.delete('/:id', asyncHandler(users.remove));
router.post('/:id/send-reset', asyncHandler(users.sendReset));

export default router;
