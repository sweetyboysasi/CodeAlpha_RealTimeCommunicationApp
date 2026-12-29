export interface User {
  id: string;
  name: string;
  email: string;
  profileImage: string;
  themePreference: 'light' | 'dark';
  createdAt: string;
}

export interface UserStats {
  totalMeetings: number;
  activeMeetings: number;
  filesUploaded: number;
}

export interface Meeting {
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

export interface SharedFile {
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

export interface WhiteboardPoint {
  x: number;
  y: number;
}

export interface WhiteboardItem {
  id: string;
  type: 'stroke' | 'text';
  tool?: 'pen' | 'eraser';
  color: string;
  size: number;
  points?: WhiteboardPoint[];
  text?: string;
  x?: number;
  y?: number;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface RoomParticipant {
  socketId: string;
  userId: string;
  userName: string;
  profileImage: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  joinedAt: string;
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export type AppRoute =
  | { page: 'landing' }
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'dashboard' }
  | { page: 'create' }
  | { page: 'join'; prefillRoomId?: string }
  | { page: 'room'; roomId: string }
  | { page: 'profile' };
