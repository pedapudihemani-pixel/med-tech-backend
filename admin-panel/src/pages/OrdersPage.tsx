import { AdminOrder } from '../api/adminApi';
import { formatDate, OrderStatusBadge } from '../components/Badges';

interface Props {
  orders: AdminOrder[];
  loading: boolean;
}

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export function OrdersPage({ orders, loading }: Props) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[1100px]">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-6 py-3 whitespace-nowrap min-w-[170px]">Order / Product</th>
              <th className="px-4 py-3 min-w-[180px]">Hospital Buyer</th>
              <th className="px-4 py-3 min-w-[180px]">Vendor</th>
              <th className="px-4 py-3 whitespace-nowrap min-w-[120px]">Order Value</th>
              <th className="px-4 py-3 min-w-[150px]">Tracking</th>
              <th className="px-4 py-3 whitespace-nowrap min-w-[120px]">Delivery OTP</th>
              <th className="px-4 py-3 whitespace-nowrap min-w-[130px]">Status</th>
              <th className="px-6 py-3 text-right whitespace-nowrap min-w-[110px]">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                  Loading purchase orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                  No purchase orders yet.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-6 py-3.5 whitespace-nowrap">
                    <div className="font-bold font-mono text-slate-900 tracking-tight whitespace-nowrap">
                      {o.orderNumber}
                    </div>
                    <div
                      className="text-slate-500 mt-0.5 text-xs truncate max-w-[190px]"
                      title={o.productName}
                    >
                      {o.productName}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-800">
                    <div className="leading-snug">{o.hospitalName}</div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    <div className="leading-snug">{o.vendorName || 'Apex MedTech Solutions Ltd.'}</div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-bold text-slate-900">
                      {fmtINR(o.totalAmount)}
                    </div>
                    <div className="text-[11px] text-emerald-700">
                      Paid: {fmtINR(o.paidAmount)}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-500">
                    {o.trackingNumber ? (
                      <div>
                        <div className="font-semibold text-slate-700 whitespace-nowrap">
                          {o.courierName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                          {o.trackingNumber}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-300">Not dispatched</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {o.deliveryOtp ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 font-mono font-bold text-xs tracking-wider shadow-xs">
                        <svg
                          className="w-3.5 h-3.5 text-teal-600"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                          />
                        </svg>
                        {o.deliveryOtp}
                      </span>
                    ) : (
                      <span className="text-slate-300 font-mono text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <OrderStatusBadge status={o.status} display={o.statusDisplay} />
                  </td>
                  <td className="px-6 py-3.5 text-right text-slate-500 whitespace-nowrap font-medium">
                    {formatDate(o.orderDate)}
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
