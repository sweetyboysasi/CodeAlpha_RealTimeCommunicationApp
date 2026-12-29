import { AppRoute } from '../types';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function parseRoute(pathname: string, search = ''): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'landing' };
  if (clean === '/login') return { page: 'login' };
  if (clean === '/register') return { page: 'register' };
  if (clean === '/dashboard') return { page: 'dashboard' };
  if (clean === '/create') return { page: 'create' };
  if (clean === '/join') {
    const params = new URLSearchParams(search);
    return { page: 'join', prefillRoomId: params.get('room') || undefined };
  }
  if (clean === '/profile') return { page: 'profile' };
  const roomMatch = clean.match(/^\/room\/([a-zA-Z0-9_-]{4,32})$/);
  if (roomMatch) {
    return { page: 'room', roomId: roomMatch[1].toLowerCase() };
  }
  return { page: 'landing' };
}

export function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'landing':
      return '/';
    case 'login':
      return '/login';
    case 'register':
      return '/register';
    case 'dashboard':
      return '/dashboard';
    case 'create':
      return '/create';
    case 'join':
      return route.prefillRoomId ? `/join?room=${encodeURIComponent(route.prefillRoomId)}` : '/join';
    case 'room':
      return `/room/${encodeURIComponent(route.roomId)}`;
    case 'profile':
      return '/profile';
  }
}

export const AVATAR_PRESETS = [
  { id: 'preset:cobalt', label: 'Cobalt', gradient: 'from-blue-600 to-indigo-700' },
  { id: 'preset:slate', label: 'Graphite', gradient: 'from-slate-600 to-slate-800' },
  { id: 'preset:forest', label: 'Pine', gradient: 'from-emerald-600 to-teal-800' },
  { id: 'preset:amber', label: 'Ochre', gradient: 'from-amber-500 to-orange-700' },
  { id: 'preset:plum', label: 'Plum', gradient: 'from-fuchsia-700 to-slate-800' },
  { id: 'preset:steel', label: 'Steel', gradient: 'from-sky-600 to-slate-700' },
] as const;

export function getPresetGradient(profileImage: string): string | null {
  const preset = AVATAR_PRESETS.find((p) => p.id === profileImage);
  return preset ? preset.gradient : null;
}

export function normalizeRoomInput(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/room\/([a-zA-Z0-9_-]{4,32})/);
  if (urlMatch) return urlMatch[1].toLowerCase();
  return trimmed.toLowerCase().replace(/[^a-z0-9_-]/g, '');
}
