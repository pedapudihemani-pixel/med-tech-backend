import { createPortal } from 'react-dom';
import { LogOut, X } from 'lucide-react';

interface Props {
  open: boolean;
  userName?: string;
  userEmail?: string;
  roleLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmLogoutModal({
  open,
  userName,
  userEmail,
  roleLabel,
  onCancel,
  onConfirm,
}: Props) {
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
      <div className="bg-white rounded-[6px] shadow-2xl max-w-sm w-full overflow-hidden animate-modal-pop border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[6px] bg-rose-50 text-rose-600 flex items-center justify-center">
              <LogOut className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">
              Confirm Sign Out
            </h3>
          </div>
          <button
            onClick={onCancel}
            className="p-1 rounded-[6px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-slate-600 leading-relaxed">
            Are you sure you want to log out of your{' '}
            <span className="font-semibold text-slate-900">
              {roleLabel || 'MED TECH'}
            </span>{' '}
            session?
          </p>
          {(userName || userEmail) && (
            <div className="px-3.5 py-2.5 rounded-[6px] bg-slate-50 border border-slate-200/70">
              {userName && (
                <div className="font-semibold text-slate-900">{userName}</div>
              )}
              {userEmail && <div className="text-slate-500">{userEmail}</div>}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold btn-press"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
          >
            <LogOut className="w-3.5 h-3.5" /> Yes, Sign Out
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
