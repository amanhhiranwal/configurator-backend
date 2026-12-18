import { Router } from 'express';
import * as audit from '../controllers/auditController.js';
import { PERMISSIONS } from '../config/auth.config.js';
import { authorize } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';

const router = Router();
router.use(authorize(PERMISSIONS.AUDIT_READ));
router.get('/', asyncHandler(audit.list));

export default router;