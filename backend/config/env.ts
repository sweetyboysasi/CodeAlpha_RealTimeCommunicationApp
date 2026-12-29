import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ quiet: true });

export const DEFAULT_STUN_URL = 'stun:stun.l.google.com:19302';

const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

const DURATION_REGEX = /^\d+(ms|s|m|h|d|w|y)$/i;

const rawEnvSchema = z.object({
  PORT: z
    .string()
    .optional()
    .transform((v) => {
      const n = Number((v || '').trim() || '3000');
      return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : 3000;
    }),
  NODE_ENV: z
    .string()
    .optional()
    .transform((v) => {
      const cleaned = (v || '').trim().toLowerCase();
      return cleaned === 'production' || cleaned === 'test' ? cleaned : 'development';
    }),
  APP_URL: z
    .string()
    .optional()
    .transform((v) => (v || '').trim().replace(/\/+$/, '')),
  CORS_ORIGIN: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
  MONGODB_URI: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
  JWT_SECRET: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
  JWT_EXPIRES_IN: z
    .string()
    .optional()
    .transform((v) => {
      const cleaned = (v || '').trim();
      return DURATION_REGEX.test(cleaned) ? cleaned : '7d';
    }),
  MAX_UPLOAD_MB: z
    .string()
    .optional()
    .transform((v) => {
      const n = Number((v || '').trim() || '10');
      return Number.isFinite(n) && n > 0 && n <= 100 ? n : 10;
    }),
  UPLOAD_DIR: z
    .string()
    .optional()
    .transform((v) => (v || '').trim() || 'uploads'),
  STUN_SERVER_URLS: z
    .string()
    .optional()
    .transform((v) => {
      const cleaned = (v || '').trim() || DEFAULT_STUN_URL;
      const list = cleaned
        .split(',')
        .map((url) => url.trim())
        .filter((url) => /^stuns?:/i.test(url));
      return list.length > 0 ? list : [DEFAULT_STUN_URL];
    }),
  TURN_SERVER_URL: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
  TURN_USERNAME: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
  TURN_CREDENTIAL: z
    .string()
    .optional()
    .transform((v) => (v || '').trim()),
});

export interface AppEnv {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  APP_URL: string;
  CORS_ORIGIN: string;
  MONGODB_URI: string;
  MONGODB_DB_NAME: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  MAX_UPLOAD_BYTES: number;
  MAX_UPLOAD_MB: number;
  UPLOAD_DIR: string;
  STUN_SERVER_URLS: string[];
  TURN_SERVER_URL: string;
  TURN_USERNAME: string;
  TURN_CREDENTIAL: string;
  IS_PROD: boolean;
  USES_CUSTOM_JWT_SECRET: boolean;
}

export function parseEnvConfig(
  source: Record<string, string | undefined>,
  fallbackSecret: string = runtimeJwtFallback
): AppEnv {
  const parsed = rawEnvSchema.parse(source);
  const appUrl = parsed.APP_URL || `http://localhost:${parsed.PORT}`;
  const usesCustomJwt = Boolean(parsed.JWT_SECRET);

  return {
    PORT: parsed.PORT,
    NODE_ENV: parsed.NODE_ENV,
    APP_URL: appUrl,
    CORS_ORIGIN: parsed.CORS_ORIGIN,
    MONGODB_URI: parsed.MONGODB_URI,
    MONGODB_DB_NAME: 'syncspace',
    JWT_SECRET: usesCustomJwt ? parsed.JWT_SECRET : fallbackSecret,
    JWT_EXPIRES_IN: parsed.JWT_EXPIRES_IN,
    MAX_UPLOAD_BYTES: Math.floor(parsed.MAX_UPLOAD_MB * 1024 * 1024),
    MAX_UPLOAD_MB: parsed.MAX_UPLOAD_MB,
    UPLOAD_DIR: path.resolve(process.cwd(), parsed.UPLOAD_DIR),
    STUN_SERVER_URLS: parsed.STUN_SERVER_URLS,
    TURN_SERVER_URL: parsed.TURN_SERVER_URL,
    TURN_USERNAME: parsed.TURN_USERNAME,
    TURN_CREDENTIAL: parsed.TURN_CREDENTIAL,
    IS_PROD: parsed.NODE_ENV === 'production',
    USES_CUSTOM_JWT_SECRET: usesCustomJwt,
  };
}

export const env: AppEnv = parseEnvConfig(process.env);

if (!env.USES_CUSTOM_JWT_SECRET) {
  console.warn(
    '[SYNCSPACE] JWT_SECRET is not set. Using a temporary auto-generated 32-byte in-memory secret for this server process (active sessions reset on restart).'
  );
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export function getIceServers(config: Pick<AppEnv, 'STUN_SERVER_URLS' | 'TURN_SERVER_URL' | 'TURN_USERNAME' | 'TURN_CREDENTIAL'> = env): IceServerConfig[] {
  const servers: IceServerConfig[] = [];
  if (config.STUN_SERVER_URLS.length > 0) {
    servers.push({ urls: config.STUN_SERVER_URLS });
  }
  if (config.TURN_SERVER_URL) {
    const turn: IceServerConfig = { urls: config.TURN_SERVER_URL };
    if (config.TURN_USERNAME) turn.username = config.TURN_USERNAME;
    if (config.TURN_CREDENTIAL) turn.credential = config.TURN_CREDENTIAL;
    servers.push(turn);
  }
  return servers;
}

export function extractRequestHost(headers: {
  'x-forwarded-host'?: string | string[];
  host?: string;
}): string | undefined {
  const forwarded = headers['x-forwarded-host'];
  const firstForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const cleaned = firstForwarded?.split(',')[0]?.trim();
  return cleaned || headers.host?.trim() || undefined;
}

export function isAllowedOrigin(
  origin: string | undefined,
  requestHost?: string,
  options?: { isProd?: boolean; appUrl?: string; corsOrigin?: string }
): boolean {
  if (!origin) return true;
  const isProd = options?.isProd ?? env.IS_PROD;
  const appUrl = options?.appUrl ?? env.APP_URL;
  const corsOrigin = options?.corsOrigin ?? env.CORS_ORIGIN;

  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();

    // Always allow exact same-origin requests matching the request host (or proxy host)
    if (requestHost && originHost === requestHost.toLowerCase()) {
      return true;
    }

    // Allow exact APP_URL origin if configured
    if (appUrl) {
      try {
        if (parsedOrigin.origin === new URL(appUrl).origin) {
          return true;
        }
      } catch {
        // ignore invalid APP_URL
      }
    }

    // Allow explicit origins listed in CORS_ORIGIN (never honor wildcard '*')
    if (corsOrigin) {
      const allowedList = corsOrigin
        .split(',')
        .map((o) => o.trim())
        .filter((o) => Boolean(o) && o !== '*');
      if (allowedList.includes(parsedOrigin.origin)) {
        return true;
      }
    }

    // Allow loopback origins only in non-production development environments
    if (!isProd && (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://[redacted]')
    .replace(/(password|credential|secret|token)=[^\s&'"]+/gi, '$1=[redacted]');
}
