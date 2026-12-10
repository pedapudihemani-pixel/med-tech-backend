export interface AdminUser {
  id: string;
  role: 'buyer' | 'vendor' | 'admin';
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  avatarUrl: string | null;
  hospitalName: string | null;
  hospitalRegNo: string | null;
  bedCount: number | null;
  companyName: string | null;
  businessType: string | null;
  certifications: string[] | null;
  gstin: string | null;
  isVerified: boolean;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  verificationNotes: string | null;
  unreadNotificationsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardData {
  stats: {
    totalUsers: number;
    totalBuyers: number;
    totalVendors: number;
    pendingVerifications: number;
    approvedAccounts: number;
    rejectedAccounts: number;
    activeSessions: number;
    resetRequests: number;
    totalProducts?: number;
    openRfqs?: number;
    totalOrders?: number;
    totalOrderVolume?: number;
    gmvTotal?: number;
    escrowBalanceHeld?: number;
    pendingHospitalApprovals?: number;
    pendingVendorApprovals?: number;
  };
  recentUsers: AdminUser[];
  pendingUsers: AdminUser[];
}

export interface EscrowItem {
  orderId: string;
  orderNumber: string;
  hospitalName: string;
  vendorName: string;
  productName: string;
  orderStatus: string;
  totalAmount: number;
  heldAmount: number;
  releasedAmount: number;
  refundedAmount: number;
  escrowStatus: string;
  orderDate: string;
}

export interface EscrowData {
  summary: {
    escrowBalanceHeld: number;
    totalReleased: number;
    totalRefunded: number;
    totalGmv: number;
  };
  items: EscrowItem[];
}

export interface AdminCategory {
  id: string;
  name: string;
  description: string;
  itemCount: number;
  imageUrl: string;
  subcategories: string[] | null;
  sortOrder: number;
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  categoryId: string;
  categoryName: string;
  subcategory?: string | null;
  price: number;
  unit: string;
  stockQuantity: number;
  vendor: string;
  location: string;
  isTrending: boolean;
  isQuoteOnly: boolean;
  imageUrl: string;
  createdAt: string;
}

export interface AdminRequirement {
  id: string;
  rfqNumber: string;
  title: string;
  buyerName: string;
  hospitalName: string;
  location: string;
  quantity: number;
  unit: string;
  targetBudget: number;
  deliveryTargetDate: string;
  status: string;
  isUrgent: boolean;
  quotesCount: number;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  hospitalName: string;
  vendorName: string | null;
  productName: string;
  quantity: number;
  status: string;
  statusDisplay: string;
  totalAmount: number;
  paidAmount: number;
  courierName: string | null;
  trackingNumber: string | null;
  deliveryOtp?: string;
  orderDate: string;
}

export interface CatalogContent {
  categories: {
    id: string;
    name: string;
    description: string;
    itemCount: number;
    imageUrl: string;
    subcategories: string[] | null;
  }[];
  banners: {
    id: string;
    title: string;
    subtitle: string;
    buttonText: string;
    targetTab: string;
    imageUrl: string;
    gradientColors: string[];
    isActive: boolean;
  }[];
  events: {
    id: string;
    title: string;
    theme: string;
    dateDay: string;
    dateMonth: string;
    location: string;
    timing: string;
    attendees: string;
    imageUrl: string;
    registrationsCount: number;
  }[];
}

export interface SessionRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  isRevoked: boolean;
  expiresAt: string;
  createdAt: string;
}

const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1/admin';

