import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  profileImage: string;
  themePreference: 'light' | 'dark';
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true },
    profileImage: { type: String, default: '' },
    themePreference: { type: String, enum: ['light', 'dark'], default: 'light' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
