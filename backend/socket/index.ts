import crypto from 'crypto';
import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { extractRequestHost, isAllowedOrigin } from '../config/env';
import { bindFileSocketIO } from '../controllers/fileController';
import { repository, toPublicFile } from '../db/repository';
import { AUTH_COOKIE_NAME, parseCookieHeader, verifyAuthToken } from '../middleware/auth';
import { ChatMessageItem, WhiteboardItem } from '../models/Meeting';
import {
  chatMessageSchema,
  isValidRoomId,
  normalizeRoomId,
  whiteboardItemSchema,
} from '../utils/validation';

interface PresenceEntry {
  socketId: string;
  userId: string;
  userName: string;
  profileImage: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  joinedAt: string;
}

interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    userName: string;
    profileImage: string;
    roomId?: string;
  };
}

// roomId -> socketId -> PresenceEntry
const roomPresence = new Map<string, Map<string, PresenceEntry>>();

function getRoomList(roomId: string): PresenceEntry[] {
  const map = roomPresence.get(roomId);
  return map ? Array.from(map.values()) : [];
}

function removeSocketFromRoom(io: SocketIOServer, socket: AuthenticatedSocket): void {
  const roomId = socket.data.roomId;
  if (!roomId) return;
  const map = roomPresence.get(roomId);
  if (map) {
    map.delete(socket.id);
    if (map.size === 0) {
      roomPresence.delete(roomId);
    }
  }
  socket.leave(roomId);
  socket.to(roomId).emit('user:left', {
    socketId: socket.id,
    userId: socket.data.userId,
    userName: socket.data.userName,
  });
  io.to(roomId).emit('room:participants', getRoomList(roomId));
  socket.data.roomId = undefined;
}