const TOKEN_KEY = 'medtech_admin_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const adminApi = {
  login: (email: string, password: string) =>
    request<{
      success: boolean;
      token: string;
      admin: { id: string; name: string; email: string; role: string };
    }>('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request('/logout', { method: 'POST' }),

  me: () =>
    request<{
      success: boolean;
      admin: { userId: string; name: string; email: string };
    }>('/me'),

  getDashboard: () => request<DashboardData>('/dashboard'),

  listUsers: (params: { role?: string; status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params.role) qs.set('role', params.role);
    if (params.status) qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    return request<{ success: boolean; users: AdminUser[] }>(
      `/users?${qs.toString()}`,
    );
  },

  createUser: (payload: Record<string, unknown>) =>
    request<{ success: boolean; user: AdminUser }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (id: string, payload: Record<string, unknown>) =>
    request<{ success: boolean; user: AdminUser }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  approveUser: (id: string, notes?: string) =>
    request<{ success: boolean; user: AdminUser }>(`/users/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    }),

  rejectUser: (id: string, notes?: string) =>
    request<{ success: boolean; user: AdminUser }>(`/users/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    }),

  deleteUser: (id: string) =>
    request<{ success: boolean; message: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),

  listSessions: () =>
    request<{ success: boolean; sessions: SessionRecord[] }>('/sessions'),

  revokeSession: (id: string) =>
    request<{ success: boolean; message: string }>(`/sessions/${id}/revoke`, {
      method: 'PATCH',
    }),

  listProducts: (search?: string) =>
    request<{ success: boolean; products: AdminProduct[] }>(
      `/products${search ? `?search=${encodeURIComponent(search)}` : ''}`,
    ),

  createProduct: (payload: Record<string, unknown>) =>
    request<{ success: boolean; product: AdminProduct }>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleProductTrending: (id: string) =>
    request<{ success: boolean; isTrending: boolean }>(
      `/products/${id}/trending`,
      { method: 'PATCH' },
    ),

  deleteProduct: (id: string) =>
    request<{ success: boolean; message: string }>(`/products/${id}`, {
      method: 'DELETE',
    }),

  listRequirements: () =>
    request<{ success: boolean; requirements: AdminRequirement[] }>(
      '/requirements',
    ),

  closeRequirement: (id: string) =>
    request<{ success: boolean; message: string }>(`/requirements/${id}/close`, {
      method: 'PATCH',
    }),

  listOrders: () =>
    request<{ success: boolean; orders: AdminOrder[] }>('/orders'),

  getCatalogContent: () =>
    request<{ success: boolean } & CatalogContent>('/catalog-content'),

  toggleBanner: (id: string) =>
    request<{ success: boolean; isActive: boolean }>(`/banners/${id}/toggle`, {
      method: 'PATCH',
    }),

  uploadImage: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/upload-image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Image upload failed');
    return data as { success: boolean; imageUrl: string; relativePath: string };
  },

  createBanner: (payload: Record<string, unknown>) =>
    request<{ success: boolean }>('/banners', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBanner: (id: string) =>
    request<{ success: boolean }>(`/banners/${id}`, { method: 'DELETE' }),

  createEvent: (payload: Record<string, unknown>) =>
    request<{ success: boolean }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string) =>
    request<{ success: boolean }>(`/events/${id}`, { method: 'DELETE' }),

  listEscrow: () => request<{ success: boolean } & EscrowData>('/escrow'),

  releaseEscrow: (
    orderId: string,
    payload: {
      amount: number;
      releaseReason: string;
      bankReferenceNumber: string;
    },
  ) =>
    request<{ success: boolean; message: string }>(
      `/escrow/${orderId}/release`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  refundEscrow: (orderId: string, reason: string) =>
    request<{ success: boolean; message: string }>(
      `/escrow/${orderId}/refund`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    ),

  listAuditLogs: () =>
    request<{ success: boolean; logs: AuditLogEntry[] }>('/audit-logs'),

  listCategories: () =>
    request<{ success: boolean; categories: AdminCategory[] }>('/categories'),

  createCategory: (payload: Record<string, unknown>) =>
    request<{ success: boolean; category: AdminCategory }>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: Record<string, unknown>) =>
    request<{ success: boolean; category: AdminCategory }>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string) =>
    request<{ success: boolean; message: string }>(`/categories/${id}`, {
      method: 'DELETE',
    }),

  listChats: () =>
    request<{ success: boolean; conversations: any[] }>('/chats'),

  getChatMessages: (id: string) =>
    request<{ success: boolean; conversation: any; messages: any[] }>(
      `/chats/${id}/messages`,
    ),

  sendChatMessage: (id: string, content: string) =>
    request<{ success: boolean; message: any }>(`/chats/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  listNotifications: () =>
    request<{
      success: boolean;
      unreadCount: number;
      notifications: any[];
    }>('/notifications'),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
};
