import { Socket } from 'socket.io-client';
import { IceServerConfig } from '../types';

export interface PeerCallbacks {
  onRemoteStream: (socketId: string, stream: MediaStream) => void;
  onPeerStateChange: (socketId: string, state: RTCPeerConnectionState) => void;
  onPeerClosed: (socketId: string) => void;
}

export class WebRTCPeerManager {
  private peers = new Map<string, RTCPeerConnection>();
  private remoteStreams = new Map<string, MediaStream>();
  private pendingIce = new Map<string, RTCIceCandidateInit[]>();
  private iceServers: IceServerConfig[];
  private socket: Socket;
  private localStream: MediaStream | null = null;
  private screenTrack: MediaStreamTrack | null = null;
  private callbacks: PeerCallbacks;

  constructor(socket: Socket, iceServers: IceServerConfig[], callbacks: PeerCallbacks) {
    this.socket = socket;
    this.iceServers = iceServers;
    this.callbacks = callbacks;
  }

  setLocalStream(stream: MediaStream | null): void {
    this.localStream = stream;
    if (!stream) return;
    for (const [remoteSocketId, pc] of this.peers.entries()) {
      const senders = pc.getSenders();
      let addedNewTrack = false;
      for (const track of stream.getTracks()) {
        const outgoing = track.kind === 'video' && this.screenTrack ? this.screenTrack : track;
        const existing = senders.find((s) => s.track?.kind === track.kind);
        if (existing) {
          existing.replaceTrack(outgoing).catch(() => {});
        } else {
          pc.addTrack(outgoing, stream);
          addedNewTrack = true;
        }
      }
      if (addedNewTrack && pc.signalingState === 'stable') {
        this.createOffer(remoteSocketId).catch(() => {});
      }
    }
  }

  async replaceVideoTrack(nextTrack: MediaStreamTrack | null): Promise<void> {
    this.screenTrack = nextTrack;
    const cameraTrack = this.localStream?.getVideoTracks()[0] || null;
    const targetTrack = nextTrack || cameraTrack;

    for (const [remoteSocketId, pc] of this.peers.entries()) {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(targetTrack);
      } else if (targetTrack) {
        const stream = this.localStream || new MediaStream([targetTrack]);
        pc.addTrack(targetTrack, stream);
        if (pc.signalingState === 'stable') {
          this.createOffer(remoteSocketId).catch(() => {});
        }
      }
    }
  }

  private getOrCreatePeer(remoteSocketId: string): RTCPeerConnection {
    const existing = this.peers.get(remoteSocketId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peers.set(remoteSocketId, pc);

    const remoteStream = new MediaStream();
    this.remoteStreams.set(remoteSocketId, remoteStream);

    // Attach current local audio/video (preferring active screen track if sharing)
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        const outgoing = track.kind === 'video' && this.screenTrack ? this.screenTrack : track;
        pc.addTrack(outgoing, this.localStream);
      }
    } else if (this.screenTrack) {
      pc.addTrack(this.screenTrack, new MediaStream([this.screenTrack]));
    }

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((t) => {
          if (!remoteStream.getTracks().some((existingTrack) => existingTrack.id === t.id)) {
            remoteStream.addTrack(t);
          }
        });
      } else if (event.track) {
        if (!remoteStream.getTracks().some((existingTrack) => existingTrack.id === event.track.id)) {
          remoteStream.addTrack(event.track);
        }
      }
      this.callbacks.onRemoteStream(remoteSocketId, remoteStream);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc:ice-candidate', {
          targetSocketId: remoteSocketId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      this.callbacks.onPeerStateChange(remoteSocketId, pc.connectionState);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(remoteSocketId);
      }
    };

    return pc;
  }

  async createOffer(remoteSocketId: string): Promise<void> {
    const pc = this.getOrCreatePeer(remoteSocketId);
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    });
    await pc.setLocalDescription(offer);
    this.socket.emit('webrtc:offer', {
      targetSocketId: remoteSocketId,
      sdp: pc.localDescription,
    });
  }

  async handleOffer(remoteSocketId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.getOrCreatePeer(remoteSocketId);
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    await this.flushPendingIce(remoteSocketId, pc);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.socket.emit('webrtc:answer', {
      targetSocketId: remoteSocketId,
      sdp: pc.localDescription,
    });
  }

  async handleAnswer(remoteSocketId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers.get(remoteSocketId);
    if (!pc) return;
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    await this.flushPendingIce(remoteSocketId, pc);
  }

  async handleIceCandidate(remoteSocketId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const pc = this.peers.get(remoteSocketId);
    if (!pc || !pc.remoteDescription) {
      const queue = this.pendingIce.get(remoteSocketId) || [];
      queue.push(candidate);
      this.pendingIce.set(remoteSocketId, queue);
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore stale candidate
    }
  }

  private async flushPendingIce(remoteSocketId: string, pc: RTCPeerConnection): Promise<void> {
    const queue = this.pendingIce.get(remoteSocketId);
    if (!queue || queue.length === 0) return;
    this.pendingIce.delete(remoteSocketId);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale candidate
      }
    }
  }

  closePeer(remoteSocketId: string): void {
    const pc = this.peers.get(remoteSocketId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      this.peers.delete(remoteSocketId);
    }
    this.remoteStreams.delete(remoteSocketId);
    this.pendingIce.delete(remoteSocketId);
    this.callbacks.onPeerClosed(remoteSocketId);
  }

  closeAll(): void {
    for (const socketId of Array.from(this.peers.keys())) {
      this.closePeer(socketId);
    }
  }
}
