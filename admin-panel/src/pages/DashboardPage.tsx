import {
  Building2,
  CircleCheck,
  Clock,
  KeyRound,
  Package,
  Users,
} from 'lucide-react';
import { AdminUser, DashboardData } from '../api/adminApi';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { RoleBadge, StatusBadge } from '../components/Badges';

interface Props {
  data: DashboardData | null;
  onInspect: (user: AdminUser) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onNavigate: (tab: string) => void;
}

export function DashboardPage({
  data,
  onInspect,
  onApprove,
  onReject,
  onNavigate,
}: Props) {
  if (!data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-200/70 animate-shimmer"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-28 rounded-2xl border border-slate-200/70 animate-shimmer" />
          <div className="h-28 rounded-2xl border border-slate-200/70 animate-shimmer" />
        </div>
      </div>
    );
  }

  const { stats, recentUsers, pendingUsers } = data;
  const totalNonAdmin = Math.max(stats.totalBuyers + stats.totalVendors, 1);
  const buyerPct = Math.round((stats.totalBuyers / totalNonAdmin) * 100);
  const vendorPct = 100 - buyerPct;
  const verifiedPct = stats.totalUsers
    ? Math.round((stats.approvedAccounts / stats.totalUsers) * 100)
    : 0;

  const kpis = [
    {
      label: 'Total Accounts',
      value: stats.totalUsers,
      sub: `${stats.approvedAccounts} verified`,
      icon: Users,
      color: 'bg-slate-900 text-white',
    },
    {
      label: 'Hospital Buyers',
      value: stats.totalBuyers,
      sub: `${buyerPct}% of marketplace`,
      icon: Building2,
      color: 'bg-[#078F91] text-white',
    },
    {
      label: 'Medical Vendors',
      value: stats.totalVendors,
      sub: `${vendorPct}% of marketplace`,
      icon: Package,
      color: 'bg-[#E99A27] text-white',
    },
    {
      label: 'Pending Approvals',
      value: stats.pendingVerifications,
      sub: 'Awaiting review',
      icon: Clock,
      color: 'bg-amber-500 text-white',
    },
    {
      label: 'Active Sessions',
      value: stats.activeSessions,
      sub: `${stats.resetRequests} reset OTPs`,
      icon: KeyRound,
      color: 'bg-cyan-600 text-white',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((k, idx) => (
          <div
            key={k.label}
            style={{ ['--delay' as any]: `${idx * 65}ms` }}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover-lift animate-card-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {k.label}
              </span>
              <div
                className={`w-9 h-9 rounded-xl ${k.color} flex items-center justify-center shadow-sm`}
              >
                <k.icon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold text-slate-900">
              <AnimatedNumber value={k.value} />
            </div>
            <div className="mt-1 text-xs text-slate-500">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Distribution Analytics Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          style={{ ['--delay' as any]: '260ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover-lift animate-card-in"
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Marketplace Split
            </h3>
            <span className="text-xs font-semibold text-slate-700">
              {stats.totalBuyers} Buyers · {stats.totalVendors} Vendors
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
            <div
              style={{ width: `${buyerPct}%` }}
              className="bg-gradient-to-r from-teal-600 to-cyan-500 animate-bar-fill"
            />
            <div
              style={{ width: `${vendorPct}%` }}
              className="bg-gradient-to-r from-orange-400 to-orange-500 animate-bar-fill"
            />
          </div>
          <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#078F91]" /> Hospital
              Buyers ({buyerPct}%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#E99A27]" /> Medical
              Vendors ({vendorPct}%)
            </span>
          </div>
        </div>

        <div
          style={{ ['--delay' as any]: '320ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover-lift animate-card-in"
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Verification Health
            </h3>
            <span className="text-xs font-semibold text-emerald-700">
              {verifiedPct}% Verified
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              style={{ width: `${verifiedPct}%` }}
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 animate-bar-fill"
            />
          </div>
          <div className="flex items-center justify-between mt-2.5 text-[11px] text-slate-500">
            <span>Approved: {stats.approvedAccounts}</span>
            <span>Pending: {stats.pendingVerifications}</span>
            <span>Rejected: {stats.rejectedAccounts}</span>
          </div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Registrations */}
        <div className="lg:col-span-8 xl:col-span-8 2xl:col-span-9 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Recent Registrations
              </h3>
              <p className="text-xs text-slate-400">
                Latest accounts synced with MySQL med_tech
              </p>
            </div>
            <button
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-[#078F91] hover:underline"
            >
              View all →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-3 py-3 whitespace-nowrap">Role</th>
                  <th className="px-3 py-3">Organization</th>
                  <th className="px-3 py-3 whitespace-nowrap">Status</th>
                  <th className="px-5 py-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 truncate max-w-[160px] xl:max-w-[190px]" title={u.name}>
                        {u.name}
                      </div>
                      <div className="text-slate-400 truncate max-w-[160px] xl:max-w-[190px]" title={u.email}>{u.email}</div>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <RoleBadge role={u.role} />
                    </td>
                    <td className="px-3 py-3.5 text-slate-600">
                      <div className="truncate max-w-[140px] xl:max-w-[180px]" title={u.hospitalName || u.companyName || 'MED TECH HQ'}>
                        {u.hospitalName || u.companyName || 'MED TECH HQ'}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <StatusBadge status={u.verificationStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => onInspect(u)}
                        className="inline-flex items-center justify-center px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 transition"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Verification Queue */}
        <div className="lg:col-span-4 xl:col-span-4 2xl:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Verification Queue
              </h3>
              <p className="text-xs text-slate-400">Needs admin review</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
              {pendingUsers.length}
            </span>
          </div>
          <div className="p-4 space-y-3 flex-1">
            {pendingUsers.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CircleCheck className="w-8 h-8 text-emerald-500 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">
                  All accounts verified
                </div>
                <div className="text-[11px] text-slate-400">
                  No pending requests in queue
                </div>
              </div>
            ) : (
              pendingUsers.map((u) => (
                <div
                  key={u.id}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 text-xs truncate">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {u.hospitalName || u.companyName || u.email}
                      </div>
                    </div>
                    <RoleBadge role={u.role} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onApprove(u.id)}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => onReject(u.id)}
                      className="flex-1 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-semibold transition"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
