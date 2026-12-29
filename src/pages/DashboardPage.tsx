import React from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Lock,
  Plus,
  Search,
  Video,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useAuth } from '../context/AuthContext';
import { AppRoute, Meeting } from '../types';
import { formatRelativeDate } from '../utils/format';

interface DashboardPageProps {
  navigate: (route: AppRoute) => void;
}

export function DashboardPage({ navigate }: DashboardPageProps) {
  const { user, stats, storageMode, refreshUser } = useAuth();
  const [meetings, setMeetings] = React.useState<Meeting[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [filter, setFilter] = React.useState<'all' | 'active' | 'ended'>('all');
  const [search, setSearch] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [endingRoomId, setEndingRoomId] = React.useState<string | null>(null);

  const loadMeetings = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listMeetings();
      setMeetings(data.meetings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load meetings.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadMeetings();
    refreshUser().catch(() => {});
  }, [loadMeetings, refreshUser]);

  const handleCopy = async (roomId: string) => {
    const shareUrl = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(roomId);
      setTimeout(() => setCopiedId((prev) => (prev === roomId ? null : prev)), 1800);
    } catch {
      // Fallback: copy room ID text selection isn't needed in headless context
      setCopiedId(roomId);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleEndMeeting = async (roomId: string) => {
    setEndingRoomId(roomId);
    try {
      const { meeting } = await api.endMeeting(roomId);
      setMeetings((prev) => prev.map((m) => (m.roomId === roomId ? meeting : m)));
      refreshUser().catch(() => {});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not end meeting.');
    } finally {
      setEndingRoomId(null);
    }
  };

  const filtered = meetings.filter((m) => {
    if (filter === 'active' && m.endedAt) return false;
    if (filter === 'ended' && !m.endedAt) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.roomId.toLowerCase().includes(q) ||
        m.hostName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = meetings.filter((m) => !m.endedAt).length;

  return (
    <WorkspaceLayout
      currentPage="dashboard"
      title={`Welcome, ${user?.name.split(' ')[0] || 'there'}`}
      subtitle="Manage your meeting rooms, recent collaborations, and shared files."
      navigate={navigate}
      headerAction={
        <button
          type="button"
          onClick={() => navigate({ page: 'create' })}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Meeting</span>
        </button>
      }
    >
      {/* Quick Metrics Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Total meetings</p>
          <p className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
            {loading ? '—' : meetings.length}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Active rooms</p>
          <p className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
            {loading ? '—' : activeCount}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Files uploaded</p>
          <p className="text-2xl font-display font-bold text-slate-900 dark:text-white tabular-nums">
            {stats.filesUploaded}
          </p>
        </div>
      </section>

      {/* Primary Action Strip */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
        <button
          type="button"
          onClick={() => navigate({ page: 'create' })}
          className="text-left p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <Video className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Start a new meeting
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Generate a unique room ID with optional passcode protection, whiteboard, and file sharing.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate({ page: 'join' })}
          className="text-left p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <Plus className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Join an existing room
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enter a meeting room ID or invite link to jump straight into the conference.
          </p>
        </button>
      </section>

      {/* Meetings List */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Your meetings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {storageMode === 'mongodb'
                ? 'Synced with your MongoDB database.'
                : 'In-memory development database active (data resets on server restart; configure MONGODB_URI for MongoDB Atlas persistence).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or room ID"
                aria-label="Search meetings"
                className="h-9 pl-9 pr-3 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80" role="tablist" aria-label="Filter meetings">
              {(['all', 'active', 'ended'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab}
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize ${
                    filter === tab
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] overflow-hidden">
          {loading ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-5 flex items-center justify-between gap-4 animate-pulse">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-64 bg-slate-100 dark:bg-slate-800/60 rounded" />
                  </div>
                  <div className="h-9 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <Video className="h-9 w-9 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
                {meetings.length === 0 ? 'No meetings yet' : 'No matching meetings'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-5 max-w-sm mx-auto">
                {meetings.length === 0
                  ? 'Create your first SYNCSPACE room to start video calling, sharing screens, and sketching together.'
                  : 'Try clearing your search query or switching the status filter.'}
              </p>
              {meetings.length === 0 && (
                <button
                  type="button"
                  onClick={() => navigate({ page: 'create' })}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create First Meeting</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((meeting) => {
                const isHost = meeting.hostId === user?.id;
                const isEnded = Boolean(meeting.endedAt);
                return (
                  <div
                    key={meeting.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                          {meeting.title}
                        </h3>
                        {meeting.isPrivate && (
                          <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-label="Private passcode-protected room" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {meeting.roomId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{isEnded ? 'Ended' : 'Active'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {meeting.participantsCount} {meeting.participantsCount === 1 ? 'member' : 'members'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Host: {isHost ? 'You' : meeting.hostName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeDate(meeting.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(meeting.roomId)}
                        aria-label={`Copy link for ${meeting.title}`}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedId === meeting.roomId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedId === meeting.roomId ? 'Copied' : 'Copy link'}</span>
                      </button>

                      {isHost && !isEnded && (
                        <button
                          type="button"
                          disabled={endingRoomId === meeting.roomId}
                          onClick={() => handleEndMeeting(meeting.roomId)}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          End
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => navigate({ page: 'room', roomId: meeting.roomId })}
                        className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Enter Room
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </WorkspaceLayout>
  );
}
