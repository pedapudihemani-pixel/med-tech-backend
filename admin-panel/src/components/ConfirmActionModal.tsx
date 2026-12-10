import { createPortal } from 'react-dom';
import { Trash2, TriangleAlert, UserX, X } from 'lucide-react';

interface Props {
  open: boolean;
  type: 'delete' | 'reject';
  userName?: string | null;
  userEmail?: string | null;
  userRole?: string | null;
  organization?: string | null;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (notes?: string) => void | Promise<void>;
}

export function ConfirmActionModal({
  open,
  type,
  userName,
  userEmail,
  userRole,
  organization,
  loading = false,
  onCancel,
  onConfirm,
}: Props) {
  if (!open) return null;

  const isDelete = type === 'delete';

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-modal-pop border border-slate-200/90">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isDelete
                  ? 'bg-rose-50 text-rose-600 border border-rose-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {isDelete ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <UserX className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {isDelete ? 'Confirm Account Deletion' : 'Confirm Account Rejection'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isDelete ? 'Irreversible database operation' : 'Account status change'}
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={loading}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <TriangleAlert
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                isDelete ? 'text-rose-500' : 'text-amber-600'
              }`}
            />
            <div className="space-y-1">
              <p className="font-bold text-slate-900 text-[13px]">
                {isDelete
                  ? 'Are you sure you want to delete this account?'
                  : 'Are you sure you want to reject this account?'}
              </p>
              <p className="text-slate-500 leading-relaxed">
                {isDelete
                  ? 'This will permanently remove the user credentials, access privileges, and all associated account records from MySQL database. This action cannot be undone.'
                  : 'The account verification status will be set to Rejected. The user will be blocked from institutional procurement actions.'}
              </p>
            </div>
          </div>

          {/* User Preview Box */}
          <div className="p-3.5 rounded-xl bg-slate-50/60 border border-slate-200/60 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Account Details
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900 text-[13px]">
                  {userName || 'User'}
                </div>
                <div className="text-slate-500 font-mono text-[11px]">
                  {userEmail || '—'}
                </div>
              </div>
              {userRole && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white border border-slate-200 text-slate-700 uppercase">
                  {userRole}
                </span>
              )}
            </div>
            {organization && (
              <div className="pt-1 text-[11px] text-slate-600 font-medium border-t border-slate-200/50">
                🏢 {organization}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm()}
            className={`px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-sm ${
              isDelete
                ? 'bg-rose-600 hover:bg-rose-700 focus:ring-2 focus:ring-rose-500/20'
                : 'bg-amber-600 hover:bg-amber-700 focus:ring-2 focus:ring-amber-500/20'
            } ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            {isDelete ? (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                {loading ? 'Deleting...' : 'Yes, Delete Account'}
              </>
            ) : (
              <>
                <UserX className="w-3.5 h-3.5" />
                {loading ? 'Rejecting...' : 'Yes, Reject Account'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
