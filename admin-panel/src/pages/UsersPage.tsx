import { Check, Download, Eye, Search, Trash2, X } from 'lucide-react';
import { AdminUser } from '../api/adminApi';
import { formatDate, RoleBadge, StatusBadge } from '../components/Badges';

interface Props {
  users: AdminUser[];
  loading: boolean;
  statusFilter: string;
  search: string;
  onStatusFilterChange: (st: string) => void;
  onSearchChange: (q: string) => void;
  onInspect: (user: AdminUser) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (user: AdminUser) => void;
}

export function UsersPage({
  users,
  loading,
  statusFilter,
  search,
  onStatusFilterChange,
  onSearchChange,
  onInspect,
  onApprove,
  onReject,
  onDelete,
}: Props) {
  function exportCsv() {
    const headers = [
      'ID',
      'Role',
      'Name',
      'Email',
      'Phone',
      'Organization',
      'Status',
      'Created At',
    ];
    const rows = users.map((u) => [
      u.id,
      u.role,
      u.name,
      u.email,
      u.phone || '',
      u.hospitalName || u.companyName || '',
      u.verificationStatus,
      u.createdAt,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medtech-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {['all', 'pending', 'approved', 'rejected'].map((st) => (
            <button
              key={st}
              onClick={() => onStatusFilterChange(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative w-64 sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, email, hospital..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#078F91] focus:ring-2 focus:ring-teal-500/10 outline-none"
            />
          </div>
          <button
            onClick={exportCsv}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[850px]">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-6 py-3">User</th>
              <th className="px-4 py-3 text-center">Role</th>
              <th className="px-4 py-3">Organization &amp; Credentials</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Joined</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  Loading accounts...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  No matching accounts found.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-6 py-3.5">
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    <div className="text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <RoleBadge role={u.role} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800">
                      {u.hospitalName || u.companyName || 'MED TECH Admin'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {u.role === 'buyer'
                        ? `Beds: ${u.bedCount ?? '-'} · ${u.hospitalRegNo || 'No Reg No'}`
                        : u.role === 'vendor'
                          ? `${u.businessType || 'Vendor'} · GSTIN: ${u.gstin || '-'}`
                          : u.phone || '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <StatusBadge status={u.verificationStatus} />
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-500">
                    {formatDate(u.createdAt)}
                  </td>
                  <td className="px-6 py-3.5 text-right whitespace-nowrap space-x-1.5">
                    <button
                      onClick={() => onInspect(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 btn-press"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                    {u.verificationStatus !== 'approved' && (
                      <button
                        onClick={() => onApprove(u.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold btn-press"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {u.role !== 'admin' &&
                      u.verificationStatus !== 'rejected' && (
                        <button
                          onClick={() => onReject(u.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold btn-press"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                    {u.role !== 'admin' && (
                      <button
                        onClick={() => onDelete(u)}
                        title="Delete Account"
                        className="inline-flex items-center p-1.5 rounded-[6px] border border-rose-200 text-rose-600 hover:bg-rose-50 align-middle btn-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
  );
}
