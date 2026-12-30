import { useState } from 'react';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';

interface AdminLoginPageProps {
  onSignIn: () => Promise<void>;
  onGoToStudentLogin: () => void;
  errorMessage?: string | null;
}

export function AdminLoginPage({
  onSignIn,
  onGoToStudentLogin,
  errorMessage,
}: AdminLoginPageProps) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col bg-[#0F172A] text-[#E2E8F0]">
      <header className="px-6 sm:px-10 h-16 flex items-center justify-between border-b border-white/10">
        <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
          Alder Admin
        </span>
        <button
          type="button"
          onClick={onGoToStudentLogin}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Student login
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#1E293B] border border-white/10 rounded-xl p-8 sm:p-10">
          <div className="w-11 h-11 rounded-lg bg-white/10 text-white flex items-center justify-center mb-6">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>

          <p className="text-xs font-medium text-[#94A3B8] mb-1.5">Restricted Console</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-sm text-[#CBD5E1] leading-relaxed">
            Sign in with an authorized registrar administrator account to create or delete Student IDs, record attendance, and manage grades.
          </p>

          {errorMessage && (
            <div
              className="mt-5 p-3.5 rounded-lg bg-[#450A0A] border border-[#991B1B] text-sm text-[#FECACA]"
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
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium bg-white text-[#0F172A] rounded-lg hover:bg-[#F1F5F9] transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <LockKeyhole className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Verifying administrator...' : 'Sign in to Admin Console'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Role-verified access only</span>
            <button
              type="button"
              onClick={onGoToStudentLogin}
              className="text-white hover:underline font-medium cursor-pointer"
            >
              Student portal
            </button>
          </div>
        </div>
      </div>

      <footer className="px-6 sm:px-10 py-5 text-xs text-[#94A3B8] border-t border-white/10 flex items-center justify-between">
        <span>Alder Registrar · Admin Console</span>
        <span className="font-mono">/admin/login</span>
      </footer>
    </main>
  );
}
