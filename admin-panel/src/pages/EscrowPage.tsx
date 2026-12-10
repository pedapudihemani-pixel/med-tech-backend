import { FormEvent, useState } from 'react';
import { ArrowUpRight, IndianRupee, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { EscrowData, EscrowItem } from '../api/adminApi';
import { formatDate } from '../components/Badges';

interface Props {
  data: EscrowData | null;
  loading: boolean;
  onRelease: (
    orderId: string,
    payload: {
      amount: number;
      releaseReason: string;
      bankReferenceNumber: string;
    },
  ) => Promise<void>;
  onRefund: (orderId: string, reason: string) => Promise<void>;
}

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export function EscrowPage({ data, loading, onRelease, onRefund }: Props) {
  const [selected, setSelected] = useState<EscrowItem | null>(null);
  const [saving, setSaving] = useState(false);

  if (loading || !data) {
    return (
      <div className="py-20 text-center text-sm text-slate-400">
        Loading escrow balances &amp; settlements...
      </div>
    );
  }

  const { summary, items } = data;

  async function handleReleaseSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    try {
      await onRelease(selected.orderId, {
        amount: Number(fd.get('amount') || selected.totalAmount),
        bankReferenceNumber: String(fd.get('bankReferenceNumber') || ''),
        releaseReason: String(fd.get('releaseReason') || ''),
      });
      setSelected(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Platform GMV',
            value: fmtINR(summary.totalGmv),
            sub: 'All Purchase Orders',
            color: 'bg-slate-900 text-white',
          },
          {
            label: 'Held in Escrow',
            value: fmtINR(summary.escrowBalanceHeld),
            sub: 'Protected buyer funds',
            color: 'bg-[#078F91] text-white',
          },
          {
            label: 'Released to Vendors',
            value: fmtINR(summary.totalReleased),
            sub: 'Settled via NEFT/RTGS',
            color: 'bg-emerald-600 text-white',
          },
          {
            label: 'Refunded to Hospitals',
            value: fmtINR(summary.totalRefunded),
            sub: 'Cancelled / Disputed',
            color: 'bg-rose-500 text-white',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <div
                className={`w-8 h-8 rounded-xl ${card.color} flex items-center justify-center`}
              >
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-extrabold text-slate-900">
              {card.value}
            </div>
            <div className="mt-1 text-xs text-slate-500">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Settlements Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Escrow Settlement Ledger
            </h3>
            <p className="text-xs text-slate-400">
              Authorize milestone releases to vendors upon hospital delivery
              sign-off
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#078F91] bg-teal-50 px-3 py-1 rounded-full">
            <ShieldCheck className="w-4 h-4" /> Escrow Protected
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[900px]">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-3">Order</th>
                <th className="px-4 py-3">Buyer → Vendor</th>
                <th className="px-4 py-3">Order Value</th>
                <th className="px-4 py-3">Escrow Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-6 py-3 text-right">Settlement Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    No purchase orders in escrow ledger.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.orderId} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="font-bold text-slate-900">
                        {item.orderNumber}
                      </div>
                      <div className="text-slate-400">{item.productName}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800">
                        {item.hospitalName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        → {item.vendorName}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-slate-900">
                      {fmtINR(item.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.escrowStatus === 'released_to_vendor'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.escrowStatus === 'refunded'
                              ? 'bg-rose-50 text-rose-700'
                              : item.escrowStatus === 'escrow_held'
                                ? 'bg-cyan-50 text-cyan-800'
                                : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.escrowStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {formatDate(item.orderDate)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap space-x-1.5">
                      {item.escrowStatus !== 'released_to_vendor' && (
                        <button
                          onClick={() => setSelected(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" /> Release Funds
                        </button>
                      )}
                      {item.escrowStatus !== 'refunded' &&
                        item.escrowStatus !== 'released_to_vendor' && (
                          <button
                            onClick={() => {
                              const reason = prompt(
                                `Reason for refunding ${item.orderNumber}?`,
                                'Hospital dispute resolved',
                              );
                              if (reason) onRefund(item.orderId, reason);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Refund
                          </button>
                        )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Release Escrow Modal */}
      {selected && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-modal-pop">
            <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Release Escrow Settlement</h3>
                <p className="text-[11px] text-cyan-200">
                  {selected.orderNumber} · {selected.vendorName}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReleaseSubmit} className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Release Amount (INR)
                </label>
                <input
                  name="amount"
                  type="number"
                  required
                  defaultValue={selected.totalAmount}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#078F91]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Bank Reference Number (NEFT / RTGS)
                </label>
                <input
                  name="bankReferenceNumber"
                  required
                  defaultValue={`CMS-NEFT-${Date.now().toString().slice(-8)}`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#078F91]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Release Reason / Verification Note
                </label>
                <textarea
                  name="releaseReason"
                  rows={2}
                  defaultValue="Hospital confirmed delivery and signed inspection report."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#078F91]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {saving ? 'Releasing...' : 'Confirm & Release'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
