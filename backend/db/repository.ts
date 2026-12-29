import crypto from 'crypto';
import { getStorageMode } from '../config/db';
import { ChatMessageItem, MeetingModel, WhiteboardItem } from '../models/Meeting';
import { SharedFileModel } from '../models/SharedFile';
import { UserModel } from '../models/User';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  profileImage: string;
  themePreference: 'light' | 'dark';
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  profileImage: string;
  themePreference: 'light' | 'dark';
  createdAt: string;
}

export interface MeetingRecord {
  id: string;
  roomId: string;
  title: string;
  description: string;
  hostId: string;
  hostName: string;
  isPrivate: boolean;
  passcodeHash: string;
  participants: string[];
  whiteboardState: WhiteboardItem[];
  chatMessages: ChatMessageItem[];
  createdAt: string;
  endedAt: string | null;
}

export interface PublicMeeting {
  id: string;
  roomId: string;
  title: string;
  description: string;
  hostId: string;
  hostName: string;
  isPrivate: boolean;
  participantsCount: number;
  participants: string[];
  createdAt: string;
  endedAt: string | null;
}

export interface SharedFileRecord {
  id: string;
  meetingId: string;
  roomId: string;
  uploadedBy: string;
  uploaderName: string;
  fileName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface PublicSharedFile {
  id: string;
  meetingId: string;
  roomId: string;
  uploadedBy: string;
  uploaderName: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
}

interface InMemoryDatabaseState {
  users: UserRecord[];
  meetings: MeetingRecord[];
  files: SharedFileRecord[];
}

// Clearly labelled development-only in-memory database fallback (used when MONGODB_URI is unset or unreachable).
// Data resets automatically whenever the server process restarts.
const inMemoryDb: InMemoryDatabaseState = {
  users: [],
  meetings: [],
  files: [],
};

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profileImage: user.profileImage || '',
    themePreference: user.themePreference || 'light',
    createdAt: user.createdAt,
  };
}

export function toPublicMeeting(meeting: MeetingRecord): PublicMeeting {
  return {
    id: meeting.id,
    roomId: meeting.roomId,
    title: meeting.title,
    description: meeting.description,
    hostId: meeting.hostId,
    hostName: meeting.hostName,
    isPrivate: meeting.isPrivate,
    participantsCount: meeting.participants.length,
    participants: meeting.participants,
    createdAt: meeting.createdAt,
    endedAt: meeting.endedAt,
  };
}

export function toPublicFile(file: SharedFileRecord): PublicSharedFile {
  return {
    id: file.id,
    meetingId: file.meetingId,
    roomId: file.roomId,
    uploadedBy: file.uploadedBy,
    uploaderName: file.uploaderName,
    fileName: file.fileName,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    uploadedAt: file.uploadedAt,
  };
}

function mapMongoUser(doc: any): UserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    profileImage: doc.profileImage || '',
    themePreference: doc.themePreference === 'dark' ? 'dark' : 'light',
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function mapMongoMeeting(doc: any): MeetingRecord {
  return {
    id: String(doc._id),
    roomId: doc.roomId,
    title: doc.title,
    description: doc.description || '',
    hostId: String(doc.hostId),
    hostName: doc.hostName || 'Host',
    isPrivate: Boolean(doc.isPrivate),
    passcodeHash: doc.passcodeHash || '',
    participants: Array.isArray(doc.participants) ? doc.participants.map(String) : [],
    whiteboardState: Array.isArray(doc.whiteboardState) ? doc.whiteboardState : [],
    chatMessages: Array.isArray(doc.chatMessages) ? doc.chatMessages : [],
    createdAt: new Date(doc.createdAt).toISOString(),
    endedAt: doc.endedAt ? new Date(doc.endedAt).toISOString() : null,
  };
}

function mapMongoFile(doc: any): SharedFileRecord {
  return {
    id: String(doc._id),
    meetingId: String(doc.meetingId),
    roomId: doc.roomId,
    uploadedBy: String(doc.uploadedBy),
    uploaderName: doc.uploaderName,
    fileName: doc.fileName,
    storedName: doc.storedName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    uploadedAt: new Date(doc.uploadedAt).toISOString(),
  };
}

