import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, TriangleAlert, X } from 'lucide-react';
import { AdminRequirement } from '../api/adminApi';
import { formatDate } from '../components/Badges';

interface Props {
  requirements: AdminRequirement[];
  loading: boolean;
  onCloseRfq: (id: string) => void | Promise<void>;
}

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export function RequirementsPage({ requirements, loading, onCloseRfq }: Props) {
  const [confirmTarget, setConfirmTarget] = useState<AdminRequirement | null>(null);
  const [closing, setClosing] = useState(false);

  async function handleConfirmClose() {
    if (!confirmTarget) return;
    setClosing(true);
    try {
      await onCloseRfq(confirmTarget.id);
      setConfirmTarget(null);
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="bg-white rounded-[6px] border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[900px]">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-6 py-3">RFQ / Requirement</th>
              <th className="px-4 py-3">Hospital Buyer</th>
              <th className="px-4 py-3">Qty &amp; Budget</th>
              <th className="px-4 py-3">Quotes</th>
              <th className="px-4 py-3">Target Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-6 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                  Loading hospital RFQs...
                </td>
              </tr>
            ) : requirements.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                  No hospital procurement requirements found.
                </td>
              </tr>
            ) : (
              requirements.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#078F91]">
                        {r.rfqNumber}
                      </span>
                      {r.isUrgent && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                          URGENT
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {r.title}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800">
                      {r.hospitalName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {r.buyerName} · {r.location}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-bold text-slate-900">
                      {fmtINR(r.targetBudget)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {r.quantity} {r.unit}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-800 font-bold">
                      {r.quotesCount} Quotes
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-500">
                    {formatDate(r.deliveryTargetDate)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                        r.status === 'open'
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.status === 'finalized'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {r.status === 'open' ? (
                      <button
                        onClick={() => setConfirmTarget(r)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-[6px] border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold btn-press"
                      >
                        <Ban className="w-3.5 h-3.5" /> Close RFQ
                      </button>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Confirm Close RFQ Dialog Box */}
      {confirmTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-md w-full overflow-hidden animate-modal-pop">
              <div className="px-5 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TriangleAlert className="w-4 h-4 text-[#E99A27]" />
                  <h3 className="font-bold text-sm">Close Hospital RFQ?</h3>
                </div>
                <button
                  onClick={() => setConfirmTarget(null)}
                  className="p-1 rounded-[6px] hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Are you sure you want to close this procurement requirement? Vendors will no longer be able to submit new quotations for it.
                </p>
                <div className="p-3.5 rounded-[6px] bg-[#EEF3F9] border border-slate-200 space-y-1">
                  <div className="font-extrabold text-[#102746]">
                    {confirmTarget.rfqNumber} · {confirmTarget.title}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {confirmTarget.hospitalName} · {confirmTarget.quantity}{' '}
                    {confirmTarget.unit} · Budget: {fmtINR(confirmTarget.targetBudget)}
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setConfirmTarget(null)}
                    disabled={closing}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold btn-press"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmClose}
                    disabled={closing}
                    className="px-4 py-2 rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center gap-1.5 btn-press"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {closing ? 'Closing...' : 'Yes, Close RFQ'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
