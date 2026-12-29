import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Response } from 'express';
import { repository, toPublicFile, toPublicMeeting } from '../db/repository';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  createMeetingSchema,
  extractZodError,
  isValidRoomId,
  joinMeetingSchema,
  normalizeRoomId,
} from '../utils/validation';

function generateRoomId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const segment = (len: number) => {
    let out = '';
    const bytes = crypto.randomBytes(len);
    for (let i = 0; i < len; i += 1) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  };
  return `${segment(3)}-${segment(4)}-${segment(3)}`;
}

export async function createMeeting(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const parsed = createMeetingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const { title, description, isPrivate, passcode } = parsed.data;
    if (isPrivate && passcode.length < 4) {
      res.status(400).json({ error: 'Private meetings require a passcode of at least 4 characters.' });
      return;
    }

    let roomId = generateRoomId();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const collision = await repository.findMeetingByRoomId(roomId);
      if (!collision) break;
      roomId = generateRoomId();
    }

    const passcodeHash = isPrivate && passcode ? await bcrypt.hash(passcode, 10) : '';
    const meeting = await repository.createMeeting({
      roomId,
      title,
      description,
      hostId: req.user.id,
      hostName: req.user.name,
      isPrivate,
      passcodeHash,
    });

    res.status(201).json({ meeting: toPublicMeeting(meeting) });
  } catch (err) {
    console.error('[SYNCSPACE] createMeeting error:', err);
    res.status(500).json({ error: 'Could not create meeting room.' });
  }
}

export async function listMeetings(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const meetings = await repository.listMeetingsForUser(req.user.id);
    res.json({ meetings: meetings.map(toPublicMeeting) });
  } catch (err) {
    console.error('[SYNCSPACE] listMeetings error:', err);
    res.status(500).json({ error: 'Could not load meetings.' });
  }
}

export async function joinMeeting(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const parsed = joinMeetingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const roomId = normalizeRoomId(parsed.data.roomId);
    if (!isValidRoomId(roomId)) {
      res.status(400).json({ error: 'Invalid room ID format. Example: abc-defg-hij.' });
      return;
    }

    const meeting = await repository.findMeetingByRoomId(roomId);
    if (!meeting) {
      res.status(404).json({ error: 'Meeting room not found. Check the room ID and try again.' });
      return;
    }

    const alreadyMember = meeting.hostId === req.user.id || meeting.participants.includes(req.user.id);
    if (meeting.isPrivate && !alreadyMember) {
      if (!parsed.data.passcode) {
        res.status(403).json({
          error: 'This meeting is protected by a passcode.',
          requiresPasscode: true,
        });
        return;
      }
      const ok = await bcrypt.compare(parsed.data.passcode, meeting.passcodeHash);
      if (!ok) {
        res.status(403).json({
          error: 'Incorrect meeting passcode.',
          requiresPasscode: true,
        });
        return;
      }
    }

    const updated = await repository.addParticipantToMeeting(roomId, req.user.id);
    res.json({ meeting: toPublicMeeting(updated || meeting) });
  } catch (err) {
    console.error('[SYNCSPACE] joinMeeting error:', err);
    res.status(500).json({ error: 'Could not join meeting room.' });
  }
}

export async function getMeetingDetails(req: AuthenticatedRequest, res: Response): Promise<void> {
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
    if (meeting.isPrivate && !isMember) {
      res.status(403).json({
        error: 'Passcode required to access this private meeting.',
        requiresPasscode: true,
      });
      return;
    }

    // Ensure non-private visitors are added to participants upon opening the room URL
    const ensured = isMember ? meeting : (await repository.addParticipantToMeeting(roomId, req.user.id)) || meeting;
    const files = await repository.listFilesByRoomId(roomId);

    res.json({
      meeting: toPublicMeeting(ensured),
      whiteboardState: ensured.whiteboardState,
      chatMessages: ensured.chatMessages,
      files: files.map(toPublicFile),
    });
  } catch (err) {
    console.error('[SYNCSPACE] getMeetingDetails error:', err);
    res.status(500).json({ error: 'Could not load meeting details.' });
  }
}

export async function endMeetingHandler(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const roomId = normalizeRoomId(String(req.params.roomId || ''));
    const meeting = await repository.findMeetingByRoomId(roomId);
    if (!meeting) {
      res.status(404).json({ error: 'Meeting room not found.' });
      return;
    }
    if (meeting.hostId !== req.user.id) {
      res.status(403).json({ error: 'Only the meeting host can end this meeting.' });
      return;
    }
    const ended = await repository.endMeeting(roomId);
    res.json({ meeting: toPublicMeeting(ended || meeting) });
  } catch (err) {
    console.error('[SYNCSPACE] endMeeting error:', err);
    res.status(500).json({ error: 'Could not end meeting.' });
  }
}
