import { useState } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  requireTypedText?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  requireTypedText,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [typed, setTyped] = useState('');

  if (!open) return null;

  const canConfirm = !requireTypedText || typed.trim() === requireTypedText;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h2 id="confirm-modal-title" className="text-lg font-semibold text-[#0F172A]">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => {
              setTyped('');
              onCancel();
            }}
            className="text-[#64748B] hover:text-[#0F172A] p-1 rounded-md focus-visible:outline-2 focus-visible:outline-[#1E3A5F] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#475569] leading-relaxed mb-5">{description}</p>

        {requireTypedText && (
          <div className="mb-5">
            <label htmlFor="confirm-typed-input" className="block text-xs font-medium text-[#334155] mb-1.5">
              Type <span className="font-mono font-semibold text-[#B91C1C]">{requireTypedText}</span> to confirm
            </label>
            <input
              id="confirm-typed-input"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTypedText}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#B91C1C] font-mono"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setTyped('');
              onCancel();
            }}
            className="px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm || busy}
            onClick={() => {
              onConfirm();
              setTyped('');
            }}
            className="px-4 py-2 text-sm font-medium bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
