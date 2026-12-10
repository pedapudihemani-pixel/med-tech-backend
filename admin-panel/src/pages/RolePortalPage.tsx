import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Bell,
  Building2,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  Factory,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ConfirmLogoutModal } from '../components/ConfirmLogoutModal';
import {
  isSoundEnabled,
  playNotificationSound,
  setSoundEnabled,
} from '../utils/notificationSound';
import { AuthSession } from './LoginPage';

interface Props {
  session: AuthSession;
  onLogout: () => void;
}

const API_ROOT =
  (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1/admin').replace(
    /\/admin\/?$/,
    '',
  );

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

type PortalTab =
  | 'dashboard'
  | 'rfqs'
  | 'products'
  | 'orders'
  | 'chat'
  | 'notifications';

export function RolePortalPage({ session, onLogout }: Props) {
  const isBuyer = session.role === 'buyer';
  const [tab, setTab] = useState<PortalTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Live data states
  const [dashboard, setDashboard] = useState<any>(null);
  const [rfqs, setRfqs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [vendorProducts, setVendorProducts] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const prevUnreadRef = useRef<number | null>(null);

  // Modals
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [quoteTarget, setQuoteTarget] = useState<any>(null);
  const [quoteUnitPrice, setQuoteUnitPrice] = useState('');
  const [rfqFilter, setRfqFilter] = useState<'all' | 'open' | 'quoted' | 'closed'>('all');
  const [rfqAttachmentUrl, setRfqAttachmentUrl] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [categories, setCategories] = useState<
    { id: string; name: string; subcategories?: string[] }[]
  >([]);
  const [prodCategoryId, setProdCategoryId] = useState('cat_diagnostic');
  const [prodSubcategory, setProdSubcategory] = useState('');
  const [customProdSubcategory, setCustomProdSubcategory] = useState('');
  const [compareRfq, setCompareRfq] = useState<any>(null);
  const [compareQuotes, setCompareQuotes] = useState<any[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const apiCall = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const res = await fetch(`${API_ROOT}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
          ...(options.headers || {}),
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Request failed');
      return json;
    },
    [session.token],
  );

  const loadUnread = useCallback(async () => {
    try {
      const res = await apiCall('/notifications/unread-count');
      const count = res.data?.unreadCount ?? 0;
      if (prevUnreadRef.current !== null && count > prevUnreadRef.current) {
        playNotificationSound();
        showToast('New notification received!');
      }
      prevUnreadRef.current = count;
      setUnreadCount(count);
    } catch {
      /* ignore */
    }
  }, [apiCall]);

  useEffect(() => {
    apiCall('/categories')
      .then((res) => {
        const list = res.data || [];
        setCategories(list);
        if (list.length > 0) {
          setProdCategoryId((prev) =>
            list.some((c: any) => c.id === prev) ? prev : list[0].id,
          );
        }
      })
      .catch(() => {});
  }, [apiCall]);

  useEffect(() => {
    const timer = setInterval(() => {
      loadUnread();
    }, 5000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      await loadUnread();
      if (tab === 'dashboard') {
        const res = await apiCall(
          isBuyer ? '/dashboard/buyer' : '/dashboard/vendor',
        );
        setDashboard(res.data);
      } else if (tab === 'rfqs') {
        const res = await apiCall(
          isBuyer ? '/requirements/my' : '/requirements/feed',
        );
        setRfqs(res.data || []);
      } else if (tab === 'products') {
        const res = await apiCall('/vendor/products');
        setVendorProducts(res.data || []);
      } else if (tab === 'orders') {
        const res = await apiCall(isBuyer ? '/orders' : '/vendor/orders');
        setOrders(res.data || []);
      } else if (tab === 'chat') {
        const res = await apiCall('/chats/conversations');
        const list = res.data || [];
        setConversations(list);
        if (list.length > 0 && !activeConvId) {
          setActiveConvId(list[0].id);
        }
      } else if (tab === 'notifications') {
        const res = await apiCall('/notifications');
        setNotifications(res.data || []);
      }
    } catch (e: any) {
      showToast(e.message);
    } finally {
      setLoading(false);
    }
  }, [apiCall, isBuyer, tab, activeConvId, loadUnread]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (tab !== 'chat' || !activeConvId) return;
    apiCall(`/chats/conversations/${activeConvId}/messages`)
      .then((res) => {
        setMessages(res.data || []);
        apiCall(`/chats/conversations/${activeConvId}/read`, {
          method: 'PATCH',
        }).catch(() => {});
      })
      .catch(() => {});
  }, [tab, activeConvId, apiCall]);

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!chatText.trim() || !activeConvId) return;
    try {
      await apiCall('/chats/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          content: chatText.trim(),
        }),
      });
      setChatText('');
      const res = await apiCall(`/chats/conversations/${activeConvId}/messages`);
      setMessages(res.data || []);
      const convs = await apiCall('/chats/conversations');
      setConversations(convs.data || []);
    } catch (err: any) {
      showToast(err.message);
    }
  }

  async function handleMarkAllRead() {
    await apiCall('/notifications/read-all', { method: 'PATCH' });
    showToast('All notifications marked as read');
    loadTab();
  }

  async function handleMarkRead(id: string) {
    await apiCall(`/notifications/${id}/read`, { method: 'PATCH' });
    loadTab();
  }

  async function handleFileUpload(
    file: File,
    endpoint: string,
    onDone: (url: string) => void,
  ) {
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API_ROOT}${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Upload failed');
      const rawUrl =
        json.data?.imageUrl || json.data?.attachmentUrl || json.imageUrl || '';
      const fullUrl = rawUrl.startsWith('http')
        ? rawUrl
        : `${API_ROOT.replace(/\/api\/v1$/, '')}${rawUrl}`;
      onDone(fullUrl);
      showToast('File uploaded!');
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleAddVendorProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const resolvedSub =
      prodSubcategory === '__custom__'
        ? customProdSubcategory.trim()
        : prodSubcategory.trim();
    try {
      await apiCall('/vendor/products', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          brand: fd.get('brand'),
          categoryId: prodCategoryId || fd.get('categoryId'),
          subcategory: resolvedSub || undefined,
          unit: fd.get('unit') || 'Units',
          price: Number(fd.get('price') || 0),
          minOrderQuantity: Number(fd.get('minOrderQuantity') || 1),
          stockQuantity: Number(fd.get('stockQuantity') || 1),
          description: fd.get('description') || '',
          imageUrl:
            prodImageUrl ||
            'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
        }),
      });
      setProductModalOpen(false);
      setProdImageUrl('');
      setProdSubcategory('');
      setCustomProdSubcategory('');
      // Refresh categories in case a new custom subcategory was added
      apiCall('/categories')
        .then((res) => setCategories(res.data || []))
        .catch(() => {});
      showToast('Product published to catalog!');
      loadTab();
    } catch (err: any) {
      showToast(err.message);
    }
  }

  async function handlePostRfq(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await apiCall('/requirements', {
        method: 'POST',
        body: JSON.stringify({
          productName: fd.get('productName'),
          categoryId: fd.get('categoryId') || 'cat_diagnostic',
          quantity: Number(fd.get('quantity') || 1),
          unit: fd.get('unit') || 'Units / Sets',
          neededByDate: fd.get('neededByDate') || undefined,
          deliveryLocation: fd.get('deliveryLocation') || '',
          targetPrice: Number(fd.get('targetPrice') || 0),
          specifications: fd.get('specifications') || '',
          attachmentUrl: rfqAttachmentUrl || null,
        }),
      });
      setRfqModalOpen(false);
      setRfqAttachmentUrl('');
      showToast('Procurement requirement submitted & vendors notified!');
      loadTab();
    } catch (err: any) {
      showToast(err.message);
    }
  }

  async function handleOpenCompare(rfq: any) {
    setCompareRfq(rfq);
    try {
      const res = await apiCall(`/requirements/${rfq.id}/quotations`);
      setCompareQuotes(res.data || []);
    } catch {
      setCompareQuotes([]);
    }
  }

  async function handleAcceptQuote(quoteId: string) {
    try {
      await apiCall(`/quotations/${quoteId}/accept`, { method: 'PATCH' });
      setCompareRfq(null);
      showToast('Quotation accepted & Purchase Order generated!');
      loadTab();
    } catch (err: any) {
      showToast(err.message);
    }
  }

  function openQuoteModal(rfq: any) {
    setQuoteTarget(rfq);
    setQuoteUnitPrice(
      rfq.myQuotation?.unitPrice
        ? String(rfq.myQuotation.unitPrice)
        : '',
    );
  }

  async function handleSubmitQuote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quoteTarget) return;
    const fd = new FormData(e.currentTarget);
    const unitPrice = Number(fd.get('unitPrice') || 0);
    const qty = Number(quoteTarget.quantity || 1);
    const existingQuoteId = quoteTarget.myQuotation?.id;
    try {
      const payload = {
        requirementId: quoteTarget.id,
        unitPrice,
        quantity: qty,
        totalPrice: unitPrice * qty,
        deliveryDays: Number(fd.get('deliveryDays') || 7),
        warrantyMonths: Number(fd.get('warrantyMonths') || 24),
        paymentTerms: fd.get('paymentTerms') || '',
        additionalNotes: fd.get('additionalNotes') || '',
      };
      if (existingQuoteId) {
        await apiCall(`/quotations/${existingQuoteId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiCall('/quotations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setQuoteTarget(null);
      setQuoteUnitPrice('');
      showToast(
        existingQuoteId
          ? 'Commercial quotation updated!'
          : 'Commercial quotation submitted to hospital buyer!',
      );
      loadTab();
    } catch (err: any) {
      showToast(err.message);
    }
  }

  async function handleOrderAction(
    orderId: string,
    action:
      | 'acknowledge'
      | 'processing'
      | 'dispatch'
      | 'mark-delivered'
      | 'confirm-delivery',
  ) {
    try {
      const body =
        action === 'dispatch'
          ? {
              courierName: 'BlueDart MedExpress',
              trackingNumber: `BD-${Date.now().toString().slice(-6)}`,
            }
          : action === 'confirm-delivery'
            ? { inspectionPassed: true, receivedBy: session.user.name }
            : {};
      await apiCall(`/orders/${orderId}/${action}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      showToast(`Order ${action.replace('-', ' ')} completed!`);
      loadTab();
    } catch (err: any) {
      showToast(err.message);
    }
  }

  const navItems: { id: PortalTab; label: string; icon: any; badge?: number }[] =
    isBuyer
      ? [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'rfqs', label: 'My RFQs & Quotes', icon: FileSpreadsheet },
          { id: 'orders', label: 'Purchase Orders', icon: ShoppingCart },
          { id: 'chat', label: 'B2B Chat', icon: MessageSquare },
          {
            id: 'notifications',
            label: 'Notifications',
            icon: Bell,
            badge: unreadCount,
          },
        ]
      : [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'rfqs', label: 'Hospital RFQs', icon: FileSpreadsheet },
          { id: 'products', label: 'My Products', icon: Stethoscope },
          { id: 'orders', label: 'Sales Orders', icon: ShoppingCart },
          { id: 'chat', label: 'B2B Chat', icon: MessageSquare },
          {
            id: 'notifications',
            label: 'Notifications',
            icon: Bell,
            badge: unreadCount,
          },
        ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      {toast && (
        <div className="fixed top-5 right-5 z-[100] px-4 py-3 rounded-[6px] bg-slate-900 text-white border-l-4 border-teal-400 shadow-lg text-xs font-semibold animate-toast-in">
          {toast}
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-64 bg-[#102746] text-slate-200 flex flex-col shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-[6px] bg-white p-1 shrink-0">
            <img
              src="/logo.jpg"
              alt="MED TECH"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white">MED TECH</div>
            <div className="text-[11px] font-medium text-cyan-300 truncate">
              {isBuyer ? 'Hospital Buyer' : 'Medical Vendor'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[6px] text-[13px] transition btn-press ${
                  active
                    ? 'bg-gradient-to-r from-[#102746] to-[#078F91] text-white font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white font-medium'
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
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] bg-white/5">
            <div className="w-8 h-8 rounded-[6px] bg-[#078F91] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {isBuyer ? (
                <Building2 className="w-4 h-4" />
              ) : (
                <Factory className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {session.user.name}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {session.user.email}
              </div>
            </div>
            <button
              onClick={() => setLogoutModalOpen(true)}
              title="Sign Out"
              className="p-1.5 rounded-[6px] text-slate-400 hover:text-white hover:bg-white/10 btn-press"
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
            <h1 className="text-base font-bold text-slate-900">
              {session.user.hospitalName ||
                session.user.companyName ||
                session.user.name}
            </h1>
            <p className="text-xs text-slate-500 capitalize">
              {isBuyer ? 'Hospital Procurement Portal' : 'Vendor Sales Portal'}
            </p>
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
              onClick={loadTab}
              className="px-3 py-2 rounded-[6px] border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5 btn-press"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {isBuyer ? (
              <button
                onClick={() => setRfqModalOpen(true)}
                className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
              >
                <Plus className="w-4 h-4" /> Post New RFQ
              </button>
            ) : (
              <button
                onClick={() => setProductModalOpen(true)}
                className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-8 max-w-7xl w-full mx-auto">
          <div key={tab} className="animate-page-enter space-y-6">
            {/* TAB: DASHBOARD */}
            {tab === 'dashboard' && dashboard && (
              <>
                {isBuyer ? (
                  <div className="space-y-6">
                    {/* Hero Welcome Banner */}
                    <div className="rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] p-6 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
                          Hospital Procurement Desk
                        </div>
                        <h2 className="text-xl font-extrabold mt-1">
                          Welcome back, {session.user.name}
                        </h2>
                        <p className="text-xs text-cyan-100/90 mt-1">
                          {session.user.hospitalName || 'Verified Institutional Buyer'} · Source ISO &amp; CDSCO certified medical equipment
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={() => setTab('rfqs')}
                          className="px-4 py-2 rounded-[6px] bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition btn-press"
                        >
                          My RFQs <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setRfqModalOpen(true)}
                          className="px-4 py-2 rounded-[6px] bg-[#E99A27] hover:bg-[#C77E15] text-[#102746] text-xs font-extrabold inline-flex items-center gap-1.5 transition btn-press"
                        >
                          <Plus className="w-4 h-4" /> Post New RFQ
                        </button>
                      </div>
                    </div>

                    {/* 4 Live Marketplace Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: 'Verified Suppliers',
                          val: dashboard.marketplaceStats?.verifiedSuppliers ?? '0',
                          sub: 'KYC & GST approved',
                          icon: ShieldCheck,
                          bg: 'bg-[#E6F6F6]',
                          color: 'text-[#078F91]',
                        },
                        {
                          label: 'Medical Products',
                          val: dashboard.marketplaceStats?.listedProducts ?? '0',
                          sub: 'Active catalog items',
                          icon: Package,
                          bg: 'bg-[#EEF3F9]',
                          color: 'text-[#102746]',
                        },
                        {
                          label: 'Registered Hospitals',
                          val: dashboard.marketplaceStats?.hospitalsConnected ?? '0',
                          sub: 'Institutional buyers',
                          icon: Building2,
                          bg: 'bg-emerald-50',
                          color: 'text-emerald-600',
                        },
                        {
                          label: 'Completed Orders',
                          val: dashboard.marketplaceStats?.ordersFulfilled ?? '0',
                          sub: 'Escrow protected POs',
                          icon: ShoppingCart,
                          bg: 'bg-[#FDF5E9]',
                          color: 'text-[#E99A27]',
                        },
                      ].map((s) => (
                        <div
                          key={s.label}
                          className="bg-white rounded-[6px] border border-slate-200 p-5 hover-lift flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="text-xs font-semibold text-slate-500">
                              {s.label}
                            </div>
                            <div className="mt-1.5 text-2xl font-extrabold text-[#102746]">
                              {s.val}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {s.sub}
                            </div>
                          </div>
                          <div className={`p-2.5 rounded-[6px] ${s.bg} ${s.color}`}>
                            <s.icon className="w-5 h-5" />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Trending Medical Products */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-extrabold text-[#102746]">
                            Trending Medical Equipment
                          </h3>
                          <p className="text-xs text-slate-500">
                            Top-rated OEM systems available for institutional procurement
                          </p>
                        </div>
                        <button
                          onClick={() => setRfqModalOpen(true)}
                          className="text-xs font-bold text-[#078F91] hover:underline inline-flex items-center gap-1"
                        >
                          Request Custom Quote <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {(dashboard.trendingProducts || [])
                          .slice(0, 4)
                          .map((p: any) => (
                            <div
                              key={p.id}
                              className="bg-white rounded-[6px] border border-slate-200 overflow-hidden hover-lift flex flex-col"
                            >
                              <div className="relative h-36 bg-slate-100">
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[6px] bg-[#FDF5E9] border border-[#F7D6A8] text-[#C77E15] text-[10px] font-extrabold">
                                  VERIFIED
                                </span>
                              </div>
                              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                                <div>
                                  <div className="text-[10px] font-bold text-[#078F91] truncate">
                                    {p.categoryName}
                                    {p.subcategory ? ` · ${p.subcategory}` : ''}
                                  </div>
                                  <div className="text-xs font-bold text-[#102746] line-clamp-2 mt-0.5">
                                    {p.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {p.vendor}
                                  </div>
                                </div>
                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                  <div>
                                    <div className="text-sm font-extrabold text-[#102746]">
                                      {fmtINR(p.price)}
                                    </div>
                                    <div className="text-[10px] text-slate-400">
                                      per {p.unit}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => setRfqModalOpen(true)}
                                    className="px-2.5 py-1.5 rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] text-white text-[10px] font-bold btn-press"
                                  >
                                    Enquire
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>

                    {/* Bottom 2-Column Split: Recent Requirements (Latest 4) + Top Suppliers & Events */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                      <div className="lg:col-span-2 bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                          <div>
                            <h3 className="text-xs font-extrabold text-[#102746]">
                              Recent Hospital Requirements (Latest 4)
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              Live institutional procurement activity across the platform
                            </p>
                          </div>
                          <button
                            onClick={() => setTab('rfqs')}
                            className="text-xs font-bold text-[#078F91] hover:underline"
                          >
                            View My RFQs
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {(dashboard.recentEnquiries || []).slice(0, 4).length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-400">
                              No recent requirements yet.
                            </div>
                          ) : (
                            (dashboard.recentEnquiries || [])
                              .slice(0, 4)
                              .map((enq: any) => (
                                <div
                                  key={enq.id}
                                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#102746] truncate">
                                      {enq.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                      <span>{enq.hospitalName}</span>
                                      <span>·</span>
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-slate-400" />
                                        {enq.location}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="inline-block px-2 py-0.5 rounded-[6px] bg-[#E6F6F6] text-[#078F91] text-[10px] font-bold">
                                      {enq.status}
                                    </span>
                                    <div className="text-[10px] text-slate-400 mt-1">
                                      {enq.postedTime}
                                    </div>
                                  </div>
                                </div>
                              ))
                          )}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                          <div className="px-4 py-3 border-b border-slate-100 text-xs font-extrabold text-[#102746]">
                            Top Verified Suppliers
                          </div>
                          <div className="divide-y divide-slate-100">
                            {(dashboard.topSuppliers || [])
                              .slice(0, 3)
                              .map((s: any) => (
                                <div
                                  key={s.id}
                                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-[6px] bg-[#102746] text-white flex items-center justify-center text-[11px] font-extrabold shrink-0">
                                      {s.avatarText || 'MT'}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-[#102746] truncate">
                                        {s.name}
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {s.productCount} · {s.location}
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => setTab('chat')}
                                    className="px-2.5 py-1 rounded-[6px] border border-[#078F91] text-[#078F91] hover:bg-[#E6F6F6] text-[10px] font-bold shrink-0"
                                  >
                                    Chat
                                  </button>
                                </div>
                              ))}
                          </div>
                        </div>

                        {(dashboard.upcomingEvents || []).length > 0 && (
                          <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-100 text-xs font-extrabold text-[#102746] flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#078F91]" />
                              Upcoming Medical Events
                            </div>
                            <div className="divide-y divide-slate-100">
                              {(dashboard.upcomingEvents || [])
                                .slice(0, 2)
                                .map((ev: any) => (
                                  <div key={ev.id} className="px-4 py-3 text-xs">
                                    <div className="font-bold text-[#102746] truncate">
                                      {ev.title}
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      {ev.dateDay} {ev.dateMonth} · {ev.location}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Vendor Hero + Active Order Alert Banner (Matches Mobile 1:1) */}
                    <div className="rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] p-6 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
                          {dashboard.companyName || session.user.companyName || 'Medical Vendor'}
                        </div>
                        <h2 className="text-xl font-extrabold mt-1">
                          Hello, {session.user.name.split(' ')[0]}
                        </h2>
                        <p className="text-xs text-cyan-100/90 mt-1">
                          {(dashboard.actionableOrders || []).length > 0
                            ? `${dashboard.actionableOrders.length} active order(s) in progress — accept, process and dispatch equipment on time.`
                            : 'Track hospital tenders, submit competitive quotes, and manage your medical catalog.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {(dashboard.actionableOrders || []).length > 0 && (
                          <button
                            onClick={() => setTab('orders')}
                            className="px-4 py-2 rounded-[6px] bg-[#E99A27] hover:bg-[#C77E15] text-[#102746] text-xs font-extrabold inline-flex items-center gap-1.5 transition btn-press"
                          >
                            <Truck className="w-4 h-4" /> Manage Active Orders
                          </button>
                        )}
                        <button
                          onClick={() => setProductModalOpen(true)}
                          className="px-4 py-2 rounded-[6px] bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition btn-press"
                        >
                          <Plus className="w-4 h-4" /> Add Product
                        </button>
                      </div>
                    </div>

                    {/* 4 Vendor Pipeline KPI Cards (Clickable + Mobile Matched) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: 'New Requests',
                          val: dashboard.kpis?.newRequests ?? 0,
                          sub: 'Open for quotation',
                          icon: FileSpreadsheet,
                          bg: 'bg-[#E6F6F6]',
                          color: 'text-[#078F91]',
                          target: 'rfqs' as PortalTab,
                        },
                        {
                          label: 'Quotations Sent',
                          val: dashboard.kpis?.quotationsSent ?? 0,
                          sub: 'Awaiting decision',
                          icon: Send,
                          bg: 'bg-[#EEF3F9]',
                          color: 'text-[#102746]',
                          target: 'rfqs' as PortalTab,
                        },
                        {
                          label: 'Active Orders',
                          val: dashboard.kpis?.activeOrders ?? 0,
                          sub: 'In fulfilment',
                          icon: Truck,
                          bg: 'bg-emerald-50',
                          color: 'text-emerald-600',
                          target: 'orders' as PortalTab,
                        },
                        {
                          label: 'My Products',
                          val: dashboard.kpis?.myProducts ?? 0,
                          sub: 'Listed in catalogue',
                          icon: Stethoscope,
                          bg: 'bg-[#FDF5E9]',
                          color: 'text-[#E99A27]',
                          target: 'products' as PortalTab,
                        },
                      ].map((k) => (
                        <button
                          key={k.label}
                          onClick={() => setTab(k.target)}
                          className="text-left bg-white rounded-[6px] border border-slate-200 p-5 hover-lift flex items-start justify-between gap-3 transition"
                        >
                          <div>
                            <div className="text-xs font-semibold text-slate-500">
                              {k.label}
                            </div>
                            <div className="mt-1.5 text-3xl font-extrabold text-[#102746]">
                              {k.val}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {k.sub}
                            </div>
                          </div>
                          <div className={`p-2.5 rounded-[6px] ${k.bg} ${k.color}`}>
                            <k.icon className="w-5 h-5" />
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Bottom 2-Column Split: Open Hospital Requirements (Latest 4) + Actionable Orders */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                      <div className="lg:col-span-2 bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                          <div>
                            <h3 className="text-xs font-extrabold text-[#102746]">
                              Hospital Requirements (Latest 4)
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              Open hospital RFQs ready for your quotation
                            </p>
                          </div>
                          <button
                            onClick={() => setTab('rfqs')}
                            className="text-xs font-bold text-[#078F91] hover:underline inline-flex items-center gap-1"
                          >
                            View all <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {(dashboard.openRequirements || []).slice(0, 4).length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-400">
                              All caught up! New hospital RFQs will appear here.
                            </div>
                          ) : (
                            (dashboard.openRequirements || [])
                              .slice(0, 4)
                              .map((r: any) => (
                                <div
                                  key={r.id}
                                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="px-2 py-0.5 rounded-[6px] bg-slate-100 text-[#102746] text-[10px] font-extrabold">
                                        {r.rfqNumber}
                                      </span>
                                      <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {r.daysRemaining} days left
                                      </span>
                                    </div>
                                    <div className="text-xs font-bold text-[#102746] mt-1">
                                      {r.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                      {r.hospitalName} · {r.quantity} {r.unit} · Budget:{' '}
                                      <span className="font-bold text-[#102746]">
                                        {fmtINR(r.targetBudget)}
                                      </span>
                                    </div>
                                  </div>
                                  {r.myQuotation?.status === 'accepted' ? (
                                    <span className="px-3 py-1.5 rounded-[6px] bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                                      Awarded ✓
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => openQuoteModal(r)}
                                      className={`px-3.5 py-1.5 rounded-[6px] text-white text-xs font-bold shrink-0 btn-press ${
                                        r.hasQuoted
                                          ? 'bg-[#102746] hover:bg-[#1B3D6B]'
                                          : 'bg-[#078F91] hover:bg-[#056C6E]'
                                      }`}
                                    >
                                      {r.hasQuoted ? 'Edit Quote' : 'Submit Quote'}
                                    </button>
                                  )}
                                </div>
                              ))
                          )}
                        </div>
                      </div>

                      <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#102746]">
                            Actionable Sales Orders
                          </span>
                          <button
                            onClick={() => setTab('orders')}
                            className="text-[11px] font-bold text-[#078F91] hover:underline"
                          >
                            All Orders
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {(dashboard.actionableOrders || []).length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-400">
                              No pending actions on orders.
                            </div>
                          ) : (
                            (dashboard.actionableOrders || []).map((o: any) => (
                              <div key={o.id} className="p-4 text-xs space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-extrabold text-[#102746]">
                                    {o.orderNumber}
                                  </span>
                                  <span className="font-extrabold text-[#078F91]">
                                    {fmtINR(o.totalAmount)}
                                  </span>
                                </div>
                                <div className="font-semibold text-slate-700 truncate">
                                  {o.productName}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {o.hospitalName}
                                </div>
                                <div className="pt-1 flex items-center justify-between">
                                  <span className="px-2 py-0.5 rounded-[6px] bg-[#FDF5E9] text-[#C77E15] text-[10px] font-bold">
                                    {o.statusDisplay || o.status}
                                  </span>
                                  <button
                                    onClick={() => setTab('orders')}
                                    className="text-[11px] font-bold text-[#102746] hover:underline"
                                  >
                                    Update →
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* TAB: RFQs */}
            {tab === 'rfqs' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${rfqs.length})` },
                      {
                        id: 'open',
                        label: `Open (${rfqs.filter((r) => !['closed', 'finalized'].includes(r.status) && !r.hasQuoted).length})`,
                      },
                      {
                        id: 'quoted',
                        label: `Quoted (${rfqs.filter((r) => (isBuyer ? (r.quotesReceivedCount ?? 0) > 0 : r.hasQuoted) && !['closed', 'finalized'].includes(r.status)).length})`,
                      },
                      {
                        id: 'closed',
                        label: `Closed (${rfqs.filter((r) => ['closed', 'finalized'].includes(r.status)).length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setRfqFilter(f.id)}
                      className={`px-3.5 py-1.5 rounded-[6px] text-xs font-bold border transition btn-press ${
                        rfqFilter === f.id
                          ? 'bg-gradient-to-r from-[#102746] to-[#078F91] text-white border-[#078F91]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                  <div className="divide-y divide-slate-100">
                    {(() => {
                      const filteredRfqs = rfqs.filter((r) => {
                        const isClosed = ['closed', 'finalized'].includes(r.status);
                        if (rfqFilter === 'open') return !isClosed && !r.hasQuoted;
                        if (rfqFilter === 'quoted')
                          return (
                            !isClosed &&
                            (isBuyer ? (r.quotesReceivedCount ?? 0) > 0 : r.hasQuoted)
                          );
                        if (rfqFilter === 'closed') return isClosed;
                        return true;
                      });
                      if (filteredRfqs.length === 0) {
                        return (
                          <div className="p-12 text-center text-xs text-slate-400">
                            No requirements found in this tab.
                          </div>
                        );
                      }
                      return filteredRfqs.map((r) => {
                        const isClosed = ['closed', 'finalized'].includes(r.status);
                        return (
                          <div
                            key={r.id}
                            className="p-5 flex flex-wrap items-center justify-between gap-4 text-xs hover:bg-slate-50/70"
                          >
                            <div>
                              <div className="font-bold text-[#102746]">
                                {r.rfqNumber} · {r.title}
                              </div>
                              <div className="text-slate-500 mt-0.5">
                                {r.hospitalName} · {r.quantity} {r.unit} · Budget:{' '}
                                <span className="font-semibold text-[#102746]">
                                  {fmtINR(r.targetBudget)}
                                </span>
                                {!isBuyer && r.myQuotation && (
                                  <span className="ml-2 text-[#078F91] font-bold">
                                    · Your Quote: {fmtINR(r.myQuotation.totalPrice)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2.5 py-1 rounded-[6px] font-semibold capitalize ${
                                  isClosed
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-[#E6F6F6] text-[#078F91]'
                                }`}
                              >
                                {r.status || 'open'}
                              </span>
                              {isBuyer ? (
                                <button
                                  onClick={() => handleOpenCompare(r)}
                                  className="px-3 py-1.5 rounded-[6px] bg-[#102746] text-white font-semibold btn-press"
                                >
                                  Quotes ({r.quotesReceivedCount ?? 0})
                                </button>
                              ) : r.myQuotation?.status === 'accepted' ? (
                                <span className="px-3 py-1.5 rounded-[6px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                  Awarded ✓
                                </span>
                              ) : !isClosed ? (
                                <button
                                  onClick={() => openQuoteModal(r)}
                                  className={`px-3 py-1.5 rounded-[6px] font-semibold btn-press ${
                                    r.hasQuoted
                                      ? 'bg-[#102746] hover:bg-[#1B3D6B] text-white'
                                      : 'bg-[#078F91] hover:bg-[#056C6E] text-white'
                                  }`}
                                >
                                  {r.hasQuoted ? 'Edit Quote' : 'Submit Quote'}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: VENDOR PRODUCTS */}
            {tab === 'products' && !isBuyer && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {vendorProducts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-[6px] border border-slate-200 overflow-hidden hover-lift"
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-36 object-cover"
                    />
                    <div className="p-4 space-y-1">
                      <div className="text-[10px] text-[#078F91] font-semibold truncate">
                        {p.categoryName}
                        {p.subcategory ? ` · ${p.subcategory}` : ''} · {p.sku}
                      </div>
                      <div className="text-xs font-bold text-slate-900 line-clamp-2">
                        {p.name}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {fmtINR(p.price)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB: ORDERS */}
            {tab === 'orders' && (
              <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                <div className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400">
                      No orders yet.
                    </div>
                  ) : (
                    orders.map((o) => (
                      <div
                        key={o.id}
                        className="p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            {o.orderNumber} · {o.productName}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {o.hospitalName} · {fmtINR(o.totalAmount)} ·{' '}
                            <span className="font-semibold text-[#078F91]">
                              {o.statusDisplay}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {!isBuyer &&
                            o.status === 'awaiting_vendor_confirmation' && (
                              <button
                                onClick={() =>
                                  handleOrderAction(o.id, 'acknowledge')
                                }
                                className="px-3 py-1.5 rounded-[6px] bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 btn-press"
                              >
                                <Check className="w-3.5 h-3.5" /> Acknowledge
                              </button>
                            )}
                          {!isBuyer && o.status === 'acknowledged' && (
                            <button
                              onClick={() =>
                                handleOrderAction(o.id, 'processing')
                              }
                              className="px-3 py-1.5 rounded-[6px] bg-[#102746] text-white font-semibold inline-flex items-center gap-1 btn-press"
                            >
                              Start Processing
                            </button>
                          )}
                          {!isBuyer &&
                            (o.status === 'acknowledged' ||
                              o.status === 'processing') && (
                              <button
                                onClick={() =>
                                  handleOrderAction(o.id, 'dispatch')
                                }
                                className="px-3 py-1.5 rounded-[6px] bg-[#0284C7] text-white font-semibold inline-flex items-center gap-1 btn-press"
                              >
                                <Truck className="w-3.5 h-3.5" /> Dispatch
                              </button>
                            )}
                          {!isBuyer && o.status === 'dispatched' && (
                            <button
                              onClick={() =>
                                handleOrderAction(o.id, 'mark-delivered')
                              }
                              className="px-3 py-1.5 rounded-[6px] bg-[#078F91] text-white font-semibold inline-flex items-center gap-1 btn-press"
                            >
                              <Check className="w-3.5 h-3.5" /> Mark Delivered
                            </button>
                          )}
                          {isBuyer &&
                            (o.status === 'delivered' ||
                              o.status === 'dispatched') && (
                              <button
                                onClick={() =>
                                  handleOrderAction(o.id, 'confirm-delivery')
                                }
                                className="px-3 py-1.5 rounded-[6px] bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 btn-press"
                              >
                                <Check className="w-3.5 h-3.5" /> Confirm Delivery
                              </button>
                            )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB: B2B CHAT */}
            {tab === 'chat' && (
              <div className="bg-white rounded-[6px] border border-slate-200 grid grid-cols-1 md:grid-cols-3 h-[540px] overflow-hidden">
                <div className="border-r border-slate-200 overflow-y-auto">
                  <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-700">
                    Conversations ({conversations.length})
                  </div>
                  {conversations.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No conversations yet.
                    </div>
                  ) : (
                    conversations.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setActiveConvId(c.id)}
                        className={`w-full text-left px-4 py-3.5 border-b border-slate-100 transition ${
                          activeConvId === c.id
                            ? 'bg-teal-50/80'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {isBuyer ? c.vendorName : c.buyerName}
                          </span>
                          {c.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#E99A27] text-white text-[10px] font-bold">
                              {c.unreadCount}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {c.lastMessage || c.subject}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="md:col-span-2 flex flex-col">
                  <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-slate-50/50">
                    {messages.map((m) => {
                      const mine = m.senderId === session.user.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[75%] px-3.5 py-2.5 rounded-[6px] text-xs shadow-sm ${
                              mine
                                ? 'bg-[#102746] text-white'
                                : 'bg-white border border-slate-200 text-slate-800'
                            }`}
                          >
                            <div className="text-[10px] opacity-70 mb-0.5 font-semibold">
                              {m.senderName}
                            </div>
                            <div>{m.content}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleSendMessage}
                    className="p-3 border-t border-slate-200 bg-white flex gap-2"
                  >
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 px-3 py-2 rounded-[6px] border border-slate-200 text-xs focus:border-[#078F91] outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!activeConvId || !chatText.trim()}
                      className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
                    >
                      <Send className="w-3.5 h-3.5" /> Send
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB: NOTIFICATIONS */}
            {tab === 'notifications' && (
              <div className="bg-white rounded-[6px] border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Notifications ({notifications.length})
                  </span>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-[#078F91] hover:underline inline-flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all as read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400">
                      No notifications yet.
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
                          <div className="font-bold text-slate-900">
                            {n.title}
                          </div>
                          <div className="text-slate-600 mt-0.5">{n.body}</div>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {new Date(n.createdAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                        {!n.isRead && (
                          <button
                            onClick={() => handleMarkRead(n.id)}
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
            )}
          </div>
        </main>
      </div>

      {/* Buyer Post RFQ Modal (1:1 Matched with Flutter Mobile RFQ Sheet) */}
      {rfqModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-5 py-4 bg-[#102746] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">
                    Request for Quotation (RFQ)
                  </h3>
                  <p className="text-[11px] text-cyan-200">
                    Direct B2B procurement requisition for verified suppliers
                  </p>
                </div>
                <button onClick={() => setRfqModalOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={handlePostRfq}
                className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto"
              >
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Required Equipment / Product *
                  </label>
                  <input
                    name="productName"
                    required
                    placeholder="e.g. 4K Laparoscopy Tower / Multipara Monitor"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Quantity *
                    </label>
                    <input
                      name="quantity"
                      type="number"
                      min="1"
                      defaultValue={1}
                      required
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unit Type
                    </label>
                    <select
                      name="unit"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none bg-white"
                    >
                      <option value="Units / Sets">Units / Sets</option>
                      <option value="Complete System">Complete System</option>
                      <option value="Boxes">Boxes</option>
                      <option value="Pieces">Pieces</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Required By Date *
                    </label>
                    <input
                      name="neededByDate"
                      type="date"
                      required
                      defaultValue={
                        new Date(Date.now() + 14 * 86400 * 1000)
                          .toISOString()
                          .slice(0, 10)
                      }
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Budget (₹)
                    </label>
                    <input
                      name="targetPrice"
                      type="number"
                      placeholder="Optional estimate"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Delivery Location &amp; Dock *
                  </label>
                  <input
                    name="deliveryLocation"
                    required
                    placeholder="e.g. Central Receiving Bay, Ground Floor"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Technical Specifications / Certifications Needed
                  </label>
                  <textarea
                    name="specifications"
                    rows={3}
                    placeholder="Specify certifications (ISO 13485, CE, CDSCO), required warranty period, or AMC inclusions..."
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Attach Specs PDF / Images / BoQ (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      value={rfqAttachmentUrl}
                      onChange={(e) => setRfqAttachmentUrl(e.target.value)}
                      placeholder="Upload file or paste document URL..."
                      className="flex-1 px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                    />
                    <label className="px-3 py-2 rounded-[6px] border border-[#078F91] text-[#078F91] hover:bg-teal-50 font-semibold cursor-pointer shrink-0">
                      {uploadingFile ? 'Uploading...' : 'Browse'}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            handleFileUpload(
                              f,
                              '/chats/upload-attachment',
                              setRfqAttachmentUrl,
                            );
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRfqModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] text-white font-semibold"
                  >
                    Submit Procurement Requirement →
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Vendor Submit Commercial Quotation Modal (1:1 Matched with Mobile) */}
      {quoteTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-5 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">
                    {quoteTarget.myQuotation
                      ? 'Edit Commercial Quotation'
                      : 'Submit Commercial Quotation'}
                  </h3>
                  <p className="text-[11px] text-cyan-100">
                    Bid for {quoteTarget.rfqNumber}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setQuoteTarget(null);
                    setQuoteUnitPrice('');
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={handleSubmitQuote}
                className="p-5 space-y-3.5 text-xs max-h-[78vh] overflow-y-auto"
              >
                <div className="p-3.5 rounded-[6px] bg-[#EEF3F9] border border-slate-200 space-y-1">
                  <div className="font-extrabold text-[#102746] text-sm">
                    {quoteTarget.title}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Buyer: <span className="font-semibold">{quoteTarget.hospitalName}</span> · Needed:{' '}
                    <span className="font-semibold">
                      {quoteTarget.quantity} {quoteTarget.unit}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Delivery Location: {quoteTarget.location || quoteTarget.deliveryLocation || 'Hospital Receiving Dock'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unit Price (₹) *
                    </label>
                    <input
                      name="unitPrice"
                      type="number"
                      min="1"
                      required
                      value={quoteUnitPrice}
                      onChange={(e) => setQuoteUnitPrice(e.target.value)}
                      placeholder="e.g. 80000"
                      className="w-full h-[38px] px-3 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Total Value ({quoteTarget.quantity || 1} {quoteTarget.unit})
                    </label>
                    <div className="h-[38px] px-3 rounded-[6px] bg-[#EEF3F9] border border-slate-200 flex items-center text-sm font-extrabold text-[#102746]">
                      {fmtINR(
                        (Number(quoteUnitPrice) || 0) *
                          Number(quoteTarget.quantity || 1),
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Delivery Time (Days) *
                    </label>
                    <input
                      name="deliveryDays"
                      type="number"
                      min="1"
                      required
                      defaultValue={quoteTarget.myQuotation?.deliveryDays ?? ''}
                      placeholder="e.g. 7"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Warranty (Months) *
                    </label>
                    <input
                      name="warrantyMonths"
                      type="number"
                      min="0"
                      required
                      defaultValue={quoteTarget.myQuotation?.warrantyMonths ?? ''}
                      placeholder="e.g. 24"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Payment Terms *
                  </label>
                  <input
                    name="paymentTerms"
                    required
                    defaultValue={quoteTarget.myQuotation?.paymentTerms ?? ''}
                    placeholder="e.g. 30% Advance, balance against 45-day institutional invoice"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Additional Notes / Service Inclusions
                  </label>
                  <textarea
                    name="additionalNotes"
                    rows={3}
                    defaultValue={quoteTarget.myQuotation?.additionalNotes ?? ''}
                    placeholder="AMC, installation & calibration inclusions..."
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteTarget(null);
                      setQuoteUnitPrice('');
                    }}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] text-white font-semibold btn-press"
                  >
                    {quoteTarget.myQuotation
                      ? 'Update Quotation'
                      : 'Send Commercial Quotation'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Buyer Compare Quotes Modal (1:1 Matched with Mobile) */}
      {compareRfq &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-5 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">
                    Compare Quotations — {compareRfq.rfqNumber}
                  </h3>
                  <p className="text-[11px] text-cyan-100">
                    {compareRfq.title} · {compareRfq.quantity} {compareRfq.unit}
                  </p>
                </div>
                <button onClick={() => setCompareRfq(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto text-xs">
                {compareQuotes.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    No vendor quotations received yet.
                  </div>
                ) : (
                  compareQuotes.map((q) => (
                    <div
                      key={q.id}
                      className="p-4 rounded-[6px] border border-slate-200 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-extrabold text-[#102746] text-sm">
                            {q.vendorName}
                          </div>
                          <div className="text-lg font-extrabold text-[#078F91] mt-0.5">
                            {fmtINR(q.totalPrice)}
                            <span className="text-[11px] font-medium text-slate-400 ml-2">
                              ({fmtINR(q.unitPrice)} / unit × {q.quantity})
                            </span>
                          </div>
                        </div>
                        {q.status === 'pending' ? (
                          <button
                            onClick={() => handleAcceptQuote(q.id)}
                            className="px-3.5 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white font-bold shrink-0 btn-press"
                          >
                            Place Order
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-[6px] bg-slate-100 font-semibold capitalize">
                            {q.status}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-[6px] bg-slate-50 text-center">
                        <div>
                          <div className="text-[10px] text-slate-400">Delivery</div>
                          <div className="font-bold text-[#102746]">{q.deliveryDays} days</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Warranty</div>
                          <div className="font-bold text-[#102746]">{q.warrantyMonths} months</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Status</div>
                          <div className="font-bold text-[#078F91] capitalize">{q.status}</div>
                        </div>
                      </div>
                      {q.paymentTerms && (
                        <div className="text-[11px] font-semibold text-[#102746]">
                          Payment Terms: <span className="font-normal text-slate-600">{q.paymentTerms}</span>
                        </div>
                      )}
                      {q.additionalNotes && (
                        <div className="text-[11px] text-slate-500">
                          {q.additionalNotes}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
      {/* Vendor Publish Product Modal (1:1 Matched with Flutter Mobile Sheet) */}
      {productModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-5 py-4 bg-[#102746] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">Publish New Product</h3>
                  <p className="text-[11px] text-cyan-200">
                    List equipment for hospital institutional procurement
                  </p>
                </div>
                <button onClick={() => setProductModalOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={handleAddVendorProduct}
                className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto"
              >
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Product Photograph *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      value={prodImageUrl}
                      onChange={(e) => setProdImageUrl(e.target.value)}
                      placeholder="Upload device photo or pick sample below..."
                      className="flex-1 px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                    />
                    <label className="px-3 py-2 rounded-[6px] border border-[#078F91] text-[#078F91] hover:bg-teal-50 font-semibold cursor-pointer shrink-0">
                      {uploadingFile ? 'Uploading...' : 'Gallery'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            handleFileUpload(
                              f,
                              '/vendor/products/upload-image',
                              setProdImageUrl,
                            );
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      {
                        label: 'Ultrasound',
                        url: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
                      },
                      {
                        label: 'CT Scanner',
                        url: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800&auto=format&fit=crop&q=80',
                      },
                      {
                        label: 'Nitrile Gloves',
                        url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80',
                      },
                      {
                        label: 'ICU Monitor',
                        url: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=800&auto=format&fit=crop&q=80',
                      },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setProdImageUrl(s.url)}
                        className="px-2.5 py-1 rounded-[6px] border border-slate-200 hover:border-[#078F91] hover:bg-teal-50 text-[11px] font-medium text-slate-600"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    name="name"
                    required
                    placeholder="e.g. Mindray Resona 7 Color Doppler Ultrasound"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Healthcare Category *
                    </label>
                    <select
                      name="categoryId"
                      value={prodCategoryId}
                      onChange={(e) => {
                        setProdCategoryId(e.target.value);
                        setProdSubcategory('');
                        setCustomProdSubcategory('');
                      }}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none bg-white"
                    >
                      {categories.length > 0 ? (
                        categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="cat_diagnostic">Diagnostic Equipment</option>
                          <option value="cat_imaging">Imaging &amp; Radiology</option>
                          <option value="cat_surgical">Surgical Instruments</option>
                          <option value="cat_icu">ICU &amp; Critical Care</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Subcategory
                    </label>
                    <select
                      name="subcategory"
                      value={prodSubcategory}
                      onChange={(e) => setProdSubcategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none bg-white"
                    >
                      <option value="">Select subcategory (optional)</option>
                      {(
                        categories.find((c) => c.id === prodCategoryId)
                          ?.subcategories || []
                      ).map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                      <option value="__custom__">+ Add new subcategory...</option>
                    </select>
                  </div>
                </div>
                {prodSubcategory === '__custom__' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      New Subcategory Name *
                    </label>
                    <input
                      value={customProdSubcategory}
                      onChange={(e) => setCustomProdSubcategory(e.target.value)}
                      required
                      placeholder="e.g. Portable Color Doppler"
                      className="w-full px-3 py-2 rounded-[6px] border border-teal-400 outline-none focus:border-[#078F91]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Brand / OEM *
                    </label>
                    <input
                      name="brand"
                      required
                      placeholder="e.g. Apex Medical"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unit of Measure *
                    </label>
                    <select
                      name="unit"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none bg-white"
                    >
                      <option value="Units">Units</option>
                      <option value="Complete System">Complete System</option>
                      <option value="Complete Set">Complete Set</option>
                      <option value="Box of 100">Box of 100</option>
                      <option value="Pieces">Pieces</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unit Price (₹) *
                    </label>
                    <input
                      name="price"
                      type="number"
                      required
                      placeholder="45000"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Min Order Qty (MOQ)
                    </label>
                    <input
                      name="minOrderQuantity"
                      type="number"
                      min="1"
                      defaultValue={1}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Available Stock Quantity *
                  </label>
                  <input
                    name="stockQuantity"
                    type="number"
                    min="0"
                    defaultValue={100}
                    required
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Technical Specifications &amp; Inclusions
                  </label>
                  <textarea
                    name="description"
                    rows={3}
                    placeholder="Enter technical specifications, operating voltage, sensor range, warranty terms..."
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-[6px] bg-gradient-to-r from-[#102746] to-[#078F91] text-white font-semibold"
                  >
                    Publish Product to Catalog
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      <ConfirmLogoutModal
        open={logoutModalOpen}
        userName={session.user.name}
        userEmail={session.user.email}
        roleLabel={isBuyer ? 'Hospital Buyer Portal' : 'Medical Vendor Portal'}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          onLogout();
        }}
      />
    </div>
  );
}
