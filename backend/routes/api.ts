import { NextFunction, Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { getStorageMode } from '../config/db';
import { env, getIceServers } from '../config/env';
import {
  changePassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from '../controllers/authController';
import {
  deleteMeetingFile,
  downloadMeetingFile,
  listMeetingFiles,
  uploadMeetingFile,
} from '../controllers/fileController';
import {
  createMeeting,
  endMeetingHandler,
  getMeetingDetails,
  joinMeeting,
  listMeetings,
} from '../controllers/meetingController';
import { requireAuth } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';

export const apiRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

// Public health/meta endpoint (never exposes secrets)
apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    storage: getStorageMode(),
    maxUploadMb: env.MAX_UPLOAD_MB,
    turnConfigured: Boolean(env.TURN_SERVER_URL),
  });
});

// Authentication routes
apiRouter.post('/auth/register', authLimiter, registerUser);
apiRouter.post('/auth/login', authLimiter, loginUser);
apiRouter.post('/auth/logout', logoutUser);
apiRouter.get('/auth/me', requireAuth, getCurrentUser);
apiRouter.patch('/auth/profile', requireAuth, updateProfile);
apiRouter.post('/auth/password', requireAuth, changePassword);

// Authenticated WebRTC ICE config (keeps TURN credentials gated to logged-in users)
apiRouter.get('/config/ice', requireAuth, (_req: Request, res: Response) => {
  res.json({
    iceServers: getIceServers(),
    turnConfigured: Boolean(env.TURN_SERVER_URL),
  });
});

// Meeting routes
apiRouter.get('/meetings', requireAuth, listMeetings);
apiRouter.post('/meetings', requireAuth, createMeeting);
apiRouter.post('/meetings/join', requireAuth, joinMeeting);
apiRouter.get('/meetings/:roomId', requireAuth, getMeetingDetails);
apiRouter.post('/meetings/:roomId/end', requireAuth, endMeetingHandler);

// Shared file routes
apiRouter.get('/meetings/:roomId/files', requireAuth, listMeetingFiles);
apiRouter.post(
  '/meetings/:roomId/files',
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.single('file')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: `File exceeds the ${env.MAX_UPLOAD_MB} MB limit.` });
          return;
        }
        res.status(400).json({ error: err.message });
        return;
      }
      if (err instanceof Error) {
        res.status(400).json({ error: err.message });
        return;
      }
      next();
    });
  },
  uploadMeetingFile
);
apiRouter.get('/files/:fileId/download', requireAuth, downloadMeetingFile);
apiRouter.delete('/files/:fileId', requireAuth, deleteMeetingFile);
