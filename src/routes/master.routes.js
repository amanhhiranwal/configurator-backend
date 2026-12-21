import * as masters from '../controllers/masterController.js';
import { PERMISSIONS } from '../config/auth.config.js';
import { authorize } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import express, {Router} from 'express';
import * as uploads from '../controllers/uploadController.js';

const router = Router();
const read = authorize(PERMISSIONS.MASTERS_READ);
const write = authorize(PERMISSIONS.MASTERS_WRITE);

router.get('/', read, masters.meta);
router.get('/:master', read, asyncHandler(masters.list));
router.get('/:master/:id', read, asyncHandler(masters.get));
router.post(
  '/modules/image',
  write,
  express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '2mb' }),
  asyncHandler(uploads.moduleImage),
);
router.post('/:master', write, asyncHandler(masters.create));
router.put('/:master/:id', write, asyncHandler(masters.update));
router.delete('/:master/:id', write, asyncHandler(masters.remove));

export default router;
