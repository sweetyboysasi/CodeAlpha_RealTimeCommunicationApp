import React from 'react';
import { ArrowRight, Check, FileUp, Lock, MonitorUp, PenTool, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppRoute } from '../types';
import { ThemeToggle } from '../components/ThemeToggle';

interface LandingPageProps {
  navigate: (route: AppRoute) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_syncspace_studio_1798173701384.jpg';
const WHITEBOARD_IMAGE = '/src/assets/images/collab_whiteboard_view_1798173700958.jpg';
const SCREEN_IMAGE = '/src/assets/images/collab_screen_review_1798173702114.jpg';

export function LandingPage({ navigate }: LandingPageProps) {
  const { user } = useAuth();
  const [heroError, setHeroError] = React.useState(false);
  const [wbError, setWbError] = React.useState(false);
  const [screenError, setScreenError] = React.useState(false);

  const primaryAction = () => {
    navigate(user ? { page: 'dashboard' } : { page: 'register' });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            SYNCSPACE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                navigate(user ? { page: 'join' } : { page: 'login' });
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Join Room' : 'Sign in'}
            </a>
          </nav>

          <button
            type="button"
            onClick={primaryAction}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0F17]"
          >
            {user ? 'Open Dashboard' : 'Get Started'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-4">
                Connect. Communicate. Collaborate.
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white mb-6">
                Video rooms, live whiteboards, and shared files in one workspace.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                Host peer-to-peer WebRTC meetings with screen sharing, real-time drawing, and protected document exchange — backed by authenticated rooms and persistent storage.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{user ? 'Go to Dashboard' : 'Create Free Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(user ? { page: 'join' } : { page: 'login' })}
                  className="px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {user ? 'Join with Room ID' : 'Sign in to Workspace'}
                </button>
                <ThemeToggle />
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>WebRTC DTLS-SRTP</span>
                <span aria-hidden="true">·</span>
                <span>Socket.IO signaling</span>
                <span aria-hidden="true">·</span>
                <span>MongoDB &amp; Mongoose</span>
                <span aria-hidden="true">·</span>
                <span>Light &amp; dark themes</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
                {!heroError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Modern glass-walled SYNCSPACE collaboration studio ready for remote video sessions"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-slate-100 dark:bg-slate-900 text-slate-500">
                    <Video className="h-12 w-12 mb-3 text-blue-600" />
                    <p className="text-sm font-medium">Real-time collaboration studio</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <div className="max-w-7xl mx-auto px-6 py-20">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                Everything a working team needs during a live call
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Move from conversation to sketch to deliverable without juggling separate tabs or third-party upload links.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Feature 1: Video Calling */}
              <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">01. Multi-user Video Calling</span>
                    <Video className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
                    Peer-to-peer rooms with proper WebRTC signaling
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-6">
                    Generate unique meeting IDs, invite teammates, toggle camera and microphone tracks cleanly, and monitor peer connection states over Socket.IO offer/answer and ICE candidate exchange.
                  </p>
                </div>
                <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
                  {!screenError ? (
                    <img
                      src={SCREEN_IMAGE}
                      alt="Engineer reviewing shared architectural layouts across dual studio displays"
                      referrerPolicy="no-referrer"
                      onError={() => setScreenError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500">
                      <MonitorUp className="h-10 w-10 text-blue-600" />
                    </div>
                  )}
                </div>
              </div>

              {/* Feature 2: Collaborative Whiteboard */}
              <div className="lg:col-span-5 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">02. Live Whiteboard</span>
                    <PenTool className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
                    Draw, annotate, and align in real time
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                    Sketch with mouse or touch, place text notes, pick brush sizes and colors, undo strokes, and sync canvas updates across every participant instantly.
                  </p>
                </div>
                <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
                  {!wbError ? (
                    <img
                      src={WHITEBOARD_IMAGE}
                      alt="Designer drawing geometric wireframes with a stylus on a digital whiteboard"
                      referrerPolicy="no-referrer"
                      onError={() => setWbError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500">
                      <PenTool className="h-10 w-10 text-blue-600" />
                    </div>
                  )}
                </div>
              </div>

              {/* Feature 3: Screen Sharing */}
              <div className="lg:col-span-6 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">03. Screen Sharing</span>
                  <MonitorUp className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                  Seamless camera-to-screen track switching
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Share an entire display, application window, or browser tab using the Screen Capture API and WebRTC track replacement — automatically restoring your camera when stopped.
                </p>
              </div>

              {/* Feature 4: Secure File Sharing */}
              <div className="lg:col-span-6 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">04. Protected File Sharing</span>
                  <FileUp className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                  Validated uploads stored with room permissions
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Upload PDFs, images, spreadsheets, and slide decks inside any active meeting. Files are validated by type and size, saved with safe generated names, and broadcast live to participants.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="workflow" className="border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-6 py-20">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-10">
              Start collaborating in three steps
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  step: 'Step 01',
                  title: 'Create your account',
                  desc: 'Register with your name and email. Passwords are hashed on the server using bcrypt and protected with authenticated sessions.',
                },
                {
                  step: 'Step 02',
                  title: 'Launch or join a room',
                  desc: 'Generate a unique room code, optionally lock it with a meeting passcode, or enter an existing room ID from your dashboard.',
                },
                {
                  step: 'Step 03',
                  title: 'Meet, share, and sketch',
                  desc: 'Talk over WebRTC, share your screen, upload documents directly into the meeting sidebar, and co-draw on the shared board.',
                },
              ].map((item) => (
                <div key={item.step} className="pt-5 border-t border-slate-300 dark:border-slate-700">
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums mb-2">
                    {item.step}
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security Architecture */}
        <section id="security" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
          <div className="max-w-7xl mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 mb-3">
                <Lock className="h-4 w-4" />
                <span>Transport &amp; Access Security</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                Built around standard web security safeguards
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                SYNCSPACE relies on WebRTC DTLS-SRTP media encryption alongside HTTPS/WSS signaling in production, strict server-side validation, and authenticated room membership checks.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                'Bcrypt password and room passcode hashing',
                'JWT authentication with HttpOnly cookie & Bearer support',
                'Server-side Zod validation on REST APIs and Socket events',
                'Allowlisted file uploads with UUID disk naming',
                'Room membership checks on files and signaling messages',
                'Configurable STUN and TURN environment variables',
              ].map((line) => (
                <div
                  key={line}
                  className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17]"
                >
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="text-sm text-slate-700 dark:text-slate-200">{line}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <p className="font-medium text-slate-800 dark:text-slate-200">
            SYNCSPACE <span className="font-normal text-slate-500 dark:text-slate-400">· Connect. Communicate. Collaborate.</span>
          </p>
          <div className="flex items-center gap-6">
            <a href="/login" onClick={(e) => { e.preventDefault(); navigate({ page: 'login' }); }} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Sign in
            </a>
            <a href="/register" onClick={(e) => { e.preventDefault(); navigate({ page: 'register' }); }} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Register
            </a>
            <a href="/dashboard" onClick={(e) => { e.preventDefault(); navigate({ page: 'dashboard' }); }} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Dashboard
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