export const repository = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const db = inMemoryDb;
    return db.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!/^[a-fA-F0-9]{24}$/.test(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const db = inMemoryDb;
    return db.users.find((u) => u.id === id) || null;
  },

  async createUser(input: { name: string; email: string; passwordHash: string }): Promise<UserRecord> {
    const normalized = input.email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.create({
        name: input.name.trim(),
        email: normalized,
        passwordHash: input.passwordHash,
        profileImage: '',
        themePreference: 'light',
      });
      return mapMongoUser(doc.toObject());
    }
    const db = inMemoryDb;
    const record: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email: normalized,
      passwordHash: input.passwordHash,
      profileImage: '',
      themePreference: 'light',
      createdAt: new Date().toISOString(),
    };
    db.users.push(record);
    return record;
  },

  async updateUser(
    id: string,
    updates: Partial<Pick<UserRecord, 'name' | 'profileImage' | 'themePreference' | 'passwordHash'>>
  ): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!/^[a-fA-F0-9]{24}$/.test(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const db = inMemoryDb;
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...updates };
    return db.users[idx];
  },

  async createMeeting(input: {
    roomId: string;
    title: string;
    description: string;
    hostId: string;
    hostName: string;
    isPrivate: boolean;
    passcodeHash: string;
  }): Promise<MeetingRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await MeetingModel.create({
        ...input,
        participants: [input.hostId],
        whiteboardState: [],
        chatMessages: [],
        endedAt: null,
      });
      return mapMongoMeeting(doc.toObject());
    }
    const db = inMemoryDb;
    const record: MeetingRecord = {
      id: crypto.randomUUID(),
      ...input,
      participants: [input.hostId],
      whiteboardState: [],
      chatMessages: [],
      createdAt: new Date().toISOString(),
      endedAt: null,
    };
    db.meetings.unshift(record);
    return record;
  },

  async findMeetingByRoomId(roomId: string): Promise<MeetingRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await MeetingModel.findOne({ roomId }).lean();
      return doc ? mapMongoMeeting(doc) : null;
    }
    const db = inMemoryDb;
    return db.meetings.find((m) => m.roomId === roomId) || null;
  },

  async listMeetingsForUser(userId: string): Promise<MeetingRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await MeetingModel.find({
        $or: [{ hostId: userId }, { participants: userId }],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      return docs.map(mapMongoMeeting);
    }
    const db = inMemoryDb;
    return db.meetings
      .filter((m) => m.hostId === userId || m.participants.includes(userId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);
  },

  async addParticipantToMeeting(roomId: string, userId: string): Promise<MeetingRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await MeetingModel.findOneAndUpdate(
        { roomId },
        { $addToSet: { participants: userId } },
        { new: true }
      ).lean();
      return doc ? mapMongoMeeting(doc) : null;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return null;
    if (!meeting.participants.includes(userId)) {
      meeting.participants.push(userId);
    }
    return meeting;
  },

  async endMeeting(roomId: string): Promise<MeetingRecord | null> {
    const endedAt = new Date();
    if (getStorageMode() === 'mongodb') {
      const doc = await MeetingModel.findOneAndUpdate(
        { roomId },
        { $set: { endedAt } },
        { new: true }
      ).lean();
      return doc ? mapMongoMeeting(doc) : null;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return null;
    meeting.endedAt = endedAt.toISOString();
    return meeting;
  },

  async appendWhiteboardItem(roomId: string, item: WhiteboardItem): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const existing = await MeetingModel.findOne({ roomId, 'whiteboardState.id': item.id }).lean();
      if (existing) return false;
      await MeetingModel.updateOne(
        { roomId },
        { $push: { whiteboardState: { $each: [item], $slice: -1000 } } }
      );
      return true;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return false;
    if (meeting.whiteboardState.some((entry) => entry.id === item.id)) {
      return false;
    }
    meeting.whiteboardState.push(item);
    if (meeting.whiteboardState.length > 1000) {
      meeting.whiteboardState = meeting.whiteboardState.slice(-1000);
    }
    return true;
  },

  async undoWhiteboardItem(roomId: string, userId: string): Promise<string | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await MeetingModel.findOne({ roomId }).lean();
      if (!doc) return null;
      const list: WhiteboardItem[] = Array.isArray((doc as any).whiteboardState)
        ? (doc as any).whiteboardState
        : [];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].authorId === userId || (doc as any).hostId === userId) {
          const removedId = list[i].id;
          list.splice(i, 1);
          await MeetingModel.updateOne({ roomId }, { $set: { whiteboardState: list } });
          return removedId;
        }
      }
      return null;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return null;
    for (let i = meeting.whiteboardState.length - 1; i >= 0; i -= 1) {
      if (meeting.whiteboardState[i].authorId === userId || meeting.hostId === userId) {
        const [removed] = meeting.whiteboardState.splice(i, 1);
        return removed.id;
      }
    }
    return null;
  },

  async clearWhiteboard(roomId: string): Promise<void> {
    if (getStorageMode() === 'mongodb') {
      await MeetingModel.updateOne({ roomId }, { $set: { whiteboardState: [] } });
      return;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return;
    meeting.whiteboardState = [];
  },

  async appendChatMessage(roomId: string, message: ChatMessageItem): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const existing = await MeetingModel.findOne({ roomId, 'chatMessages.id': message.id }).lean();
      if (existing) return false;
      await MeetingModel.updateOne(
        { roomId },
        { $push: { chatMessages: { $each: [message], $slice: -200 } } }
      );
      return true;
    }
    const db = inMemoryDb;
    const meeting = db.meetings.find((m) => m.roomId === roomId);
    if (!meeting) return false;
    if (meeting.chatMessages.some((m) => m.id === message.id)) return false;
    meeting.chatMessages.push(message);
    if (meeting.chatMessages.length > 200) {
      meeting.chatMessages = meeting.chatMessages.slice(-200);
    }
    return true;
  },

  async createSharedFile(input: {
    meetingId: string;
    roomId: string;
    uploadedBy: string;
    uploaderName: string;
    fileName: string;
    storedName: string;
    mimeType: string;
    fileSize: number;
  }): Promise<SharedFileRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await SharedFileModel.create(input);
      return mapMongoFile(doc.toObject());
    }
    const db = inMemoryDb;
    const record: SharedFileRecord = {
      id: crypto.randomUUID(),
      ...input,
      uploadedAt: new Date().toISOString(),
    };
    db.files.unshift(record);
    return record;
  },

  async listFilesByRoomId(roomId: string): Promise<SharedFileRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await SharedFileModel.find({ roomId }).sort({ uploadedAt: -1 }).lean();
      return docs.map(mapMongoFile);
    }
    const db = inMemoryDb;
    return db.files
      .filter((f) => f.roomId === roomId)
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  },

  async findFileById(fileId: string): Promise<SharedFileRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!/^[a-fA-F0-9]{24}$/.test(fileId)) return null;
      const doc = await SharedFileModel.findById(fileId).lean();
      return doc ? mapMongoFile(doc) : null;
    }
    const db = inMemoryDb;
    return db.files.find((f) => f.id === fileId) || null;
  },

  async countFilesForUser(userId: string): Promise<number> {
    if (getStorageMode() === 'mongodb') {
      return SharedFileModel.countDocuments({ uploadedBy: userId });
    }
    const db = inMemoryDb;
    return db.files.filter((f) => f.uploadedBy === userId).length;
  },

  async deleteFileById(fileId: string): Promise<SharedFileRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!/^[a-fA-F0-9]{24}$/.test(fileId)) return null;
      const doc = await SharedFileModel.findByIdAndDelete(fileId).lean();
      return doc ? mapMongoFile(doc) : null;
    }
    const db = inMemoryDb;
    const idx = db.files.findIndex((f) => f.id === fileId);
    if (idx === -1) return null;
    const [removed] = db.files.splice(idx, 1);
    return removed;
  },
};
