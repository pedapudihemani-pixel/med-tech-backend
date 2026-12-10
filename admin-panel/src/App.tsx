import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Factory,
  FileSpreadsheet,
  Grid2x2,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  adminApi,
  AdminCategory,
  AdminOrder,
  AdminProduct,
  AdminRequirement,
  AdminUser,
  AuditLogEntry,
  CatalogContent,
  clearToken,
  DashboardData,
  EscrowData,
  getToken,
  SessionRecord,
  setToken,
} from './api/adminApi';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { ConfirmLogoutModal } from './components/ConfirmLogoutModal';
import { CreateUserModal } from './components/CreateUserModal';
import { UserDetailModal } from './components/UserDetailModal';
import { AdminChatPage } from './pages/AdminChatPage';
import { AdminNotificationsPage } from './pages/AdminNotificationsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import {
  isSoundEnabled,
  playNotificationSound,
  setSoundEnabled,
} from './utils/notificationSound';
import { CatalogContentPage } from './pages/CatalogContentPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { EscrowPage } from './pages/EscrowPage';
import { AuthSession, LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';
import { PendingApprovalsPage } from './pages/PendingApprovalsPage';
import { ProductsPage } from './pages/ProductsPage';
import { RequirementsPage } from './pages/RequirementsPage';
import { RolePortalPage } from './pages/RolePortalPage';
import { SessionsPage } from './pages/SessionsPage';
import { UsersPage } from './pages/UsersPage';

type Tab =
  | 'overview'
  | 'pending'
  | 'buyers'
  | 'vendors'
  | 'users'
  | 'requirements'
  | 'orders'
  | 'escrow'
  | 'categories'
  | 'products'
  | 'catalog'
  | 'chats'
  | 'notifications'
  | 'sessions'
  | 'audit';

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Dashboard Overview',
    subtitle: 'Executive summary of MED TECH buyers, vendors, RFQs & orders',
  },
  pending: {
    title: 'Pending Approvals',
    subtitle: 'Verify hospital registrations and medical vendor certifications',
  },
  buyers: {
    title: 'Hospital Buyers',
    subtitle: 'Manage institutional hospital procurement accounts',
  },
  vendors: {
    title: 'Medical Vendors',
    subtitle: 'Manage OEM manufacturers and authorized distributors',
  },
  users: {
    title: 'All Accounts',
    subtitle: 'Complete directory of buyers, vendors, and administrators',
  },
  requirements: {
    title: 'Hospital RFQs & Quotes',
    subtitle: 'Monitor live hospital procurement requirements and vendor bids',
  },
  orders: {
    title: 'Purchase Orders',
    subtitle: 'Track purchase orders, dispatch tracking, and payment progress',
  },
  escrow: {
    title: 'Escrow & Financial Settlements',
    subtitle: 'Hold buyer funds, authorize vendor releases, and manage refunds',
  },
  categories: {
    title: 'Categories & Subcategories',
    subtitle: 'Manage medical divisions and nested equipment subcategories',
  },
  products: {
    title: 'Medical Products Catalog',
    subtitle: 'Manage marketplace equipment listings, pricing & trending flags',
  },
  catalog: {
    title: 'Banners, Categories & Events',
    subtitle: 'Control home hero banners, medical divisions & upcoming expos',
  },
  chats: {
    title: 'B2B Chat Monitor',
    subtitle: 'Monitor live Buyer & Vendor conversations and send support replies',
  },
  notifications: {
    title: 'Platform Notifications',
    subtitle: 'Live alerts across RFQs, quotations, orders & B2B chats',
  },
  sessions: {
    title: 'Active Sessions',
    subtitle: 'Monitor and revoke active mobile & web JWT refresh tokens',
  },
  audit: {
    title: 'Audit & Activity Logs',
    subtitle: 'Immutable compliance log of all administrative actions',
  },
};

