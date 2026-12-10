import { Bell, Volume2 } from 'lucide-react';
import { playNotificationSound } from '../utils/notificationSound';

interface Props {
  notifications: any[];
  loading: boolean;
  onMarkRead: (id: string) => void;
}

export function AdminNotificationsPage({
  notifications,
  loading,
  onMarkRead,
}: Props) {
  return (
    <div className="bg-white rounded-[6px] border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Bell className="w-4 h-4 text-[#078F91]" />
          Platform Notifications ({notifications.length})
        </div>
        <button
          onClick={() => playNotificationSound(true)}
          className="px-3 py-1.5 rounded-[6px] border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 btn-press"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#078F91]" /> Test Sound
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No platform notifications yet.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex items-start justify-between gap-4 text-xs ${
                n.isRead ? 'bg-white' : 'bg-teal-50/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{n.title}</span>
                  <span className="px-2 py-0.5 rounded-[6px] bg-slate-100 text-slate-600 text-[10px] font-semibold uppercase">
                    {n.type}
                  </span>
                </div>
                <div className="text-slate-600 mt-0.5">{n.body}</div>
                <div className="text-[10px] text-slate-400 mt-1">
                  User: {n.userId} ·{' '}
                  {new Date(n.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
              {!n.isRead && (
                <button
                  onClick={() => onMarkRead(n.id)}
                  className="px-2.5 py-1 rounded-[6px] border border-teal-200 text-[#078F91] hover:bg-teal-50 font-semibold shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
