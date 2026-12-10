import { FormEvent, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { AdminCategory, AdminProduct } from '../api/adminApi';

interface Props {
  products: AdminProduct[];
  categories: AdminCategory[];
  loading: boolean;
  search: string;
  onSearchChange: (q: string) => void;
  onToggleTrending: (id: string) => void;
  onDelete: (p: AdminProduct) => void;
  onCreate: (payload: Record<string, unknown>) => Promise<void>;
  onOpenCategories?: () => void;
}

const fmtINR = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export function ProductsPage({
  products,
  categories,
  loading,
  search,
  onSearchChange,
  onToggleTrending,
  onDelete,
  onCreate,
  onOpenCategories,
}: Props) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formCategoryId, setFormCategoryId] = useState<string>('');
  const [formSubcategory, setFormSubcategory] = useState<string>('');
  const [customSubcategory, setCustomSubcategory] = useState<string>('');

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeProducts = Array.isArray(products) ? products : [];

  const activeFormCategoryId = formCategoryId || safeCategories[0]?.id || '';
  const formSubcategories = useMemo(() => {
    const cat = safeCategories.find((c) => c.id === activeFormCategoryId);
    return cat?.subcategories || [];
  }, [safeCategories, activeFormCategoryId]);

  // Dynamic subcategories based on selected category pill
  const availableSubcategories = useMemo(() => {
    if (selectedCategoryId === 'all') {
      const set = new Set<string>();
      safeCategories.forEach((c) =>
        (c.subcategories || []).forEach((s) => set.add(s)),
      );
      return Array.from(set);
    }
    const cat = safeCategories.find((c) => c.id === selectedCategoryId);
    return cat?.subcategories || [];
  }, [safeCategories, selectedCategoryId]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return safeProducts.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (productTypeFilter === 'trending' && !p.isTrending) return false;
      if (productTypeFilter === 'quote_only' && !p.isQuoteOnly) return false;
      if (productTypeFilter === 'in_stock' && (p.stockQuantity || 0) <= 0)
        return false;
      if (selectedSubcategory !== 'all') {
        const sub = selectedSubcategory.toLowerCase();
        if (p.subcategory) {
          if (p.subcategory.toLowerCase() !== sub) return false;
        } else {
          const hay = `${p.name} ${p.brand} ${p.categoryName}`.toLowerCase();
          const tokens = sub.split(/\s+/).filter((t) => t.length > 2);
          const matchesSub = tokens.some((t) => hay.includes(t));
          if (!matchesSub && selectedCategoryId === 'all') return false;
        }
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${p.name} ${p.brand} ${p.sku} ${p.vendor} ${p.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    safeProducts,
    selectedCategoryId,
    productTypeFilter,
    selectedSubcategory,
    search,
  ]);

  const hasActiveFilters =
    selectedCategoryId !== 'all' ||
    productTypeFilter !== 'all' ||
    selectedSubcategory !== 'all' ||
    search.trim() !== '';

  function clearFilters() {
    setSelectedCategoryId('all');
    setProductTypeFilter('all');
    setSelectedSubcategory('all');
    onSearchChange('');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(fd.entries());
    body.categoryId = activeFormCategoryId;
    const resolvedSub =
      formSubcategory === '__custom__'
        ? customSubcategory.trim()
        : formSubcategory.trim();
    if (resolvedSub) {
      body.subcategory = resolvedSub;
    } else {
      delete body.subcategory;
    }
    body.isTrending = (
      e.currentTarget.elements.namedItem('isTrending') as HTMLInputElement
    ).checked;
    try {
      await onCreate(body);
      setModalOpen(false);
      setFormSubcategory('');
      setCustomSubcategory('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Row 1: Horizontal Circular Category Pills (Matching Reference UI) */}
      <div className="bg-white rounded-[6px] border border-slate-200/80 p-4 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2.5">
          <button
            onClick={() => {
              setSelectedCategoryId('all');
              setSelectedSubcategory('all');
            }}
            className={`px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all btn-press shrink-0 ${
              selectedCategoryId === 'all'
                ? 'bg-[#102746] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            All
          </button>

          {safeCategories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setSelectedSubcategory('all');
                }}
                className={`px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all btn-press shrink-0 ${
                  active
                    ? 'bg-[#102746] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Row 2: Crisp 6px Filter Dropdowns + Clear Filters + Search + Add */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Products Filter Dropdown */}
            <div className="relative">
              <select
                value={productTypeFilter}
                onChange={(e) => setProductTypeFilter(e.target.value)}
                className="appearance-none bg-white border border-slate-300 focus:border-[#102746] focus:ring-2 focus:ring-[#102746]/15 rounded-[6px] pl-3.5 pr-9 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer transition"
              >
                <option value="all">Products &amp; Equipment</option>
                <option value="trending">Trending Only</option>
                <option value="quote_only">Quote Only (RFQ)</option>
                <option value="in_stock">In Stock Only</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-2.5" />
            </div>

            {/* Subcategories Dropdown */}
            <div className="relative">
              <select
                value={selectedSubcategory}
                onChange={(e) => setSelectedSubcategory(e.target.value)}
                className="appearance-none bg-white border border-slate-300 focus:border-[#102746] focus:ring-2 focus:ring-[#102746]/15 rounded-[6px] pl-3.5 pr-9 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer transition min-w-[180px]"
              >
                <option value="all">All subcategories</option>
                {availableSubcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-2.5" />
            </div>

            {/* Clear Filters */}
            <button
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              className={`px-3 py-2 rounded-[6px] text-xs font-semibold transition ${
                hasActiveFilters
                  ? 'text-slate-800 hover:bg-slate-100 cursor-pointer'
                  : 'text-slate-400 cursor-default'
              }`}
            >
              Clear filters
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search equipment..."
                className="w-full pl-9 pr-3 py-2 rounded-[6px] border border-slate-200 text-xs focus:border-[#078F91] outline-none"
              />
            </div>
            {onOpenCategories && (
              <button
                onClick={onOpenCategories}
                className="px-3.5 py-2 rounded-[6px] border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold btn-press"
              >
                Manage Categories
              </button>
            )}
            <button
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white text-xs font-semibold flex items-center gap-1.5 btn-press"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Visual 4-Column Product Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-72 rounded-[6px] border border-slate-200 animate-shimmer"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white rounded-[6px] border border-slate-200 p-16 text-center space-y-2">
          <div className="text-sm font-bold text-slate-700">
            No products match your current filter
          </div>
          <p className="text-xs text-slate-400">
            Try selecting another category pill or click Clear filters.
          </p>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="mt-2 px-4 py-2 rounded-[6px] bg-[#102746] text-white text-xs font-semibold btn-press"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredProducts.map((p, idx) => (
            <div
              key={p.id}
              style={{ ['--delay' as any]: `${idx * 40}ms` }}
              className="bg-white rounded-[6px] border border-slate-200/90 shadow-sm hover-lift animate-card-in overflow-hidden flex flex-col group"
            >
              {/* Product Image Stage */}
              <div className="relative h-44 bg-slate-100 overflow-hidden">
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <button
                  onClick={() => onToggleTrending(p.id)}
                  title="Toggle Trending"
                  className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[10px] font-bold backdrop-blur-sm transition ${
                    p.isTrending
                      ? 'bg-amber-500 text-white shadow'
                      : 'bg-white/90 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Star className="w-3 h-3 fill-current" />
                  {p.isTrending ? 'Trending' : 'Standard'}
                </button>
                <button
                  onClick={() => onDelete(p)}
                  title="Delete Product"
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-[6px] bg-white/90 text-rose-600 hover:bg-rose-600 hover:text-white shadow-sm transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Product Details */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-[6px] bg-cyan-50 text-cyan-800 text-[10px] font-semibold truncate">
                      {p.categoryName}
                      {p.subcategory ? ` · ${p.subcategory}` : ''}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {p.sku}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
                    {p.name}
                  </h4>
                  <div className="text-[11px] text-slate-500 truncate">
                    {p.brand} · {p.vendor}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {fmtINR(p.price)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      per {p.unit}
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-[6px] bg-slate-100 text-slate-700 text-[10px] font-bold">
                    Stock: {p.stockQuantity}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Product Modal (Portaled to document.body) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <h3 className="font-bold text-sm">Add Medical Product</h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-[6px] hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Product Name
                  </label>
                  <input
                    name="name"
                    required
                    placeholder="GE Logiq P9 Ultrasound"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Brand
                    </label>
                    <input
                      name="brand"
                      required
                      placeholder="GE HealthCare"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Category *
                    </label>
                    <select
                      name="categoryId"
                      value={activeFormCategoryId}
                      onChange={(e) => {
                        setFormCategoryId(e.target.value);
                        setFormSubcategory('');
                        setCustomSubcategory('');
                      }}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91] bg-white"
                    >
                      {safeCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Subcategory
                  </label>
                  <select
                    name="subcategory"
                    value={formSubcategory}
                    onChange={(e) => setFormSubcategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91] bg-white"
                  >
                    <option value="">Select subcategory (optional)</option>
                    {formSubcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    <option value="__custom__">+ Add new subcategory...</option>
                  </select>
                  {formSubcategory === '__custom__' && (
                    <input
                      value={customSubcategory}
                      onChange={(e) => setCustomSubcategory(e.target.value)}
                      required
                      placeholder="Enter new subcategory name..."
                      className="mt-2 w-full px-3 py-2 rounded-[6px] border border-teal-400 outline-none focus:border-[#078F91]"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Unit Price (₹) *
                    </label>
                    <input
                      name="price"
                      type="number"
                      required
                      placeholder="45000"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Min Order Qty (MOQ)
                    </label>
                    <input
                      name="minOrderQuantity"
                      type="number"
                      min="1"
                      defaultValue={1}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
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
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Available Stock Qty *
                    </label>
                    <input
                      name="stockQuantity"
                      type="number"
                      defaultValue={100}
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Product Image URL
                  </label>
                  <input
                    name="imageUrl"
                    placeholder="https://images.unsplash.com/..."
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Description
                  </label>
                  <textarea
                    name="description"
                    rows={2}
                    placeholder="Key clinical specifications..."
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 outline-none focus:border-[#078F91]"
                  />
                </div>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="isTrending" defaultChecked />
                  <span className="font-medium text-slate-700">
                    Feature in Trending Products carousel
                  </span>
                </label>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white font-semibold"
                  >
                    {saving ? 'Saving...' : 'Publish Product'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
