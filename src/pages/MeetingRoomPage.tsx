import React from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileUp,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PenTool,
  PhoneOff,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { api, ApiError, getAuthToken } from '../api/client';
import { Avatar } from '../components/Avatar';
import { ChatPanel } from '../components/ChatPanel';
import { FilesPanel } from '../components/FilesPanel';
import { ThemeToggle } from '../components/ThemeToggle';
import { VideoTile } from '../components/VideoTile';
import { WhiteboardPanel } from '../components/WhiteboardPanel';
import { useAuth } from '../context/AuthContext';
import {
  AppRoute,
  ChatMessage,
  Meeting,
  RoomParticipant,
  SharedFile,
  WhiteboardItem,
} from '../types';
import { WebRTCPeerManager } from '../webrtc/peerManager';

interface MeetingRoomPageProps {
  roomId: string;
  navigate: (route: AppRoute) => void;
}

type SideTab = 'participants' | 'files' | 'chat';

export function MeetingRoomPage({ roomId, navigate }: MeetingRoomPageProps) {
  const { user, maxUploadMb } = useAuth();

  const [meeting, setMeeting] = React.useState<Meeting | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState('');
  const [needsPasscode, setNeedsPasscode] = React.useState(false);
  const [passcodeInput, setPasscodeInput] = React.useState('');
  const [passcodeSubmitting, setPasscodeSubmitting] = React.useState(false);

  const [connectionStatus, setConnectionStatus] = React.useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [participants, setParticipants] = React.useState<RoomParticipant[]>([]);
  const [remoteStreams, setRemoteStreams] = React.useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = React.useState<Record<string, string>>({});
  const [whiteboardItems, setWhiteboardItems] = React.useState<WhiteboardItem[]>([]);
  const [files, setFiles] = React.useState<SharedFile[]>([]);
  const [chatMessages, setChatMessages] = React.useState<ChatMessage[]>([]);

  const [localStream, setLocalStream] = React.useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = React.useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = React.useState(true);
  const [videoEnabled, setVideoEnabled] = React.useState(true);
  const [mediaNotice, setMediaNotice] = React.useState('');

  const [stageMode, setStageMode] = React.useState<'video' | 'whiteboard'>('video');
  const [sideOpen, setSideOpen] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [sideTab, setSideTab] = React.useState<SideTab>('participants');
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [turnConfigured, setTurnConfigured] = React.useState(true);
  const [selfSocketId, setSelfSocketId] = React.useState('');

  const socketRef = React.useRef<Socket | null>(null);
  const peerManagerRef = React.useRef<WebRTCPeerManager | null>(null);
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const screenStreamRef = React.useRef<MediaStream | null>(null);
  const seenWhiteboardIdsRef = React.useRef<Set<string>>(new Set());

  const initRoom = React.useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setNeedsPasscode(false);
    try {
      const data = await api.getMeeting(roomId);
      setMeeting(data.meeting);
      setWhiteboardItems(data.whiteboardState);
      seenWhiteboardIdsRef.current = new Set(data.whiteboardState.map((i) => i.id));
      setChatMessages(data.chatMessages);
      setFiles(data.files);
    } catch (err) {
      if (err instanceof ApiError && err.requiresPasscode) {
        setNeedsPasscode(true);
        setLoadError(err.message);
      } else {
        setLoadError(err instanceof ApiError ? err.message : 'Unable to load meeting room.');
      }
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  React.useEffect(() => {
    initRoom();
  }, [initRoom]);

  // Capture local camera & microphone gracefully
  React.useEffect(() => {
    if (!meeting) return;
    let cancelled = false;

    async function setupMedia() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setVideoEnabled(false);
        setAudioEnabled(false);
        setMediaNotice('Camera and microphone APIs are unavailable in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
        peerManagerRef.current?.setLocalStream(stream);
      } catch {
        // Fallback: try audio-only if camera is unavailable
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (cancelled) {
            audioOnly.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          setVideoEnabled(false);
          setMediaNotice('Camera unavailable. Joined with microphone only.');
          peerManagerRef.current?.setLocalStream(audioOnly);
        } catch {
          setVideoEnabled(false);
          setAudioEnabled(false);
          setMediaNotice('Camera and microphone permissions were denied or unavailable. You can still use whiteboard, chat, and file sharing.');
        }
      }
    }

    setupMedia();

    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    };
  }, [meeting?.roomId]);

  // Socket.IO signaling + real-time sync
  React.useEffect(() => {
    if (!meeting || !user) return;
    const activeRoomId = meeting.roomId;
    let active = true;
    let socket: Socket | null = null;

    async function connectSocket() {
      let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
      try {
        const ice = await api.iceConfig();
        if (ice.iceServers.length > 0) iceServers = ice.iceServers as any;
        if (active) setTurnConfigured(ice.turnConfigured);
      } catch {
        // use default STUN server
      }

      if (!active) return;

      socket = io({
        withCredentials: true,
        auth: { token: getAuthToken() || '' },
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      const peerManager = new WebRTCPeerManager(socket, iceServers, {
        onRemoteStream: (sid, stream) => {
          setRemoteStreams((prev) => ({ ...prev, [sid]: stream }));
        },
        onPeerStateChange: (sid, state) => {
          setPeerStates((prev) => ({ ...prev, [sid]: state }));
        },
        onPeerClosed: (sid) => {
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[sid];
            return next;
          });
          setPeerStates((prev) => {
            const next = { ...prev };
            delete next[sid];
            return next;
          });
        },
      });
      peerManagerRef.current = peerManager;
      if (localStreamRef.current) {
        peerManager.setLocalStream(localStreamRef.current);
      }

      const joinRoomChannel = () => {
        socket?.emit(
          'room:join',
          { roomId: activeRoomId, audioEnabled, videoEnabled },
          (res: any) => {
            if (!res?.ok) {
              setLoadError(res?.error || 'Could not connect to meeting room.');
              setConnectionStatus('disconnected');
              return;
            }
            setSelfSocketId(res.selfSocketId || '');
            setConnectionStatus('connected');
            if (Array.isArray(res.whiteboardState)) {
              setWhiteboardItems(res.whiteboardState);
              seenWhiteboardIdsRef.current = new Set(res.whiteboardState.map((i: WhiteboardItem) => i.id));
            }
            if (Array.isArray(res.chatMessages)) {
              setChatMessages(res.chatMessages);
            }
            if (Array.isArray(res.files)) {
              setFiles(res.files);
            }
            // Initiate WebRTC offers to all peers already inside the room
            if (Array.isArray(res.peers)) {
              for (const peer of res.peers as RoomParticipant[]) {
                peerManager.createOffer(peer.socketId).catch(() => {});
              }
            }
          }
        );
      };

      socket.on('connect', joinRoomChannel);
      socket.on('disconnect', () => {
        if (active) setConnectionStatus('disconnected');
      });

      socket.on('room:participants', (list: RoomParticipant[]) => {
        setParticipants(list);
      });

      socket.on('user:left', ({ socketId }: { socketId: string }) => {
        peerManager.closePeer(socketId);
      });

      socket.on('webrtc:offer', ({ fromSocketId, sdp }: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        peerManager.handleOffer(fromSocketId, sdp).catch(() => {});
      });

      socket.on('webrtc:answer', ({ fromSocketId, sdp }: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        peerManager.handleAnswer(fromSocketId, sdp).catch(() => {});
      });

      socket.on('webrtc:ice-candidate', ({ fromSocketId, candidate }: { fromSocketId: string; candidate: RTCIceCandidateInit }) => {
        peerManager.handleIceCandidate(fromSocketId, candidate).catch(() => {});
      });

      socket.on('whiteboard:item', (item: WhiteboardItem) => {
        if (seenWhiteboardIdsRef.current.has(item.id)) return;
        seenWhiteboardIdsRef.current.add(item.id);
        setWhiteboardItems((prev) => [...prev, item]);
      });

      socket.on('whiteboard:undo', ({ id }: { id: string }) => {
        seenWhiteboardIdsRef.current.delete(id);
        setWhiteboardItems((prev) => prev.filter((item) => item.id !== id));
      });

      socket.on('whiteboard:clear', () => {
        seenWhiteboardIdsRef.current.clear();
        setWhiteboardItems([]);
      });

      socket.on('file:shared', (file: SharedFile) => {
        setFiles((prev) => (prev.some((f) => f.id === file.id) ? prev : [file, ...prev]));
      });

      socket.on('file:deleted', ({ id }: { id: string }) => {
        setFiles((prev) => prev.filter((f) => f.id !== id));
      });

      socket.on('chat:message', (msg: ChatMessage) => {
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      });
    }

    connectSocket();

    return () => {
      active = false;
      peerManagerRef.current?.closeAll();
      peerManagerRef.current = null;
      socket?.emit('room:leave');
      socket?.disconnect();
      socketRef.current = null;
    };
  }, [meeting?.roomId, user?.id]);

  const toggleAudio = () => {
    const next = !audioEnabled;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setAudioEnabled(next);
    socketRef.current?.emit('media:state', { audioEnabled: next, videoEnabled });
  };

  const toggleVideo = () => {
    const next = !videoEnabled;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setVideoEnabled(next);
    socketRef.current?.emit('media:state', { audioEnabled, videoEnabled: next });
  };

  const stopScreenShare = React.useCallback(async () => {
    const activeScreen = screenStreamRef.current;
    if (activeScreen) {
      activeScreen.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
    await peerManagerRef.current?.replaceVideoTrack(null);
    socketRef.current?.emit('screen:status', { sharing: false });
  }, []);

  const toggleScreenShare = async () => {
    if (screenStreamRef.current) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported by this browser.');
      return;
    }
    setMediaNotice('');
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const track = display.getVideoTracks()[0];
      if (!track) return;
      screenStreamRef.current = display;
      setScreenStream(display);
      await peerManagerRef.current?.replaceVideoTrack(track);
      socketRef.current?.emit('screen:status', { sharing: true });
      track.onended = () => {
        stopScreenShare().catch(() => {});
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setMediaNotice('Screen sharing permission was canceled.');
      } else {
        setMediaNotice('Could not start screen sharing. Verify browser permissions.');
      }
    }
  };

  const handleAddWhiteboardItem = (
    draft: Omit<WhiteboardItem, 'authorId' | 'authorName' | 'createdAt'>
  ) => {
    if (!user) return;
    const item: WhiteboardItem = {
      ...draft,
      authorId: user.id,
      authorName: user.name,
      createdAt: new Date().toISOString(),
    };
    seenWhiteboardIdsRef.current.add(item.id);
    setWhiteboardItems((prev) => [...prev, item]);
    socketRef.current?.emit('whiteboard:item', draft);
  };

  const handleWhiteboardUndo = () => {
    socketRef.current?.emit('whiteboard:undo');
  };

  const handleWhiteboardClear = () => {
    socketRef.current?.emit('whiteboard:clear');
  };

  const handleSendChat = (text: string) => {
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    socketRef.current?.emit('chat:message', { id, text });
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleLeave = () => {
    stopScreenShare().catch(() => {});
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    socketRef.current?.emit('room:leave');
    socketRef.current?.disconnect();
    navigate({ page: 'dashboard' });
  };

  const handleUnlockPrivateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    setPasscodeSubmitting(true);
    setLoadError('');
    try {
      await api.joinMeeting({ roomId, passcode: passcodeInput.trim() });
      await initRoom();
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Incorrect passcode.');
    } finally {
      setPasscodeSubmitting(false);
    }
  };

  const remoteParticipants = participants.filter((p) => p.socketId !== selfSocketId);
  const sharingParticipant = screenStream
    ? { userName: 'You' }
    : remoteParticipants.find((p) => p.screenSharing);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] text-slate-600 dark:text-slate-300 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <p className="text-sm">Joining meeting room...</p>
      </div>
    );
  }

  if (needsPasscode) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-md p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-sm font-semibold mb-2">
            <Lock className="h-4 w-4" />
            <span>Private Room</span>
          </div>
          <h1 className="font-display text-2xl font-bold mb-2">Enter passcode</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
            Room <span className="font-mono text-slate-900 dark:text-white">{roomId}</span> is protected.
          </p>
          {loadError && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {loadError}
            </div>
          )}
          <form onSubmit={handleUnlockPrivateRoom} className="space-y-4">
            <input
              type="password"
              required
              autoFocus
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Meeting passcode"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={passcodeSubmitting}
                className="flex-1 h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {passcodeSubmitting ? 'Verifying...' : 'Unlock and Join'}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'dashboard' })}
                className="h-11 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (loadError || !meeting || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-md p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] text-center">
          <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-3" />
          <h1 className="font-display text-xl font-bold mb-2">Could not open room</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            {loadError || 'Meeting room not found.'}
          </p>
          <button
            type="button"
            onClick={() => navigate({ page: 'dashboard' })}
            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const totalVideoTiles = 1 + remoteParticipants.length;
  const gridColsClass =
    totalVideoTiles === 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : totalVideoTiles === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : totalVideoTiles <= 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="h-screen flex flex-col bg-slate-100 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Room Top Bar */}
      <header className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white truncate">
            {meeting.title}
          </span>
          <button
            type="button"
            onClick={handleCopyInvite}
            aria-label="Copy meeting invite link"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <span>{meeting.roomId}</span>
            {copiedLink ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          </button>
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
            <span
              className={`h-2 w-2 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-500'
                  : connectionStatus === 'connecting'
                  ? 'bg-amber-500'
                  : 'bg-red-500'
              }`}
              aria-hidden="true"
            />
            <span className="capitalize">{connectionStatus}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {sharingParticipant && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600/10 text-blue-700 dark:text-blue-300 text-xs font-medium whitespace-nowrap">
              <MonitorUp className="h-3.5 w-3.5" />
              <span>{sharingParticipant.userName} sharing screen</span>
            </span>
          )}
          <ThemeToggle />
        </div>
      </header>

      {/* Notice Banner (permission / TURN hint) */}
      {(mediaNotice || !turnConfigured) && (
        <div className="px-4 py-1.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200 shrink-0">
          <span>
            {mediaNotice ||
              'STUN-only WebRTC mode active. Configure a TURN server for reliable calls across restrictive networks.'}
          </span>
          {mediaNotice && (
            <button
              type="button"
              onClick={() => setMediaNotice('')}
              aria-label="Dismiss notice"
              className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Stage + Side Panel */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <main className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col gap-3 overflow-hidden">
          {stageMode === 'whiteboard' ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3">
              <div className="flex-1 min-h-0">
                <WhiteboardPanel
                  items={whiteboardItems}
                  onAddItem={handleAddWhiteboardItem}
                  onUndo={handleWhiteboardUndo}
                  onClear={handleWhiteboardClear}
                />
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 shrink-0">
                <div className="w-44 shrink-0">
                  <VideoTile
                    name={user.name}
                    profileImage={user.profileImage}
                    stream={screenStream || localStream}
                    isLocal
                    audioEnabled={audioEnabled}
                    videoEnabled={videoEnabled}
                    screenSharing={Boolean(screenStream)}
                    compact
                  />
                </div>
                {remoteParticipants.map((peer) => (
                  <div key={peer.socketId} className="w-44 shrink-0">
                    <VideoTile
                      name={peer.userName}
                      profileImage={peer.profileImage}
                      stream={remoteStreams[peer.socketId] || null}
                      audioEnabled={peer.audioEnabled}
                      videoEnabled={peer.videoEnabled}
                      screenSharing={peer.screenSharing}
                      connectionState={peerStates[peer.socketId]}
                      compact
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className={`flex-1 min-h-0 grid ${gridColsClass} gap-3 overflow-y-auto content-center`}>
              <VideoTile
                name={user.name}
                profileImage={user.profileImage}
                stream={screenStream || localStream}
                isLocal
                audioEnabled={audioEnabled}
                videoEnabled={videoEnabled}
                screenSharing={Boolean(screenStream)}
              />
              {remoteParticipants.map((peer) => (
                <VideoTile
                  key={peer.socketId}
                  name={peer.userName}
                  profileImage={peer.profileImage}
                  stream={remoteStreams[peer.socketId] || null}
                  audioEnabled={peer.audioEnabled}
                  videoEnabled={peer.videoEnabled}
                  screenSharing={peer.screenSharing}
                  connectionState={peerStates[peer.socketId]}
                />
              ))}
            </div>
          )}
        </main>

        {/* Side Collaboration Drawer */}
        {sideOpen && (
          <>
            <div
              className="fixed inset-x-0 top-14 bottom-16 bg-slate-950/50 z-30 md:hidden"
              onClick={() => setSideOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed top-14 bottom-16 right-0 z-40 w-80 max-w-[90vw] shadow-2xl md:static md:inset-auto md:z-auto md:shadow-none lg:w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] flex flex-col shrink-0">
            <div className="h-12 px-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1 shrink-0">
              <div className="flex items-center gap-1" role="tablist" aria-label="Room panel tabs">
                {(
                  [
                    { id: 'participants', label: `People (${Math.max(1, participants.length)})` },
                    { id: 'files', label: `Files (${files.length})` },
                    { id: 'chat', label: 'Chat' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={sideTab === tab.id}
                    onClick={() => setSideTab(tab.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      sideTab === tab.id
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSideOpen(false)}
                aria-label="Close side panel"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              {sideTab === 'participants' && (
                <div className="h-full overflow-y-auto p-3 space-y-2">
                  {(participants.length > 0
                    ? participants
                    : [
                        {
                          socketId: 'self',
                          userId: user.id,
                          userName: user.name,
                          profileImage: user.profileImage,
                          audioEnabled,
                          videoEnabled,
                          screenSharing: Boolean(screenStream),
                          joinedAt: new Date().toISOString(),
                        },
                      ]
                  ).map((p) => {
                    const isSelf = p.socketId === selfSocketId || p.socketId === 'self';
                    return (
                      <div
                        key={p.socketId}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={p.userName} profileImage={p.profileImage} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {isSelf ? `${p.userName} (You)` : p.userName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {p.userId === meeting.hostId ? 'Host' : 'Participant'}
                              {p.screenSharing ? ' · Sharing screen' : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
                          {p.audioEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5 text-red-500" />}
                          {p.videoEnabled ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5 text-red-500" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {sideTab === 'files' && (
                <FilesPanel
                  roomId={meeting.roomId}
                  files={files}
                  currentUserId={user.id}
                  isHost={meeting.hostId === user.id}
                  maxUploadMb={maxUploadMb}
                  onFileAdded={(f) => setFiles((prev) => (prev.some((x) => x.id === f.id) ? prev : [f, ...prev]))}
                  onFileDeleted={(id) => setFiles((prev) => prev.filter((x) => x.id !== id))}
                />
              )}

              {sideTab === 'chat' && (
                <ChatPanel
                  messages={chatMessages}
                  currentUserId={user.id}
                  onSend={handleSendChat}
                />
              )}
            </div>
            </aside>
          </>
        )}
      </div>

      {/* Bottom Meeting Control Bar */}
      <footer className="h-16 px-2.5 sm:px-6 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
          <span>{meeting.roomId}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto">
          <button
            type="button"
            onClick={toggleAudio}
            aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              audioEnabled
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            {audioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            <span className="hidden sm:inline">{audioEnabled ? 'Mute' : 'Unmute'}</span>
          </button>

          <button
            type="button"
            onClick={toggleVideo}
            aria-label={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              videoEnabled
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            {videoEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            <span className="hidden sm:inline">{videoEnabled ? 'Stop Video' : 'Start Video'}</span>
          </button>

          <button
            type="button"
            onClick={toggleScreenShare}
            aria-label={screenStream ? 'Stop screen sharing' : 'Share screen'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              screenStream
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {screenStream ? <MonitorOff className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
            <span className="hidden sm:inline">{screenStream ? 'Stop Share' : 'Share Screen'}</span>
          </button>

          <button
            type="button"
            onClick={() => setStageMode((m) => (m === 'whiteboard' ? 'video' : 'whiteboard'))}
            aria-label={stageMode === 'whiteboard' ? 'Show video grid' : 'Open whiteboard'}
            aria-pressed={stageMode === 'whiteboard'}
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              stageMode === 'whiteboard'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <PenTool className="h-4 w-4" />
            <span className="hidden sm:inline">Whiteboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (sideOpen && sideTab === 'files') setSideOpen(false);
              else {
                setSideTab('files');
                setSideOpen(true);
              }
            }}
            aria-label="Toggle shared files panel"
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              sideOpen && sideTab === 'files'
                ? 'bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FileUp className="h-4 w-4" />
            <span className="hidden sm:inline">Files</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (sideOpen && sideTab === 'chat') setSideOpen(false);
              else {
                setSideTab('chat');
                setSideOpen(true);
              }
            }}
            aria-label="Toggle chat panel"
            className={`inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              sideOpen && sideTab === 'chat'
                ? 'bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (sideOpen && sideTab === 'participants') setSideOpen(false);
              else {
                setSideTab('participants');
                setSideOpen(true);
              }
            }}
            aria-label="Toggle participants list"
            className={`hidden sm:inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              sideOpen && sideTab === 'participants'
                ? 'bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="tabular-nums">{Math.max(1, participants.length)}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleLeave}
          aria-label="Leave meeting"
          className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <PhoneOff className="h-4 w-4" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </footer>
    </div>
  );
}
