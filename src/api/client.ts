import {
  ChatMessage,
  IceServerConfig,
  Meeting,
  SharedFile,
  User,
  UserStats,
  WhiteboardItem,
} from '../types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  requiresPasscode?: boolean;

  constructor(message: string, status: number, requiresPasscode?: boolean) {
    super(message);
    this.status = status;
    this.requiresPasscode = requiresPasscode;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'SYNCSPACE');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status}).`,
      response.status,
      Boolean(data?.requiresPasscode)
    );
  }
  return data as T;
}

export const api = {
  health() {
    return request<{ ok: boolean; storage: string; maxUploadMb: number; turnConfigured: boolean }>('/api/health');
  },

  register(input: { name: string; email: string; password: string }) {
    return request<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }) {
    return request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  me() {
    return request<{ user: User; stats: UserStats }>('/api/auth/me');
  },

  updateProfile(input: { name?: string; profileImage?: string; themePreference?: 'light' | 'dark' }) {
    return request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  changePassword(input: { currentPassword: string; newPassword: string }) {
    return request<{ ok: boolean; message: string }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  iceConfig() {
    return request<{ iceServers: IceServerConfig[]; turnConfigured: boolean }>('/api/config/ice');
  },

  listMeetings() {
    return request<{ meetings: Meeting[] }>('/api/meetings');
  },

  createMeeting(input: { title: string; description?: string; isPrivate?: boolean; passcode?: string }) {
    return request<{ meeting: Meeting }>('/api/meetings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  joinMeeting(input: { roomId: string; passcode?: string }) {
    return request<{ meeting: Meeting }>('/api/meetings/join', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getMeeting(roomId: string) {
    return request<{
      meeting: Meeting;
      whiteboardState: WhiteboardItem[];
      chatMessages: ChatMessage[];
      files: SharedFile[];
    }>(`/api/meetings/${encodeURIComponent(roomId)}`);
  },

  endMeeting(roomId: string) {
    return request<{ meeting: Meeting }>(`/api/meetings/${encodeURIComponent(roomId)}/end`, {
      method: 'POST',
    });
  },

  listFiles(roomId: string) {
    return request<{ files: SharedFile[] }>(`/api/meetings/${encodeURIComponent(roomId)}/files`);
  },

  uploadFile(roomId: string, file: File): Promise<{ file: SharedFile }> {
    const form = new FormData();
    form.append('file', file);
    return request<{ file: SharedFile }>(`/api/meetings/${encodeURIComponent(roomId)}/files`, {
      method: 'POST',
      body: form,
    });
  },

  deleteFile(fileId: string) {
    return request<{ ok: boolean; id: string }>(`/api/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
    });
  },

  async downloadFile(file: SharedFile): Promise<void> {
    const headers = new Headers();
    headers.set('X-Requested-With', 'SYNCSPACE');
    if (memoryToken) {
      headers.set('Authorization', `Bearer ${memoryToken}`);
    }
    const response = await fetch(`/api/files/${encodeURIComponent(file.id)}/download`, {
      headers,
      credentials: 'include',
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new ApiError(data?.error || 'Download failed.', response.status);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
