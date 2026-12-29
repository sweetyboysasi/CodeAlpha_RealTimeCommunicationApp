import React from 'react';
import { AlertCircle, Download, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { SharedFile } from '../types';
import { formatFileSize, formatTime } from '../utils/format';

interface FilesPanelProps {
  roomId: string;
  files: SharedFile[];
  currentUserId: string;
  isHost: boolean;
  maxUploadMb: number;
  onFileAdded: (file: SharedFile) => void;
  onFileDeleted: (fileId: string) => void;
}

export function FilesPanel({
  roomId,
  files,
  currentUserId,
  isHost,
  maxUploadMb,
  onFileAdded,
  onFileDeleted,
}: FilesPanelProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [status, setStatus] = React.useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setStatus('');

    if (file.size > maxUploadMb * 1024 * 1024) {
      setError(`File exceeds the ${maxUploadMb} MB limit.`);
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadFile(roomId, file);
      onFileAdded(res.file);
      setStatus(`Shared "${res.file.fileName}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file: SharedFile) => {
    setDownloadingId(file.id);
    setError('');
    try {
      await api.downloadFile(file);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (file: SharedFile) => {
    setError('');
    try {
      await api.deleteFile(file.id);
      onFileDeleted(file.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove file.');
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <input
          ref={inputRef}
          type="file"
          aria-label="Upload file to meeting"
          onChange={handleFileChange}
          className="hidden"
          accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.md,.json,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          <span>{uploading ? 'Uploading...' : 'Share a file'}</span>
        </button>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Max {maxUploadMb} MB · Images, PDF, TXT, CSV, Office, ZIP
        </p>

        {error && (
          <div role="alert" className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {status && (
          <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">
            {status}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {files.length === 0 ? (
          <div className="text-center py-10 px-4">
            <FileText className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No shared files</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Documents uploaded here appear live for everyone in the room.
            </p>
          </div>
        ) : (
          files.map((file) => {
            const canDelete = file.uploadedBy === currentUserId || isHost;
            return (
              <div
                key={file.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate" title={file.fileName}>
                    {file.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {formatFileSize(file.fileSize)} · {file.uploaderName} · {formatTime(file.uploadedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={downloadingId === file.id}
                    onClick={() => handleDownload(file)}
                    aria-label={`Download ${file.fileName}`}
                    className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {downloadingId === file.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(file)}
                      aria-label={`Remove ${file.fileName}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