export function App() {
  const [admin, setAdmin] = useState<{ name: string; email: string } | null>(
    null,
  );
  const [roleSession, setRoleSession] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem('medtech_role_session');
      return saved ? (JSON.parse(saved) as AuthSession) : null;
    } catch {
      return null;
    }
  });
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [requirements, setRequirements] = useState<AdminRequirement[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [catalogContent, setCatalogContent] = useState<CatalogContent | null>(
    null,
  );
  const [escrowData, setEscrowData] = useState<EscrowData | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [adminChats, setAdminChats] = useState<any[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<any[]>([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const prevNotifCountRef = useRef<number | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    type: 'delete' | 'reject';
    user?: AdminUser | null;
    userId?: string;
    notes?: string;
    loading?: boolean;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    adminApi
      .me()
      .then((res) => setAdmin({ name: res.admin.name, email: res.admin.email }))
      .catch(() => clearToken())
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadData = useCallback(async () => {
    if (!admin) return;
    setLoading(true);
    try {
      if (tab === 'overview') {
        const d = await adminApi.getDashboard();
        setDashboard(d);
        setPendingCount(d.stats.pendingVerifications);
      } else if (tab === 'pending') {
        const res = await adminApi.listUsers({ status: 'pending' });
        setUsers(res.users);
        setPendingCount(res.users.length);
      } else if (tab === 'buyers' || tab === 'vendors' || tab === 'users') {
        const role =
          tab === 'buyers' ? 'buyer' : tab === 'vendors' ? 'vendor' : 'all';
        const res = await adminApi.listUsers({
          role,
          status: statusFilter,
          search,
        });
        setUsers(res.users);
      } else if (tab === 'products') {
        const [prodRes, catRes] = await Promise.all([
          adminApi.listProducts(search),
          adminApi.listCategories(),
        ]);
        setProducts(prodRes.products);
        setCategories(catRes.categories);
      } else if (tab === 'categories') {
        const res = await adminApi.listCategories();
        setCategories(res.categories);
      } else if (tab === 'requirements') {
        const res = await adminApi.listRequirements();
        setRequirements(res.requirements);
      } else if (tab === 'orders') {
        const res = await adminApi.listOrders();
        setOrders(res.orders);
      } else if (tab === 'catalog') {
        const res = await adminApi.getCatalogContent();
        setCatalogContent(res);
      } else if (tab === 'escrow') {
        const res = await adminApi.listEscrow();
        setEscrowData(res);
      } else if (tab === 'audit') {
        const res = await adminApi.listAuditLogs();
        setAuditLogs(res.logs);
      } else if (tab === 'chats') {
        const res = await adminApi.listChats();
        setAdminChats(res.conversations || []);
      } else if (tab === 'notifications') {
        const res = await adminApi.listNotifications();
        setAdminNotifications(res.notifications || []);
        setNotifUnread(res.unreadCount || 0);
      } else if (tab === 'sessions') {
        const res = await adminApi.listSessions();
        setSessions(res.sessions);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin, tab, statusFilter, search, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Poll notifications every 5s and play chime when a new notification arrives
  useEffect(() => {
    if (!admin) return;
    const poll = () => {
      adminApi
        .listNotifications()
        .then((res) => {
          const count = res.unreadCount || 0;
          if (
            prevNotifCountRef.current !== null &&
            count > prevNotifCountRef.current
          ) {
            playNotificationSound();
            const latest = res.notifications?.[0];
            showToast(
              latest ? `${latest.title}: ${latest.body}` : 'New notification received',
            );
          }
          prevNotifCountRef.current = count;
          setNotifUnread(count);
        })
        .catch(() => {});
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => clearInterval(timer);
  }, [admin, showToast]);

  async function handleLogout() {
    await adminApi.logout().catch(() => {});
    clearToken();
    setLogoutModalOpen(false);
    setAdmin(null);
    showToast('Signed out successfully');
  }

  async function handleApprove(id: string, notes?: string) {
    try {
      await adminApi.approveUser(id, notes);
      showToast('Account verified and approved!');
      setSelectedUser(null);
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  function handleReject(id: string, notes?: string) {
    const target =
      users.find((u) => u.id === id) ||
      (selectedUser?.id === id ? selectedUser : null);
    setConfirmModal({
      open: true,
      type: 'reject',
      user: target,
      userId: id,
      notes,
    });
  }

  function handleDeleteUser(user: AdminUser) {
    setConfirmModal({
      open: true,
      type: 'delete',
      user,
      userId: user.id,
    });
  }

  async function handleConfirmModalAction() {
    if (!confirmModal) return;
    setConfirmModal((prev) => (prev ? { ...prev, loading: true } : null));

    try {
      if (confirmModal.type === 'delete' && confirmModal.userId) {
        await adminApi.deleteUser(confirmModal.userId);
        showToast('Account deleted successfully.');
        if (selectedUser?.id === confirmModal.userId) {
          setSelectedUser(null);
        }
      } else if (confirmModal.type === 'reject' && confirmModal.userId) {
        await adminApi.rejectUser(confirmModal.userId, confirmModal.notes);
        showToast('Account verification rejected.');
        if (selectedUser?.id === confirmModal.userId) {
          setSelectedUser(null);
        }
      }
      setConfirmModal(null);
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      setConfirmModal((prev) => (prev ? { ...prev, loading: false } : null));
    }
  }

  async function handleCreateUser(payload: Record<string, unknown>) {
    try {
      await adminApi.createUser(payload);
      showToast('New account created in med_tech!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleUpdateUser(
    id: string,
    payload: Record<string, unknown>,
  ) {
    try {
      const res = await adminApi.updateUser(id, payload);
      setSelectedUser(res.user);
      showToast('Account details updated.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleRevokeSession(id: string) {
    try {
      await adminApi.revokeSession(id);
      showToast('Session revoked.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleToggleTrending(id: string) {
    try {
      await adminApi.toggleProductTrending(id);
      showToast('Updated product trending status.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleDeleteProduct(p: AdminProduct) {
    if (!confirm(`Delete product "${p.name}"?`)) return;
    try {
      await adminApi.deleteProduct(p.id);
      showToast('Product removed.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleCreateProduct(payload: Record<string, unknown>) {
    try {
      await adminApi.createProduct(payload);
      showToast('Product published to catalog!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleCloseRfq(id: string) {
    try {
      await adminApi.closeRequirement(id);
      showToast('RFQ closed.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleToggleBanner(id: string) {
    try {
      await adminApi.toggleBanner(id);
      showToast('Banner status updated.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleCreateBanner(payload: Record<string, unknown>) {
    try {
      await adminApi.createBanner(payload);
      showToast('Hero banner published!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleDeleteBanner(id: string, title: string) {
    if (!confirm(`Delete banner "${title}"?`)) return;
    try {
      await adminApi.deleteBanner(id);
      showToast('Banner deleted.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleCreateEvent(payload: Record<string, unknown>) {
    try {
      await adminApi.createEvent(payload);
      showToast('Medical event published!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleDeleteEvent(id: string, title: string) {
    if (!confirm(`Delete event "${title}"?`)) return;
    try {
      await adminApi.deleteEvent(id);
      showToast('Event deleted.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleReleaseEscrow(
    orderId: string,
    payload: {
      amount: number;
      releaseReason: string;
      bankReferenceNumber: string;
    },
  ) {
    try {
      await adminApi.releaseEscrow(orderId, payload);
      showToast('Escrow funds released to vendor!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleRefundEscrow(orderId: string, reason: string) {
    try {
      await adminApi.refundEscrow(orderId, reason);
      showToast('Escrow funds refunded to hospital.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  async function handleCreateCategory(payload: Record<string, unknown>) {
    try {
      await adminApi.createCategory(payload);
      showToast('Category created!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleUpdateCategory(
    id: string,
    payload: Record<string, unknown>,
  ) {
    try {
      await adminApi.updateCategory(id, payload);
      showToast('Category & subcategories updated!');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
      throw e;
    }
  }

  async function handleDeleteCategory(cat: AdminCategory) {
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await adminApi.deleteCategory(cat.id);
      showToast('Category deleted.');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Initializing MED TECH Admin Console...
      </div>
    );
  }

  if (roleSession && roleSession.role !== 'admin') {
    return (
      <RolePortalPage
        session={roleSession}
        onLogout={() => {
          localStorage.removeItem('medtech_role_session');
          setRoleSession(null);
          showToast('Signed out successfully');
        }}
      />
    );
  }

  if (!admin) {
    return (
      <LoginPage
        onLoginSuccess={(session) => {
          if (session.role === 'admin') {
            localStorage.removeItem('medtech_role_session');
            setToken(session.token);
            setAdmin({ name: session.user.name, email: session.user.email });
            showToast('Signed in to MED TECH Admin Console');
          } else {
            localStorage.setItem(
              'medtech_role_session',
              JSON.stringify(session),
            );
            setRoleSession(session);
            showToast(
              `Signed in as ${session.role === 'buyer' ? 'Hospital Buyer' : 'Medical Vendor'}`,
            );
          }
        }}
      />
    );
  }

  const navGroups: {
    group: string;
    items: { id: Tab; label: string; icon: any; badge?: number }[];
  }[] = [
    {
      group: 'Overview',
      items: [{ id: 'overview', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      group: 'Accounts & Verification',
      items: [
        {
          id: 'pending',
          label: 'Pending Approvals',
          icon: ClipboardCheck,
          badge: pendingCount,
        },
        { id: 'buyers', label: 'Hospital Buyers', icon: Building2 },
        { id: 'vendors', label: 'Medical Vendors', icon: Factory },
        { id: 'users', label: 'All Accounts', icon: Users },
      ],
    },
    {
      group: 'Procurement & Finance',
      items: [
        { id: 'requirements', label: 'RFQs & Quotes', icon: FileSpreadsheet },
        { id: 'orders', label: 'Purchase Orders', icon: ShoppingCart },
        { id: 'escrow', label: 'Escrow Settlements', icon: Landmark },
      ],
    },
    {
      group: 'Marketplace',
      items: [
        { id: 'categories', label: 'Categories & Subs', icon: Grid2x2 },
        { id: 'products', label: 'Medical Products', icon: Stethoscope },
        { id: 'catalog', label: 'Banners & Events', icon: CalendarDays },
      ],
    },
    {
      group: 'Communications',
      items: [
        { id: 'chats', label: 'B2B Chats', icon: MessageSquare },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          badge: notifUnread,
        },
      ],
    },
    {
      group: 'Security & Compliance',
      items: [
        { id: 'sessions', label: 'Active Sessions', icon: KeyRound },
        { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Toasts */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-semibold animate-toast-in ${
              t.type === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-white border-l-4 border-teal-400'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Sidebar */}
      <aside className="w-64 bg-[#102746] text-slate-200 flex flex-col shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-11 h-11 rounded-xl bg-white p-1 shadow-md shrink-0">
            <img
              src="/logo.jpg"
              alt="MED TECH"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">
              MED TECH
            </div>
            <div className="text-[11px] font-medium text-cyan-300">
              Admin Console
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((g) => (
            <div key={g.group}>
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400/80">
                {g.group}
              </div>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setTab(item.id);
                        setStatusFilter('all');
                        setSearch('');
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all duration-200 btn-press ${
                        active
                          ? 'bg-gradient-to-r from-[#102746] to-[#078F91] text-white font-semibold shadow-md translate-x-0.5'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white hover:translate-x-0.5 font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#E99A27] text-white">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl bg-white/5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-400 to-orange-400 flex items-center justify-center text-white font-bold text-sm">
              {admin.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {admin.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {admin.email}
              </div>
            </div>
            <button
              onClick={() => setLogoutModalOpen(true)}
              title="Sign Out"
              className="p-1.5 rounded-[6px] text-slate-400 hover:text-white hover:bg-white/10 transition btn-press"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-20">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {TAB_META[tab].title}
            </h1>
            <p className="text-xs text-slate-500">{TAB_META[tab].subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
                if (next) playNotificationSound(true);
              }}
              title={soundOn ? 'Mute notification sound' : 'Enable notification sound'}
              className="p-2 rounded-[6px] border border-slate-200 hover:bg-slate-50 text-slate-600 btn-press"
            >
              {soundOn ? (
                <Volume2 className="w-4 h-4 text-[#078F91]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
            <button
              onClick={loadData}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold flex items-center gap-1.5 btn-press"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#078F91] to-[#00A8B5] hover:opacity-95 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Plus className="w-4 h-4" />
              Add Account
            </button>
          </div>
        </header>

        <main className="flex-1 p-8 max-w-7xl w-full mx-auto">
          <div key={tab} className="animate-page-enter">
          {tab === 'overview' && (
            <DashboardPage
              data={dashboard}
              onInspect={setSelectedUser}
              onApprove={handleApprove}
              onReject={handleReject}
              onNavigate={(t) => setTab(t as Tab)}
            />
          )}
          {tab === 'pending' && (
            <PendingApprovalsPage
              users={users}
              loading={loading}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          )}
          {(tab === 'buyers' || tab === 'vendors' || tab === 'users') && (
            <UsersPage
              users={users}
              loading={loading}
              statusFilter={statusFilter}
              search={search}
              onStatusFilterChange={setStatusFilter}
              onSearchChange={setSearch}
              onInspect={setSelectedUser}
              onApprove={handleApprove}
              onReject={handleReject}
              onDelete={handleDeleteUser}
            />
          )}
          {tab === 'requirements' && (
            <RequirementsPage
              requirements={requirements}
              loading={loading}
              onCloseRfq={handleCloseRfq}
            />
          )}
          {tab === 'orders' && <OrdersPage orders={orders} loading={loading} />}
          {tab === 'escrow' && (
            <EscrowPage
              data={escrowData}
              loading={loading}
              onRelease={handleReleaseEscrow}
              onRefund={handleRefundEscrow}
            />
          )}
          {tab === 'categories' && (
            <CategoriesPage
              categories={categories}
              loading={loading}
              onCreate={handleCreateCategory}
              onUpdate={handleUpdateCategory}
              onDelete={handleDeleteCategory}
            />
          )}
          {tab === 'products' && (
            <ProductsPage
              products={products}
              categories={categories}
              loading={loading}
              search={search}
              onSearchChange={setSearch}
              onToggleTrending={handleToggleTrending}
              onDelete={handleDeleteProduct}
              onCreate={handleCreateProduct}
              onOpenCategories={() => setTab('categories')}
            />
          )}
          {tab === 'catalog' && (
            <CatalogContentPage
              content={catalogContent}
              loading={loading}
              onToggleBanner={handleToggleBanner}
              onCreateBanner={handleCreateBanner}
              onDeleteBanner={handleDeleteBanner}
              onCreateEvent={handleCreateEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}
          {tab === 'chats' && (
            <AdminChatPage conversations={adminChats} onRefresh={loadData} />
          )}
          {tab === 'notifications' && (
            <AdminNotificationsPage
              notifications={adminNotifications}
              loading={loading}
              onMarkRead={async (id) => {
                await adminApi.markNotificationRead(id);
                loadData();
              }}
            />
          )}
          {tab === 'sessions' && (
            <SessionsPage
              sessions={sessions}
              loading={loading}
              onRevoke={handleRevokeSession}
            />
          )}
          {tab === 'audit' && <AuditLogsPage logs={auditLogs} loading={loading} />}
          </div>
        </main>
      </div>

      <UserDetailModal
        user={selectedUser}
        onClose={() => setSelectedUser(null)}
        onApprove={handleApprove}
        onReject={handleReject}
        onSaveEdit={handleUpdateUser}
      />

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateUser}
      />

      <ConfirmLogoutModal
        open={logoutModalOpen}
        userName={admin.name}
        userEmail={admin.email}
        roleLabel="Admin Console"
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleLogout}
      />

      {confirmModal && (
        <ConfirmActionModal
          open={confirmModal.open}
          type={confirmModal.type}
          userName={confirmModal.user?.name}
          userEmail={confirmModal.user?.email}
          userRole={confirmModal.user?.role}
          organization={
            confirmModal.user?.hospitalName || confirmModal.user?.companyName
          }
          loading={confirmModal.loading}
          onCancel={() => setConfirmModal(null)}
          onConfirm={handleConfirmModalAction}
        />
      )}
    </div>
  );
}
export default App;
