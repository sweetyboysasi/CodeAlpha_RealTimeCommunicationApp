import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, isAllowedOrigin } from '../config/env';
import { PublicUser, repository, toPublicUser } from '../db/repository';

export const AUTH_COOKIE_NAME = 'syncspace_token';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
  authSource?: 'bearer' | 'cookie';
}

export function signAuthToken(user: { id: string; email: string }): string {
  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === 'object' && decoded !== null && typeof decoded.sub === 'string') {
      return decoded as AuthTokenPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(res: Response): void {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const pair of header.split(';')) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawVal = pair.slice(eqIndex + 1).trim();
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function extractTokenFromRequest(req: Request): { token: string | null; source: 'bearer' | 'cookie' | null } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), source: 'cookie' };
  }
  return { token: null, source: null };
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const { token, source } = extractTokenFromRequest(req);
  if (!token || !source) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  // CSRF check for cookie-authenticated mutations
  if (source === 'cookie' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    const origin = req.headers.origin;
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const host = forwardedHost || req.headers.host;
    const hasCustomHeader = req.headers['x-requested-with'] === 'SYNCSPACE';
    if (!hasCustomHeader && origin && !isAllowedOrigin(origin, host)) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const user = await repository.findUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }

  req.user = toPublicUser(user);
  req.authSource = source;
  next();
}
