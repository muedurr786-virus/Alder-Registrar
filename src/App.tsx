import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AdminConsole } from './components/AdminConsole';
import { AdminLoginPage } from './components/AdminLoginPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudentLoginPage } from './components/StudentLoginPage';
import { StudentOnboarding } from './components/StudentOnboarding';
import { StudentPortal } from './components/StudentPortal';
import { checkIsAdmin, fetchStudentById, fetchStudentsForOwner } from './lib/dataService';
import { auth, getFriendlyFirestoreError, googleProvider } from './lib/firebase';
import type { StudentRecord } from './types/models';

type WorkspaceMode = 'student' | 'admin';

function readRouteMode(): WorkspaceMode {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return 'admin';
  return 'student';
}

function AppInner() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [studentProfile, setStudentProfile] = useState<StudentRecord | null>(null);
  const [mode, setMode] = useState<WorkspaceMode>(() => readRouteMode());
  const [loginPage, setLoginPage] = useState<WorkspaceMode>(() => readRouteMode());
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const navigate = useCallback((target: WorkspaceMode, path: string) => {
    setAuthError(null);
    setLoginPage(target);
    setMode(target);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const route = readRouteMode();
      setLoginPage(route);
      setMode(route);
      setAuthError(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadAccountState = useCallback(async (currentUser: User, preferredIntent?: WorkspaceMode) => {
    setLoadingProfile(true);
    setAuthError(null);
    try {
      const admin = await checkIsAdmin(currentUser.uid, currentUser.email, currentUser.emailVerified);
      setIsAdmin(admin);

      let profile = await fetchStudentById(currentUser.uid);
      if (!profile && currentUser.emailVerified) {
        const owned = await fetchStudentsForOwner(currentUser.uid);
        profile = owned[0] || null;
      }
      setStudentProfile(profile);

      const intent = preferredIntent ?? readRouteMode();

      if (intent === 'admin') {
        if (admin) {
          setMode('admin');
          if (!window.location.pathname.startsWith('/admin')) {
            window.history.replaceState({}, '', '/admin');
          }
        } else {
          // Non-admin attempted to sign in on the separate Admin Login page — sign them out cleanly so access stays strictly separate
          setMode('admin');
          setLoginPage('admin');
          setAuthError('Access denied. This account is not an authorized registrar administrator.');
        }
      } else {
        setMode('student');
        if (window.location.pathname.startsWith('/admin')) {
          window.history.replaceState({}, '', '/');
        }
      }
    } catch (err) {
      setAuthError(getFriendlyFirestoreError(err));
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        void loadAccountState(u);
      } else {
        setIsAdmin(false);
        setStudentProfile(null);
      }
    });
    return unsubscribe;
  }, [loadAccountState]);

  const handleSignIn = async (intent: WorkspaceMode) => {
    setAuthError(null);
    setLoginPage(intent);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await loadAccountState(result.user, intent);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(getFriendlyFirestoreError(err));
      }
    }
  };

  const handleSignOut = async (returnTo?: WorkspaceMode) => {
    const target = returnTo ?? mode;
    await signOut(auth);
    setAuthError(null);
    navigate(target, target === 'admin' ? '/admin/login' : '/login');
  };

  const handleRefreshProfile = async () => {
    if (!user) return;
    const profile = await fetchStudentById(user.uid);
    if (profile) {
      setStudentProfile(profile);
    } else {
      const owned = await fetchStudentsForOwner(user.uid);
      setStudentProfile(owned[0] || null);
    }
  };

  if (!authReady || (user && loadingProfile)) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center p-6 ${
          loginPage === 'admin' ? 'bg-[#0F172A] text-white' : 'bg-[#F8F9FB] text-[#0F172A]'
        }`}
      >
        <div className="text-center space-y-2">
          <p className="text-lg font-bold tracking-tight">
            {loginPage === 'admin' ? 'Alder Admin' : 'Alder Registrar'}
          </p>
          <p className={`text-sm ${loginPage === 'admin' ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}>
            Loading your portal...
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated: render two completely separate login pages
  if (!user) {
    if (loginPage === 'admin') {
      return (
        <AdminLoginPage
          onSignIn={() => handleSignIn('admin')}
          onGoToStudentLogin={() => navigate('student', '/login')}
          errorMessage={authError}
        />
      );
    }
    return (
      <StudentLoginPage
        onSignIn={() => handleSignIn('student')}
        onGoToAdminLogin={() => navigate('admin', '/admin/login')}
        errorMessage={authError}
      />
    );
  }

  // Authenticated non-admin attempting to open the separate Admin Login / Console route
  if (mode === 'admin' && !isAdmin) {
    return (
      <AdminLoginPage
        onSignIn={() => handleSignIn('admin')}
        onGoToStudentLogin={() => navigate('student', '/')}
        errorMessage={authError || 'Access denied. Only authorized registrar administrators may open the Admin Console.'}
      />
    );
  }

  if (mode === 'admin' && isAdmin) {
    return (
      <AdminConsole
        adminEmail={user.email || ''}
        adminName={user.displayName || 'Registrar Admin'}
        onSwitchToStudentView={() => navigate('student', '/')}
        onSignOut={() => handleSignOut('admin')}
      />
    );
  }

  if (!studentProfile) {
    return (
      <StudentOnboarding
        user={user}
        onComplete={handleRefreshProfile}
        onSignOut={() => handleSignOut('student')}
      />
    );
  }

  return (
    <StudentPortal
      student={studentProfile}
      isAdmin={isAdmin}
      onOpenAdmin={() => navigate('admin', '/admin')}
      onStudentUpdated={handleRefreshProfile}
      onSignOut={() => handleSignOut('student')}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
