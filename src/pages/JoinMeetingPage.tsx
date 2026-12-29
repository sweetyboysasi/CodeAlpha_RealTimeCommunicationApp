import React from 'react';
import { AlertCircle, ArrowRight, Loader2, Lock } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { AppRoute } from '../types';
import { normalizeRoomInput } from '../utils/format';

interface JoinMeetingPageProps {
  navigate: (route: AppRoute) => void;
  prefillRoomId?: string;
}

export function JoinMeetingPage({ navigate, prefillRoomId }: JoinMeetingPageProps) {
  const [roomInput, setRoomInput] = React.useState(prefillRoomId || '');
  const [passcode, setPasscode] = React.useState('');
  const [requiresPasscode, setRequiresPasscode] = React.useState(false);
  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const roomId = normalizeRoomInput(roomInput);
    if (roomId.length < 4) {
      setError('Please enter a valid room ID (for example: abc-defg-hij) or paste a room link.');
      return;
    }

    setSubmitting(true);
    try {
      const { meeting } = await api.joinMeeting({
        roomId,
        passcode: passcode.trim(),
      });
      navigate({ page: 'room', roomId: meeting.roomId });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.requiresPasscode) {
          setRequiresPasscode(true);
        }
        setError(err.message);
      } else {
        setError('Could not join the room. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceLayout
      currentPage="join"
      title="Join Meeting"
      subtitle="Enter a room ID or invitation URL to connect with participants."
      navigate={navigate}
    >
      <div className="max-w-xl">
        <div className="p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="join-room-id" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Room ID or link
              </label>
              <input
                id="join-room-id"
                type="text"
                required
                value={roomInput}
                onChange={(e) => {
                  setRoomInput(e.target.value);
                  setRequiresPasscode(false);
                  setError('');
                }}
                placeholder="abc-defg-hij"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {requiresPasscode && (
              <div>
                <label htmlFor="join-passcode" className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Room passcode</span>
                </label>
                <input
                  id="join-passcode"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter the passcode shared by the host"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{submitting ? 'Joining...' : 'Join Room'}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'create' })}
                className="h-11 px-5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Create a Room Instead
              </button>
            </div>
          </form>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
