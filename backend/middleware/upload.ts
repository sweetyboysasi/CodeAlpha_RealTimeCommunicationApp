import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { env } from '../config/env';
import { isAllowedUploadFile } from '../utils/validation';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
    cb(null, env.UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeExt = ext.length <= 10 ? ext : '';
    const uniqueName = `${crypto.randomUUID()}${safeExt}`;
    cb(null, uniqueName);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUploadFile(file.originalname, file.mimetype)) {
      cb(
        new Error(
          'File type not allowed. Supported formats: PNG, JPG, WebP, GIF, PDF, TXT, CSV, MD, JSON, ZIP, DOC/DOCX, XLS/XLSX, PPT/PPTX.'
        )
      );
      return;
    }
    cb(null, true);
  },
});
