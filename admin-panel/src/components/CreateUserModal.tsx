import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: Record<string, unknown>) => Promise<void>;
}

export function CreateUserModal({ open, onClose, onCreate }: Props) {
  const [role, setRole] = useState<'buyer' | 'vendor' | 'admin'>('buyer');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(fd.entries());
    body.role = role;
    body.isVerified = (
      e.currentTarget.elements.namedItem('isVerified') as HTMLInputElement
    ).checked;
    try {
      await onCreate(body);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900">Create New Account</h3>
            <p className="text-xs text-slate-400">
              Add a Hospital Buyer, Medical Vendor, or Admin
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Account Role
              </label>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'buyer' | 'vendor' | 'admin')
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              >
                <option value="buyer">Hospital Buyer</option>
                <option value="vendor">Medical Vendor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Full Name
              </label>
              <input
                name="name"
                required
                placeholder="Dr. Anita Desai"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Email
              </label>
              <input
                name="email"
                type="email"
                required
                placeholder="user@hospital.org"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Password
              </label>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                placeholder="Min 8 characters"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Phone
              </label>
              <input
                name="phone"
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                Address
              </label>
              <input
                name="address"
                placeholder="City, State"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
              />
            </div>
          </div>

          {role === 'buyer' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Hospital Name
                </label>
                <input
                  name="hospitalName"
                  placeholder="Max Care Super-Specialty Hospital"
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
                    placeholder="HR/MED/2025/4491"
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
                    min="1"
                    placeholder="350"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {role === 'vendor' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Company Name
                  </label>
                  <input
                    name="companyName"
                    placeholder="BioHealth Instruments Corp."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Business Type
                  </label>
                  <input
                    name="businessType"
                    placeholder="Manufacturer / Distributor"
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
                    placeholder="29AAAAA0000A1Z5"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Certifications
                  </label>
                  <input
                    name="certifications"
                    placeholder="ISO 13485, CE Marked"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              name="isVerified"
              defaultChecked
              className="rounded text-[#078F91] focus:ring-teal-500"
            />
            <span className="font-medium text-slate-700">
              Verify &amp; Approve account immediately
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#078F91] hover:bg-[#056C6E] text-white font-semibold"
            >
              {saving ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
