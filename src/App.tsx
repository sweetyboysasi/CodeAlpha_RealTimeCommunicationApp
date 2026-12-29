import React from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CreateMeetingPage } from './pages/CreateMeetingPage';
import { DashboardPage } from './pages/DashboardPage';
import { JoinMeetingPage } from './pages/JoinMeetingPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MeetingRoomPage } from './pages/MeetingRoomPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { AppRoute } from './types';
import { parseRoute, routeToPath } from './utils/format';

function AppRouter() {
  const { user, loading } = useAuth();
  const [route, setRoute] = React.useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.search)
  );
  const [pendingRoute, setPendingRoute] = React.useState<AppRoute | undefined>(undefined);

  const navigate = React.useCallback((next: AppRoute) => {
    const targetPath = routeToPath(next);
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  React.useEffect(() => {
    const onPop = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const isProtected =
    route.page === 'dashboard' ||
    route.page === 'create' ||
    route.page === 'join' ||
    route.page === 'room' ||
    route.page === 'profile';

  React.useEffect(() => {
    if (!loading && isProtected && !user) {
      setPendingRoute(route);
    }
  }, [loading, isProtected, user, route]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] text-slate-600 dark:text-slate-300 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading SYNCSPACE...</p>
      </div>
    );
  }

  if (isProtected && !user) {
    return <LoginPage navigate={navigate} redirectTo={route} />;
  }

  switch (route.page) {
    case 'landing':
      return <LandingPage navigate={navigate} />;
    case 'login':
      return user ? <DashboardPage navigate={navigate} /> : <LoginPage navigate={navigate} redirectTo={pendingRoute} />;
    case 'register':
      return user ? <DashboardPage navigate={navigate} /> : <RegisterPage navigate={navigate} />;
    case 'dashboard':
      return <DashboardPage navigate={navigate} />;
    case 'create':
      return <CreateMeetingPage navigate={navigate} />;
    case 'join':
      return <JoinMeetingPage navigate={navigate} prefillRoomId={route.prefillRoomId} />;
    case 'room':
      return <MeetingRoomPage roomId={route.roomId} navigate={navigate} />;
    case 'profile':
      return <ProfilePage navigate={navigate} />;
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
