import { LogOut } from 'lucide-react';
import { SessionRecord } from '../api/adminApi';
import { formatDate, RoleBadge } from '../components/Badges';

interface Props {
  sessions: SessionRecord[];
  loading: boolean;
  onRevoke: (id: string) => void;
}

export function SessionsPage({ sessions, loading, onRevoke }: Props) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-6 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Issued</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-6 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  Loading sessions...
                </td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  No mobile/web login sessions recorded yet.
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {s.userName}
                    </div>
                    <div className="text-slate-400">{s.userEmail}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <RoleBadge role={s.userRole} />
                  </td>
                  <td className="px-4 py-3.5">
                    {s.isRevoked ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500">
                        Revoked
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-slate-500">
                    {formatDate(s.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 text-slate-500">
                    {formatDate(s.expiresAt)}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {!s.isRevoked ? (
                      <button
                        onClick={() => onRevoke(s.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-[6px] border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold btn-press"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Revoke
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
    </div>
  );
}
