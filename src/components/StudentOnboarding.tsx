import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, RefreshCw, ShieldAlert } from 'lucide-react';

interface StudentOnboardingProps {
  user: User;
  onComplete: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function StudentOnboarding({ user, onComplete, onSignOut }: StudentOnboardingProps) {
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onComplete();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex flex-col">
      <header className="bg-white border-b border-[#E4E7EC] px-6 py-4 flex items-center justify-between gap-8">
        <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          Alder Registrar
        </span>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sign out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-[#EFF6FF] text-[#1E3A5F] flex items-center justify-center mb-5">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
            No Student ID assigned yet
          </h1>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            Student IDs can only be created and deleted by a registrar administrator. Share the account details below with your administrator so they can create and link your student record.
          </p>

          <dl className="mt-6 space-y-3 border-t border-[#E4E7EC] pt-5">
            <div>
              <dt className="text-xs font-medium text-[#64748B]">Signed-in email</dt>
              <dd className="mt-0.5 text-sm text-[#0F172A] break-all">{user.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#64748B]">Account Auth UID</dt>
              <dd className="mt-1 flex items-center gap-2">
                <code className="flex-1 px-3 py-2 text-xs font-mono bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-[#0F172A] truncate">
                  {user.uid}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleRecheck()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
              {checking ? 'Checking...' : 'Check again'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
