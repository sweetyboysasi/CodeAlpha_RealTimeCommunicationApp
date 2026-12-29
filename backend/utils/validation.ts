import path from 'path';
import { z } from 'zod';

export const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.txt',
  '.csv',
  '.md',
  '.json',
  '.zip',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
]);

export const ROOM_ID_REGEX = /^[a-z0-9]{3,6}-[a-z0-9]{3,6}-[a-z0-9]{3,6}$|^[a-zA-Z0-9_-]{6,32}$/;

export function isValidAvatarValue(val: string): boolean {
  if (val === '') return true;
  if (val.startsWith('preset:')) {
    return /^preset:[a-z0-9-]{1,24}$/.test(val);
  }
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) {
    return val.length <= 450_000;
  }
  return false;
}

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name must be 80 characters or fewer.'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80).optional(),
  profileImage: z
    .string()
    .refine(isValidAvatarValue, 'Invalid profile image. Use a PNG/JPEG/WebP image under 300 KB or a preset.')
    .optional(),
  themePreference: z.enum(['light', 'dark']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(2, 'Meeting title must be at least 2 characters.').max(120),
  description: z.string().trim().max(500).optional().default(''),
  isPrivate: z.boolean().optional().default(false),
  passcode: z.string().trim().max(64).optional().default(''),
});

export const joinMeetingSchema = z.object({
  roomId: z.string().trim().min(4, 'Room ID is required.').max(32),
  passcode: z.string().trim().max(64).optional().default(''),
});

export const whiteboardItemSchema = z.object({
  id: z.string().trim().min(4).max(80),
  type: z.enum(['stroke', 'text']),
  tool: z.enum(['pen', 'eraser']).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Invalid color value.'),
  size: z.number().finite().min(1).max(48),
  points: z
    .array(
      z.object({
        x: z.number().finite().min(0).max(1),
        y: z.number().finite().min(0).max(1),
      })
    )
    .max(2000)
    .optional(),
  text: z.string().trim().max(240).optional(),
  x: z.number().finite().min(0).max(1).optional(),
  y: z.number().finite().min(0).max(1).optional(),
});

export const chatMessageSchema = z.object({
  id: z.string().trim().min(4).max(80).optional(),
  text: z.string().trim().min(1, 'Message cannot be empty.').max(1000, 'Message is too long.'),
});

export function normalizeRoomId(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export function isValidRoomId(roomId: string): boolean {
  return ROOM_ID_REGEX.test(roomId);
}

export function sanitizeDisplayFileName(original: string): string {
  const base = path.basename(original).replace(/[\r\n\0<>:"/\\|?*]+/g, '_').trim();
  const safe = base.length > 0 ? base : 'shared_file';
  return safe.length > 180 ? safe.slice(0, 180) : safe;
}

export function isAllowedUploadFile(originalName: string, mimeType: string): boolean {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return false;
  if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) return false;
  return true;
}

export function resolveConfinedPath(baseDir: string, storedName: string): string | null {
  if (!storedName || path.basename(storedName) !== storedName) {
    return null;
  }
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, storedName);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

export function extractZodError(err: z.ZodError): string {
  return err.issues[0]?.message || 'Invalid input.';
}
