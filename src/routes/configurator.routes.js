import { Router } from 'express';
import * as configurator from '../controllers/configuratorController.js';
import * as configurations from '../controllers/configurationController.js';
import { PERMISSIONS } from '../config/auth.config.js';
import { authorize, authorizeAny } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import * as share from '../controllers/shareController.js';

const router = Router();
const use = authorize(PERMISSIONS.CONFIGURATOR_USE);
const readQuotes = authorizeAny(
  PERMISSIONS.CONFIGURATIONS_READ_OWN,
  PERMISSIONS.CONFIGURATIONS_READ_ALL,
);

router.get('/bootstrap', use, asyncHandler(configurator.bootstrap));
router.post('/estimate', use, asyncHandler(configurator.estimate));

router.get('/configurations', readQuotes, asyncHandler(configurations.list));
router.get('/configurations/:id', readQuotes, asyncHandler(configurations.get));
router.post(
  '/configurations',
  authorize(PERMISSIONS.CONFIGURATIONS_CREATE),
  asyncHandler(configurations.create),
);

router.post('/configurations/:id/share', readQuotes, asyncHandler(share.create));
router.delete('/configurations/:id/share', readQuotes, asyncHandler(share.revoke));

const create = authorize(PERMISSIONS.CONFIGURATIONS_CREATE);

router.post('/drafts', create, asyncHandler(configurations.createDraft));
router.get('/drafts/:id', create, asyncHandler(configurations.getDraft));
router.put('/drafts/:id', create, asyncHandler(configurations.updateDraft));
router.delete('/drafts/:id', create, asyncHandler(configurations.deleteDraft));
export default router;
