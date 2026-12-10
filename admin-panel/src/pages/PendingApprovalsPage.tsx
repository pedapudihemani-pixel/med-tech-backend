import { useState } from 'react';
import { Check, CircleCheck, MapPin, Phone, X } from 'lucide-react';
import { AdminUser } from '../api/adminApi';
import { RoleBadge } from '../components/Badges';

interface Props {
  users: AdminUser[];
  loading: boolean;
  onApprove: (id: string, notes?: string) => void;
  onReject: (id: string, notes?: string) => void;
}

export function PendingApprovalsPage({
  users,
  loading,
  onApprove,
  onReject,
}: Props) {
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-slate-400">
        Loading pending approvals...
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-4">
          <CircleCheck className="w-7 h-7" />
        </div>
        <h3 className="text-base font-bold text-slate-900">All Caught Up!</h3>
        <p className="text-xs text-slate-500 mt-1">
          There are no pending buyer or vendor accounts waiting for approval.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {users.map((u, idx) => (
        <div
          key={u.id}
          style={{ ['--delay' as any]: `${idx * 60}ms` }}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-4 hover-lift animate-card-in"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-bold text-slate-900 text-base">{u.name}</h4>
                <p className="text-xs text-slate-500">{u.email}</p>
              </div>
              <RoleBadge role={u.role} />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-2">
              {u.role === 'buyer' ? (
                <>
                  <div>
                    <span className="text-slate-400">Hospital:</span>{' '}
                    <span className="font-bold text-slate-800">
                      {u.hospitalName || '-'}
                    </span>
                  </div>
                  <div className="flex gap-4">
                    <span>
                      <span className="text-slate-400">Reg No:</span>{' '}
                      <span className="font-semibold">
                        {u.hospitalRegNo || '-'}
                      </span>
                    </span>
                    <span>
                      <span className="text-slate-400">Beds:</span>{' '}
                      <span className="font-semibold">{u.bedCount ?? '-'}</span>
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-slate-400">Company:</span>{' '}
                    <span className="font-bold text-slate-800">
                      {u.companyName || '-'}
                    </span>
                  </div>
                  <div className="flex gap-4">
                    <span>
                      <span className="text-slate-400">Type:</span>{' '}
                      <span className="font-semibold">
                        {u.businessType || '-'}
                      </span>
                    </span>
                    <span>
                      <span className="text-slate-400">GSTIN:</span>{' '}
                      <span className="font-semibold">{u.gstin || '-'}</span>
                    </span>
                  </div>
                  {Array.isArray(u.certifications) &&
                    u.certifications.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {u.certifications.map((c) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded-md bg-teal-50 text-[#078F91] text-[11px] font-semibold"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                </>
              )}
              <div className="pt-1 flex flex-wrap gap-3 text-slate-500">
                {u.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {u.phone}
                  </span>
                )}
                {u.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {u.address}
                  </span>
                )}
              </div>
            </div>

            <input
              value={notesMap[u.id] || ''}
              onChange={(e) =>
                setNotesMap((prev) => ({ ...prev, [u.id]: e.target.value }))
              }
              placeholder="Optional verification note (e.g., NABH verified)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#078F91] outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
            <button
              onClick={() => onApprove(u.id, notesMap[u.id])}
              className="flex-1 py-2.5 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <Check className="w-4 h-4" /> Approve &amp; Verify
            </button>
            <button
              onClick={() => onReject(u.id, notesMap[u.id])}
              className="flex-1 py-2.5 rounded-[6px] bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <X className="w-4 h-4" /> Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
