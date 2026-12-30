import { useState } from 'react';
import { ArrowRight, UserRound } from 'lucide-react';
import { ASSET_IMAGES } from '../types/models';

interface StudentLoginPageProps {
  onSignIn: () => Promise<void>;
  onGoToAdminLogin: () => void;
  errorMessage?: string | null;
}

export function StudentLoginPage({
  onSignIn,
  onGoToAdminLogin,
  errorMessage,
}: StudentLoginPageProps) {
  const [loading, setLoading] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Architectural Image Panel */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen overflow-hidden bg-[#1E3A5F]">
        {!bannerFailed ? (
          <img
            src={ASSET_IMAGES.campusBanner}
            alt="Modern university library atrium with natural morning light"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-full object-cover object-center lg:h-screen"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E3A5F] to-[#334155]" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-0 left-0 right-0 p-8 lg:p-14 text-white">
          <p className="text-sm font-medium text-white/80 mb-2">Student Portal</p>
          <h1 className="text-3xl lg:text-4xl font-semibold leading-tight tracking-tight max-w-xl text-white">
            Your attendance, grades, and profile in one place.
          </h1>
          <p className="mt-4 text-sm lg:text-base text-white/80 max-w-lg leading-relaxed">
            Sign in with your assigned student account to view your personal dashboard, update contact details, and upload your profile photo.
          </p>
        </div>
      </div>

      {/* Right Student Sign-In Panel */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white">
        <div className="flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-[#0F172A] font-[var(--font-display)] whitespace-nowrap">
            Alder Registrar
          </span>
          <button
            type="button"
            onClick={onGoToAdminLogin}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin login
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="my-12 lg:my-0 max-w-sm w-full mx-auto">
          <p className="text-xs font-medium text-[#64748B] mb-2">Student Access</p>
          <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Student Sign In</h2>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            Use the verified Google account linked to your Student ID by the registrar administrator.
          </p>

          {errorMessage && (
            <div
              className="mt-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
              role="alert"
            >
              {errorMessage}
            </div>
          )}

          <div className="mt-8">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSubmit()}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
            >
              <UserRound className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-[#E4E7EC] text-xs text-[#64748B] leading-relaxed space-y-2">
            <p>
              Students only see their own dashboard, attendance, and grades, and can edit or delete their own profile picture and personal details.
            </p>
            <p>
              New Student IDs are created and deleted exclusively by an administrator.
            </p>
          </div>
        </div>

        <footer className="flex items-center justify-between text-xs text-[#64748B]">
          <span>Alder Registrar · Session 2026</span>
          <button
            type="button"
            onClick={onGoToAdminLogin}
            className="text-[#1E3A5F] hover:underline font-medium cursor-pointer"
          >
            Go to /admin/login
          </button>
        </footer>
      </div>
    </main>
  );
}
