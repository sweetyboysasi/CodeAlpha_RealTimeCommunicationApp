import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../api/client';
import { User, UserStats } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  stats: UserStats;
  loading: boolean;
  storageMode: string;
  maxUploadMb: number;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (input: { name?: string; profileImage?: string; themePreference?: 'light' | 'dark' }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY_STATS: UserStats = {
  totalMeetings: 0,
  activeMeetings: 0,
  filesUploaded: 0,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageMode] = useState('in-memory');
  const [maxUploadMb, setMaxUploadMb] = useState(10);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      setStats(data.stats);
    } catch {
      setUser(null);
      setStats(EMPTY_STATS);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const health = await api.health();
        if (active) {
          setStorageMode(health.storage);
          setMaxUploadMb(health.maxUploadMb);
        }
      } catch {
        // ignore transient health check error
      }
      try {
        const data = await api.me();
        if (active) {
          setUser(data.user);
          setStats(data.stats);
          if (data.user.themePreference === 'dark' || data.user.themePreference === 'light') {
            setTheme(data.user.themePreference);
          }
        }
      } catch {
        if (active) {
          setUser(null);
          setStats(EMPTY_STATS);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [setTheme]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.login({ email, password });
    setAuthToken(res.token);
    setUser(res.user);
    if (res.user.themePreference) setTheme(res.user.themePreference);
    await refreshUser().catch(() => {});
    return res.user;
  }, [refreshUser, setTheme]);

  const register = useCallback(async (name: string, email: string, password: string): Promise<User> => {
    const res = await api.register({ name, email, password });
    setAuthToken(res.token);
    setUser(res.user);
    setStats(EMPTY_STATS);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuthToken(null);
      setUser(null);
      setStats(EMPTY_STATS);
    }
  }, []);

  const updateProfile = useCallback(
    async (input: { name?: string; profileImage?: string; themePreference?: 'light' | 'dark' }): Promise<User> => {
      const res = await api.updateProfile(input);
      setUser(res.user);
      if (input.themePreference) setTheme(input.themePreference);
      return res.user;
    },
    [setTheme]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        loading,
        storageMode,
        maxUploadMb,
        refreshUser,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