export function attachSocketServer(httpServer: HTTPServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      const host = extractRequestHost(req.headers);
      if (isAllowedOrigin(origin, host)) {
        callback(null, true);
      } else {
        callback('Origin not allowed by CORS policy', false);
      }
    },
    cors: {
      origin: true,
      credentials: true,
    },
    maxHttpBufferSize: 1_000_000,
  });

  bindFileSocketIO(io);

  // Authenticate every socket handshake via Bearer auth token or HttpOnly cookie
  io.use(async (socket, next) => {
    try {
      const authToken = typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token.trim()
        : '';
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = authToken || cookies[AUTH_COOKIE_NAME] || '';
      if (!token) {
        next(new Error('Authentication required'));
        return;
      }
      const payload = verifyAuthToken(token);
      if (!payload) {
        next(new Error('Invalid session token'));
        return;
      }
      const user = await repository.findUserById(payload.sub);
      if (!user) {
        next(new Error('User not found'));
        return;
      }
      socket.data.userId = user.id;
      socket.data.userName = user.name;
      socket.data.profileImage = user.profileImage || '';
      next();
    } catch {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;

    socket.on('room:join', async (payload: { roomId?: string; audioEnabled?: boolean; videoEnabled?: boolean }, ack?: (res: any) => void) => {
      try {
        const roomId = normalizeRoomId(String(payload?.roomId || ''));
        if (!isValidRoomId(roomId)) {
          ack?.({ ok: false, error: 'Invalid room ID.' });
          return;
        }
        const meeting = await repository.findMeetingByRoomId(roomId);
        if (!meeting) {
          ack?.({ ok: false, error: 'Meeting room not found.' });
          return;
        }
        const isMember = meeting.hostId === socket.data.userId || meeting.participants.includes(socket.data.userId);
        if (meeting.isPrivate && !isMember) {
          ack?.({ ok: false, error: 'Join this private meeting with its passcode first.' });
          return;
        }
        if (!isMember) {
          await repository.addParticipantToMeeting(roomId, socket.data.userId);
        }

        if (socket.data.roomId && socket.data.roomId !== roomId) {
          removeSocketFromRoom(io, socket);
        }

        socket.join(roomId);
        socket.data.roomId = roomId;

        if (!roomPresence.has(roomId)) {
          roomPresence.set(roomId, new Map());
        }
        const entry: PresenceEntry = {
          socketId: socket.id,
          userId: socket.data.userId,
          userName: socket.data.userName,
          profileImage: socket.data.profileImage,
          audioEnabled: payload?.audioEnabled !== false,
          videoEnabled: payload?.videoEnabled !== false,
          screenSharing: false,
          joinedAt: new Date().toISOString(),
        };
        roomPresence.get(roomId)!.set(socket.id, entry);

        const existingPeers = getRoomList(roomId).filter((p) => p.socketId !== socket.id);
        const files = await repository.listFilesByRoomId(roomId);

        // Notify existing participants to start WebRTC negotiation
        socket.to(roomId).emit('user:joined', entry);
        io.to(roomId).emit('room:participants', getRoomList(roomId));

        ack?.({
          ok: true,
          selfSocketId: socket.id,
          peers: existingPeers,
          whiteboardState: meeting.whiteboardState,
          chatMessages: meeting.chatMessages,
          files: files.map(toPublicFile),
        });
      } catch (err) {
        console.error('[SYNCSPACE] room:join error:', err);
        ack?.({ ok: false, error: 'Failed to join room.' });
      }
    });

    socket.on('room:leave', () => {
      removeSocketFromRoom(io, socket);
    });

    // WebRTC signaling (strictly confined to the same room)
    socket.on('webrtc:offer', (payload: { targetSocketId?: string; sdp?: unknown }) => {
      const roomId = socket.data.roomId;
      if (!roomId || !payload?.targetSocketId || !payload?.sdp) return;
      if (!roomPresence.get(roomId)?.has(payload.targetSocketId)) return;
      io.to(payload.targetSocketId).emit('webrtc:offer', {
        fromSocketId: socket.id,
        fromUserId: socket.data.userId,
        fromUserName: socket.data.userName,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:answer', (payload: { targetSocketId?: string; sdp?: unknown }) => {
      const roomId = socket.data.roomId;
      if (!roomId || !payload?.targetSocketId || !payload?.sdp) return;
      if (!roomPresence.get(roomId)?.has(payload.targetSocketId)) return;
      io.to(payload.targetSocketId).emit('webrtc:answer', {
        fromSocketId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { targetSocketId?: string; candidate?: unknown }) => {
      const roomId = socket.data.roomId;
      if (!roomId || !payload?.targetSocketId || !payload?.candidate) return;
      if (!roomPresence.get(roomId)?.has(payload.targetSocketId)) return;
      io.to(payload.targetSocketId).emit('webrtc:ice-candidate', {
        fromSocketId: socket.id,
        candidate: payload.candidate,
      });
    });

    // Media & Screen sharing status
    socket.on('media:state', (payload: { audioEnabled?: boolean; videoEnabled?: boolean }) => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      const entry = roomPresence.get(roomId)?.get(socket.id);
      if (!entry) return;
      if (typeof payload?.audioEnabled === 'boolean') entry.audioEnabled = payload.audioEnabled;
      if (typeof payload?.videoEnabled === 'boolean') entry.videoEnabled = payload.videoEnabled;
      io.to(roomId).emit('room:participants', getRoomList(roomId));
    });

    socket.on('screen:status', (payload: { sharing?: boolean }) => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      const entry = roomPresence.get(roomId)?.get(socket.id);
      if (!entry) return;
      entry.screenSharing = Boolean(payload?.sharing);
      socket.to(roomId).emit('screen:status', {
        socketId: socket.id,
        userId: socket.data.userId,
        userName: socket.data.userName,
        sharing: entry.screenSharing,
      });
      io.to(roomId).emit('room:participants', getRoomList(roomId));
    });

    // Collaborative Whiteboard events (server-authoritative & idempotent)
    socket.on('whiteboard:item', async (payload: unknown) => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      const parsed = whiteboardItemSchema.safeParse(payload);
      if (!parsed.success) return;

      const item: WhiteboardItem = {
        ...parsed.data,
        authorId: socket.data.userId,
        authorName: socket.data.userName,
        createdAt: new Date().toISOString(),
      };
      const added = await repository.appendWhiteboardItem(roomId, item);
      if (added) {
        socket.to(roomId).emit('whiteboard:item', item);
      }
    });

    socket.on('whiteboard:undo', async () => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      const removedId = await repository.undoWhiteboardItem(roomId, socket.data.userId);
      if (removedId) {
        io.to(roomId).emit('whiteboard:undo', { id: removedId });
      }
    });

    socket.on('whiteboard:clear', async () => {
      const roomId = socket.data.roomId;
      if (!roomId) return;
      await repository.clearWhiteboard(roomId);
      io.to(roomId).emit('whiteboard:clear', { clearedBy: socket.data.userName });
    });

    // Live Meeting Chat (persisted per room)
    socket.on('chat:message', async (payload: unknown, ack?: (res: any) => void) => {
      const roomId = socket.data.roomId;
      if (!roomId) {
        ack?.({ ok: false, error: 'Not in a meeting room.' });
        return;
      }
      const parsed = chatMessageSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid message.' });
        return;
      }
      const message: ChatMessageItem = {
        id: parsed.data.id || crypto.randomUUID(),
        userId: socket.data.userId,
        userName: socket.data.userName,
        text: parsed.data.text,
        createdAt: new Date().toISOString(),
      };
      const added = await repository.appendChatMessage(roomId, message);
      if (added) {
        io.to(roomId).emit('chat:message', message);
      }
      ack?.({ ok: true, message });
    });

    socket.on('disconnect', () => {
      removeSocketFromRoom(io, socket);
    });
  });

  return io;
}
