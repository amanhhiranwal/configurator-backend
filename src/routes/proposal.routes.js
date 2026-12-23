import {Router} from 'express';
import * as proposals from '../controllers/proposalController.js';
import { PERMISSIONS } from '../config/auth.config.js';
import { authorize, authorizeAny } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';

const router = Router();
router.get(
    '/',
    authorizeAny(PERMISSIONS.PROPOSALS_READ_OWN, PERMISSIONS.PROPOSALS_READ_ALL),
    asyncHandler(proposals.list),
);
router.get(
    '/:id/pdf',
    authorizeAny(PERMISSIONS.PROPOSALS_READ_OWN, PERMISSIONS.PROPOSALS_READ_ALL),
    asyncHandler(proposals.download),
);

router.post('/',authorize(PERMISSIONS.PROPOSALS_CREATE), asyncHandler(proposals.create));
router.put('/:id', authorize(PERMISSIONS.PROPOSALS_UPDATE), asyncHandler(proposals.update));

export default router;