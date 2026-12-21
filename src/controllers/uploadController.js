import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR } from '../config/uploads.js';
import { HttpError } from '../middleware/error.js';

function extensionOf(buf) {
  if (buf.subarray(0, 4).toString('hex') === '89504e47') return 'png';
  if (buf.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
    return 'webp';
  return null;
}

export async function moduleImage(req, res) {
  const ext = Buffer.isBuffer(req.body) ? extensionOf(req.body) : null;
  if (!ext) throw new HttpError(400, 'Only PNG, JPG or WEBP images are allowed');

  const dir = path.join(UPLOAD_DIR, 'modules');
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), req.body);

  res.status(201).json({ url: `/uploads/modules/${name}` });
}