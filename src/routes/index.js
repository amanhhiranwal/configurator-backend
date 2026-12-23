import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import masterRoutes from './master.routes.js';
import configuratorRoutes from './configurator.routes.js';
import auditRoutes from './audit.routes.js';
import notificationRoutes from './notification.routes.js';
import proposalRoutes from './proposal.routes.js';
import * as share from '../controllers/shareController.js';
import { asyncHandler } from '../middleware/error.js';
const router = Router();

// ---- public ----
router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.use('/auth', authRoutes);

router.get('/shared/:token', asyncHandler(share.view));

// ---- everything below requires a valid token; each route then checks its own permission ----
router.use(authenticate);
router.use('/users', userRoutes);
router.use('/masters', masterRoutes);
router.use('/configurator', configuratorRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/notifications', notificationRoutes);
router.use('/proposals', proposalRoutes);

export default router;
