import mongoose, { Document, Schema } from 'mongoose';

export interface ISharedFile extends Document {
  meetingId: string;
  roomId: string;
  uploadedBy: string;
  uploaderName: string;
  fileName: string;
  storedName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: Date;
}

const SharedFileSchema = new Schema<ISharedFile>(
  {
    meetingId: { type: String, required: true, index: true },
    roomId: { type: String, required: true, index: true },
    uploadedBy: { type: String, required: true },
    uploaderName: { type: String, required: true },
    fileName: { type: String, required: true, maxlength: 240 },
    storedName: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const SharedFileModel =
  mongoose.models.SharedFile || mongoose.model<ISharedFile>('SharedFile', SharedFileSchema);
