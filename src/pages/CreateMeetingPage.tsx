import React from 'react';
import { AlertCircle, Loader2, Lock, Unlock } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { AppRoute } from '../types';

interface CreateMeetingPageProps {
  navigate: (route: AppRoute) => void;
}

export function CreateMeetingPage({ navigate }: CreateMeetingPageProps) {
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [isPrivate, setIsPrivate] = React.useState(false);
  const [passcode, setPasscode] = React.useState('');
  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Please enter a meeting title (at least 2 characters).');
      return;
    }
    if (isPrivate && passcode.trim().length < 4) {
      setError('Private meetings require a passcode of at least 4 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { meeting } = await api.createMeeting({
        title: title.trim(),
        description: description.trim(),
        isPrivate,
        passcode: isPrivate ? passcode.trim() : '',
      });
      navigate({ page: 'room', roomId: meeting.roomId });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create meeting room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceLayout
      currentPage="create"
      title="Create Meeting"
      subtitle="Launch a new SYNCSPACE room with a unique shareable ID."
      navigate={navigate}
    >
      <div className="max-w-2xl">
        <div className="p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="meeting-title" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Meeting title
              </label>
              <input
                id="meeting-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Architecture Sync"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="meeting-desc" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Agenda or notes <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="meeting-desc"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline topics, links, or decisions for the session."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200 mb-3">
                Room access
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsPrivate(false)}
                  aria-pressed={!isPrivate}
                  className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                    !isPrivate
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium text-sm text-slate-900 dark:text-white mb-1">
                    <Unlock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Standard room</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Any authenticated user with the room ID can join.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  aria-pressed={isPrivate}
                  className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                    isPrivate
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium text-sm text-slate-900 dark:text-white mb-1">
                    <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>Private room</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Requires a hashed passcode before joining or downloading files.
                  </p>
                </button>
              </div>
            </div>

            {isPrivate && (
              <div>
                <label htmlFor="meeting-passcode" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Meeting passcode
                </label>
                <input
                  id="meeting-passcode"
                  type="password"
                  required
                  minLength={4}
                  maxLength={64}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Creating room...' : 'Create and Enter Room'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'dashboard' })}
                className="h-11 px-5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
