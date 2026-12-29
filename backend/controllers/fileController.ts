import fs from 'fs';
import { Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { repository, toPublicFile } from '../db/repository';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  isValidRoomId,
  normalizeRoomId,
  resolveConfinedPath,
  sanitizeDisplayFileName,
} from '../utils/validation';

let ioRef: SocketIOServer | null = null;

export function bindFileSocketIO(io: SocketIOServer): void {
  ioRef = io;
}

export async function uploadMeetingFile(req: AuthenticatedRequest, res: Response): Promise<void> {
  const uploaded = req.file;
  const cleanupTemp = () => {
    if (uploaded?.path) {
      try {
        fs.unlinkSync(uploaded.path);
      } catch {
        // ignore cleanup failure
      }
    }
  };

  try {
    if (!req.user) {
      cleanupTemp();
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const roomId = normalizeRoomId(String(req.params.roomId || ''));
    if (!isValidRoomId(roomId)) {
      cleanupTemp();
      res.status(400).json({ error: 'Invalid room ID.' });
      return;
    }
    if (!uploaded) {
      res.status(400).json({ error: 'No file selected for upload.' });
      return;
    }

    const meeting = await repository.findMeetingByRoomId(roomId);
    if (!meeting) {
      cleanupTemp();
      res.status(404).json({ error: 'Meeting room not found.' });
      return;
    }

    const isMember = meeting.hostId === req.user.id || meeting.participants.includes(req.user.id);
    if (!isMember) {
      cleanupTemp();
      res.status(403).json({ error: 'Join the meeting before sharing files.' });
      return;
    }

    const displayName = sanitizeDisplayFileName(uploaded.originalname);
    const saved = await repository.createSharedFile({
      meetingId: meeting.id,
      roomId: meeting.roomId,
      uploadedBy: req.user.id,
      uploaderName: req.user.name,
      fileName: displayName,
      storedName: uploaded.filename,
      mimeType: uploaded.mimetype,
      fileSize: uploaded.size,
    });

    const publicFile = toPublicFile(saved);
    ioRef?.to(roomId).emit('file:shared', publicFile);

    res.status(201).json({ file: publicFile });
  } catch (err) {
    cleanupTemp();
    console.error('[SYNCSPACE] uploadMeetingFile error:', err);
    res.status(500).json({ error: 'Failed to store uploaded file.' });
  }
}

export async function listMeetingFiles(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const roomId = normalizeRoomId(String(req.params.roomId || ''));
    if (!isValidRoomId(roomId)) {
      res.status(400).json({ error: 'Invalid room ID.' });
      return;
    }

    const meeting = await repository.findMeetingByRoomId(roomId);
    if (!meeting) {
      res.status(404).json({ error: 'Meeting room not found.' });
      return;
    }

    const isMember = meeting.hostId === req.user.id || meeting.participants.includes(req.user.id);
    if (!isMember) {
      res.status(403).json({ error: 'Join the meeting to view shared files.' });
      return;
    }

    const files = await repository.listFilesByRoomId(roomId);
    res.json({ files: files.map(toPublicFile) });
  } catch (err) {
    console.error('[SYNCSPACE] listMeetingFiles error:', err);
    res.status(500).json({ error: 'Could not list shared files.' });
  }
}

export async function downloadMeetingFile(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const fileId = String(req.params.fileId || '').trim();
    const record = await repository.findFileById(fileId);
    if (!record) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const meeting = await repository.findMeetingByRoomId(record.roomId);
    if (!meeting) {
      res.status(404).json({ error: 'Meeting room no longer exists.' });
      return;
    }

    const isMember = meeting.hostId === req.user.id || meeting.participants.includes(req.user.id);
    if (!isMember) {
      res.status(403).json({ error: 'You do not have permission to download this file.' });
      return;
    }

    const confinedPath = resolveConfinedPath(env.UPLOAD_DIR, record.storedName);
    if (!confinedPath || !fs.existsSync(confinedPath)) {
      res.status(404).json({ error: 'File content is unavailable on the server.' });
      return;
    }

    const safeDownloadName = sanitizeDisplayFileName(record.fileName);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
    res.download(confinedPath, safeDownloadName);
  } catch (err) {
    console.error('[SYNCSPACE] downloadMeetingFile error:', err);
    res.status(500).json({ error: 'Could not download file.' });
  }
}

export async function deleteMeetingFile(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const fileId = String(req.params.fileId || '').trim();
    const record = await repository.findFileById(fileId);
    if (!record) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const meeting = await repository.findMeetingByRoomId(record.roomId);
    const canDelete =
      record.uploadedBy === req.user.id || (meeting && meeting.hostId === req.user.id);
    if (!canDelete) {
      res.status(403).json({ error: 'Only the uploader or meeting host can remove this file.' });
      return;
    }

    await repository.deleteFileById(fileId);
    const confinedPath = resolveConfinedPath(env.UPLOAD_DIR, record.storedName);
    if (confinedPath && fs.existsSync(confinedPath)) {
      try {
        fs.unlinkSync(confinedPath);
      } catch {
        // ignore missing file
      }
    }

    ioRef?.to(record.roomId).emit('file:deleted', { id: record.id });
    res.json({ ok: true, id: record.id });
  } catch (err) {
    console.error('[SYNCSPACE] deleteMeetingFile error:', err);
    res.status(500).json({ error: 'Could not delete file.' });
  }
}
