import bcrypt from 'bcryptjs';
import { Response } from 'express';
import { repository, toPublicUser } from '../db/repository';
import {
  AuthenticatedRequest,
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth';
import {
  changePasswordSchema,
  extractZodError,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../utils/validation';

export async function registerUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const { name, email, password } = parsed.data;
    const existing = await repository.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await repository.createUser({ name, email, passwordHash });
    const publicUser = toPublicUser(created);
    const token = signAuthToken({ id: publicUser.id, email: publicUser.email });
    setAuthCookie(res, token);

    res.status(201).json({ user: publicUser, token });
  } catch (err) {
    console.error('[SYNCSPACE] register error:', err);
    res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
  }
}

export async function loginUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const { email, password } = parsed.data;
    const user = await repository.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = signAuthToken({ id: publicUser.id, email: publicUser.email });
    setAuthCookie(res, token);

    res.json({ user: publicUser, token });
  } catch (err) {
    console.error('[SYNCSPACE] login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
}

export async function logoutUser(_req: AuthenticatedRequest, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.json({ ok: true });
}

export async function getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const meetings = await repository.listMeetingsForUser(req.user.id);
  const filesUploaded = await repository.countFilesForUser(req.user.id);
  res.json({
    user: req.user,
    stats: {
      totalMeetings: meetings.length,
      activeMeetings: meetings.filter((m) => !m.endedAt).length,
      filesUploaded,
    },
  });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const updates: { name?: string; profileImage?: string; themePreference?: 'light' | 'dark' } = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.profileImage !== undefined) updates.profileImage = parsed.data.profileImage;
    if (parsed.data.themePreference !== undefined) updates.themePreference = parsed.data.themePreference;

    const updated = await repository.updateUser(req.user.id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error('[SYNCSPACE] updateProfile error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: extractZodError(parsed.error) });
      return;
    }

    const fullUser = await repository.findUserById(req.user.id);
    if (!fullUser) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const matches = await bcrypt.compare(parsed.data.currentPassword, fullUser.passwordHash);
    if (!matches) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await repository.updateUser(req.user.id, { passwordHash: nextHash });

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('[SYNCSPACE] changePassword error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
}
