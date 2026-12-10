import { ShieldAlert } from 'lucide-react';
import { AuditLogEntry } from '../api/adminApi';

interface Props {
  logs: AuditLogEntry[];
  loading: boolean;
}

export function AuditLogsPage({ logs, loading }: Props) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">
            Immutable Compliance &amp; Audit Trail
          </h3>
          <p className="text-xs text-slate-400">
            Every KYC approval, rejection, and escrow settlement recorded in
            MySQL
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
          <ShieldAlert className="w-3.5 h-3.5" /> {logs.length} Events
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-6 py-3">Timestamp</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-6 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                  No administrative actions recorded yet. Approve/reject a user
                  or release escrow funds to see entries here.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-900 text-white">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-700">
                    {log.adminEmail}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {log.entityType}{' '}
                    {log.entityId && (
                      <span className="text-slate-400">({log.entityId})</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">
                    {log.details || '-'}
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
