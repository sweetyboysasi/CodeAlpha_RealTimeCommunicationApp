import mongoose, { Document, Schema } from 'mongoose';

export interface WhiteboardItem {
  id: string;
  type: 'stroke' | 'text';
  tool?: 'pen' | 'eraser';
  color: string;
  size: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
  x?: number;
  y?: number;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface IMeeting extends Document {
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
  createdAt: Date;
  endedAt: Date | null;
}

const WhiteboardItemSchema = new Schema<WhiteboardItem>(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['stroke', 'text'], required: true },
    tool: { type: String, enum: ['pen', 'eraser'] },
    color: { type: String, required: true },
    size: { type: Number, required: true },
    points: [{ x: Number, y: Number }],
    text: { type: String },
    x: { type: Number },
    y: { type: Number },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const ChatMessageSchema = new Schema<ChatMessageItem>(
  {
    id: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const MeetingSchema = new Schema<IMeeting>(
  {
    roomId: { type: String, required: true, unique: true, index: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 500 },
    hostId: { type: String, required: true, index: true },
    hostName: { type: String, required: true, trim: true },
    isPrivate: { type: Boolean, default: false },
    passcodeHash: { type: String, default: '' },
    participants: { type: [String], default: [] },
    whiteboardState: { type: [WhiteboardItemSchema], default: [] },
    chatMessages: { type: [ChatMessageSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
  },
  { versionKey: false }
);

export const MeetingModel = mongoose.models.Meeting || mongoose.model<IMeeting>('Meeting', MeetingSchema);
