import React from 'react';
import { MicOff, MonitorUp, VideoOff } from 'lucide-react';
import { Avatar } from './Avatar';

interface VideoTileProps {
  name: string;
  profileImage?: string;
  stream: MediaStream | null;
  muted?: boolean;
  isLocal?: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing?: boolean;
  connectionState?: string;
  compact?: boolean;
}

export function VideoTile({
  name,
  profileImage = '',
  stream,
  muted = false,
  isLocal = false,
  audioEnabled,
  videoEnabled,
  screenSharing = false,
  connectionState,
  compact = false,
}: VideoTileProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const hasLiveVideo = Boolean(
    stream && stream.getVideoTracks().some((t) => t.readyState === 'live') && (videoEnabled || screenSharing)
  );

  React.useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && el.srcObject !== stream) {
      el.srcObject = stream;
    } else if (!stream) {
      el.srcObject = null;
    }
  }, [stream, hasLiveVideo]);

  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-slate-900 border border-slate-700/70 flex items-center justify-center ${
        compact ? 'aspect-video min-h-[112px]' : 'w-full h-full min-h-[220px]'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted || isLocal}
        className={`w-full h-full ${screenSharing ? 'object-contain bg-black' : 'object-cover'} ${
          isLocal && !screenSharing ? '-scale-x-100' : ''
        } ${hasLiveVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900 text-slate-200">
          <Avatar name={name} profileImage={profileImage} size={compact ? 'md' : 'xl'} />
          {!compact && (
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <VideoOff className="h-3.5 w-3.5" />
              <span>Camera off</span>
            </p>
          )}
        </div>
      )}

      {/* Measured contrast scrim */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-medium text-white truncate">
            {isLocal ? `${name} (You)` : name}
          </span>
          {screenSharing && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-300 shrink-0">
              <MonitorUp className="h-3 w-3" />
              <span>Sharing</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-white">
          {!audioEnabled && (
            <span aria-label="Microphone muted" className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-red-600/90">
              <MicOff className="h-3.5 w-3.5" />
            </span>
          )}
          {!isLocal && connectionState && connectionState !== 'connected' && (
            <span className="text-[11px] text-slate-300 capitalize">{connectionState}</span>
          )}
        </div>
      </div>
    </div>
  );
}
