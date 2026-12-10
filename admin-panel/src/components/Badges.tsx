export function StatusBadge({ status }: { status: string }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center justify-center text-center whitespace-nowrap gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
        Approved
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center justify-center text-center whitespace-nowrap gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-rose-50 text-rose-700 ring-1 ring-rose-600/20">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center text-center whitespace-nowrap gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-amber-50 text-amber-700 ring-1 ring-amber-600/20">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
      Pending
    </span>
  );
}

export function getOrderStatusInfo(status: string, display?: string) {
  const s = (status || '').toLowerCase().trim();
  const d = (display || '').toLowerCase().trim();

  if (
    s === 'completed' ||
    s === 'delivered' ||
    d.includes('delivered') ||
    d.includes('completed') ||
    d.includes('handover confirmed') ||
    d.includes('inspection confirmed')
  ) {
    return {
      label: 'Delivered',
      badgeStyle: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 border-emerald-200',
      dotStyle: 'bg-emerald-500',
    };
  }
  if (
    s === 'dispatched' ||
    s === 'shipped' ||
    d.includes('dispatched') ||
    d.includes('shipped')
  ) {
    return {
      label: 'Shipped',
      badgeStyle: 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-600/20 border-cyan-200',
      dotStyle: 'bg-cyan-500',
    };
  }
  if (
    s === 'processing' ||
    s === 'in_production' ||
    d.includes('processing') ||
    d.includes('calibrating')
  ) {
    return {
      label: 'Processing',
      badgeStyle: 'bg-blue-50 text-blue-700 ring-1 ring-blue-600/20 border-blue-200',
      dotStyle: 'bg-blue-500',
    };
  }
  if (
    s === 'acknowledged' ||
    s === 'accepted' ||
    d.includes('acknowledged') ||
    d.includes('accepted')
  ) {
    return {
      label: 'Accepted',
      badgeStyle: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 border-indigo-200',
      dotStyle: 'bg-indigo-500',
    };
  }
  if (
    s === 'cancelled' ||
    s === 'rejected' ||
    d.includes('cancelled') ||
    d.includes('rejected')
  ) {
    return {
      label: 'Cancelled',
      badgeStyle: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 border-rose-200',
      dotStyle: 'bg-rose-500',
    };
  }
  if (
    s === 'awaiting_vendor_confirmation' ||
    s === 'placed' ||
    d.includes('acknowledge purchase order') ||
    d.includes('order placed') ||
    d.includes('awaiting')
  ) {
    return {
      label: 'Order Placed',
      badgeStyle: 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/20 border-amber-200',
      dotStyle: 'bg-amber-500 animate-pulse',
    };
  }
  return {
    label: display || 'Pending',
    badgeStyle: 'bg-slate-50 text-slate-700 ring-1 ring-slate-600/20 border-slate-200',
    dotStyle: 'bg-slate-400',
  };
}

export function OrderStatusBadge({
  status,
  display,
}: {
  status: string;
  display?: string;
}) {
  const info = getOrderStatusInfo(status, display);
  return (
    <span
      title={display || info.label}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold tracking-wide ${info.badgeStyle} whitespace-nowrap border shadow-xs cursor-default`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${info.dotStyle}`} />
      {info.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  if (role === 'buyer') {
    return (
      <span className="inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-cyan-50 text-cyan-800 ring-1 ring-cyan-600/15">
        Hospital Buyer
      </span>
    );
  }
  if (role === 'vendor') {
    return (
      <span className="inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-orange-50 text-orange-700 ring-1 ring-orange-600/15">
        Medical Vendor
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-slate-100 text-slate-700 ring-1 ring-slate-600/15">
      Admin
    </span>
  );
}

export function formatDate(dateStr?: string | null) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
