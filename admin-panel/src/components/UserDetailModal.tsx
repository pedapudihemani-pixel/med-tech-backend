import { FormEvent, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { AdminUser } from '../api/adminApi';
import { formatDate, StatusBadge } from './Badges';

interface Props {
  user: AdminUser | null;
  onClose: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onSaveEdit: (id: string, payload: Record<string, unknown>) => Promise<void>;
}

export function UserDetailModal({
  user,
  onClose,
  onApprove,
  onReject,
  onSaveEdit,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const payload = Object.fromEntries(fd.entries());
    try {
      await onSaveEdit(user.id, payload);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden animate-modal-pop">
        <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">{user.name}</h3>
            <p className="text-[11px] text-cyan-200 uppercase tracking-wider">
              {user.role} · {user.id}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1 transition"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {editing ? (
          <form
            onSubmit={handleSubmit}
            className="p-6 space-y-3 text-xs max-h-[70vh] overflow-y-auto"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Full Name
                </label>
                <input
                  name="name"
                  defaultValue={user.name}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Phone
                </label>
                <input
                  name="phone"
                  defaultValue={user.phone || ''}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Address
              </label>
              <input
                name="address"
                defaultValue={user.address || ''}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>

            {user.role === 'buyer' && (
              <>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Hospital Name
                  </label>
                  <input
                    name="hospitalName"
                    defaultValue={user.hospitalName || ''}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Registration No.
                    </label>
                    <input
                      name="hospitalRegNo"
                      defaultValue={user.hospitalRegNo || ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Bed Count
                    </label>
                    <input
                      name="bedCount"
                      type="number"
                      defaultValue={user.bedCount ?? ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {user.role === 'vendor' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Company Name
                    </label>
                    <input
                      name="companyName"
                      defaultValue={user.companyName || ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Business Type
                    </label>
                    <input
                      name="businessType"
                      defaultValue={user.businessType || ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      GSTIN
                    </label>
                    <input
                      name="gstin"
                      defaultValue={user.gstin || ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Certifications (comma separated)
                    </label>
                    <input
                      name="certifications"
                      defaultValue={(user.certifications || []).join(', ')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                New Password (optional)
              </label>
              <input
                name="password"
                type="password"
                minLength={8}
                placeholder="Leave blank to keep existing password"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#078F91] hover:bg-[#056C6E] text-white font-semibold"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs max-h-[65vh] overflow-y-auto">
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Email</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {user.email}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Phone</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {user.phone || '-'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 col-span-2">
                <div className="text-slate-400">Address</div>
                <div className="font-medium text-slate-800 mt-0.5">
                  {user.address || '-'}
                </div>
              </div>

              {user.role === 'buyer' && (
                <>
                  <div className="p-3 rounded-xl bg-cyan-50/70 col-span-2">
                    <div className="text-cyan-700 font-semibold">
                      Hospital Name
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {user.hospitalName || '-'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50">
                    <div className="text-slate-400">Registration No.</div>
                    <div className="font-semibold mt-0.5">
                      {user.hospitalRegNo || '-'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50">
                    <div className="text-slate-400">Bed Count</div>
                    <div className="font-semibold mt-0.5">
                      {user.bedCount ?? '-'}
                    </div>
                  </div>
                </>
              )}

              {user.role === 'vendor' && (
                <>
                  <div className="p-3 rounded-xl bg-orange-50/70 col-span-2">
                    <div className="text-orange-700 font-semibold">
                      Company Name
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {user.companyName || '-'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50">
                    <div className="text-slate-400">Business Type</div>
                    <div className="font-semibold mt-0.5">
                      {user.businessType || '-'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50">
                    <div className="text-slate-400">GSTIN</div>
                    <div className="font-semibold mt-0.5">
                      {user.gstin || '-'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 col-span-2">
                    <div className="text-slate-400 mb-1">Certifications</div>
                    <div className="flex flex-wrap gap-1">
                      {(user.certifications || []).length > 0
                        ? user.certifications!.map((c) => (
                            <span
                              key={c}
                              className="px-2 py-0.5 rounded-md bg-teal-50 text-[#078F91] font-semibold"
                            >
                              {c}
                            </span>
                          ))
                        : '-'}
                    </div>
                  </div>
                </>
              )}

              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Verification Status</div>
                <div className="mt-1">
                  <StatusBadge status={user.verificationStatus} />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Joined</div>
                <div className="font-semibold mt-0.5">
                  {formatDate(user.createdAt)}
                </div>
              </div>
              {user.verificationNotes && (
                <div className="p-3 rounded-xl bg-slate-50 col-span-2">
                  <div className="text-slate-400">Verification Notes</div>
                  <div className="text-slate-700 mt-0.5">
                    {user.verificationNotes}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              {user.verificationStatus !== 'approved' && (
                <button
                  onClick={() => onApprove(user.id)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Approve
                </button>
              )}
              {user.role !== 'admin' &&
                user.verificationStatus !== 'rejected' && (
                  <button
                    onClick={() => onReject(user.id)}
                    className="px-4 py-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 text-xs font-semibold"
                  >
                    Reject
                  </button>
                )}
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
