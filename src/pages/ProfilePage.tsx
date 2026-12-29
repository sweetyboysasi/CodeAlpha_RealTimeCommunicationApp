import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, Upload } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { Avatar } from '../components/Avatar';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppRoute } from '../types';
import { AVATAR_PRESETS, formatRelativeDate } from '../utils/format';

interface ProfilePageProps {
  navigate: (route: AppRoute) => void;
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/webp', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function ProfilePage({ navigate }: ProfilePageProps) {
  const { user, updateProfile } = useAuth();
  const { theme } = useTheme();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [name, setName] = React.useState(user?.name || '');
  const [profileImage, setProfileImage] = React.useState(user?.profileImage || '');
  const [profileMsg, setProfileMsg] = React.useState('');
  const [profileErr, setProfileErr] = React.useState('');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [pwdMsg, setPwdMsg] = React.useState('');
  const [pwdErr, setPwdErr] = React.useState('');
  const [savingPwd, setSavingPwd] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      setName(user.name);
      setProfileImage(user.profileImage || '');
    }
  }, [user]);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErr('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setProfileErr('Please select a PNG, JPEG, or WebP image.');
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setProfileImage(dataUrl);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (name.trim().length < 2) {
      setProfileErr('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        name: name.trim(),
        profileImage,
        themePreference: theme,
      });
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileErr(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    setPwdMsg('');
    if (!currentPassword) {
      setPwdErr('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdErr('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg(res.message || 'Password updated.');
    } catch (err) {
      setPwdErr(err instanceof ApiError ? err.message : 'Could not update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <WorkspaceLayout
      currentPage="profile"
      title="Profile & Settings"
      subtitle="Update your display identity, avatar, and account password."
      navigate={navigate}
    >
      <div className="max-w-3xl space-y-6">
        <section className="p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
            Profile details
          </h2>

          {profileErr && (
            <div role="alert" className="mb-4 flex items-center gap-2 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{profileErr}</span>
            </div>
          )}
          {profileMsg && (
            <div role="status" className="mb-4 flex items-center gap-2 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{profileMsg}</span>
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <Avatar name={name || user?.name || 'User'} profileImage={profileImage} size="xl" />
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload image</span>
                  </button>
                  {profileImage && (
                    <button
                      type="button"
                      onClick={() => setProfileImage('')}
                      className="h-9 px-3 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      aria-label={`Use ${preset.label} avatar`}
                      onClick={() => setProfileImage(preset.id)}
                      className={`h-7 w-7 rounded-full bg-gradient-to-br ${preset.gradient} cursor-pointer transition-transform ${
                        profileImage === preset.id
                          ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-[#0F1520] scale-105'
                          : 'hover:scale-105'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Display name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Email address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Member since {user ? formatRelativeDate(user.createdAt) : '—'}
              </p>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </section>

        <section className="p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
            Change password
          </h2>

          {pwdErr && (
            <div role="alert" className="mb-4 flex items-center gap-2 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pwdErr}</span>
            </div>
          )}
          {pwdMsg && (
            <div role="status" className="mb-4 flex items-center gap-2 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pwdMsg}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSave} className="space-y-4">
            <div>
              <label htmlFor="pwd-current" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Current password
              </label>
              <input
                id="pwd-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pwd-new" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  New password
                </label>
                <input
                  id="pwd-new"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="pwd-confirm" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Confirm new password
                </label>
                <input
                  id="pwd-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingPwd}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceLayout>
  );
}
