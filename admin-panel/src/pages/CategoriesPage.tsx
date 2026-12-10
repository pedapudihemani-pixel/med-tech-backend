import { FormEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import { AdminCategory } from '../api/adminApi';

interface Props {
  categories: AdminCategory[];
  loading: boolean;
  onCreate: (payload: Record<string, unknown>) => Promise<void>;
  onUpdate: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onDelete: (cat: AdminCategory) => Promise<void>;
}

export function CategoriesPage({
  categories,
  loading,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [subInput, setSubInput] = useState('');
  const [saving, setSaving] = useState(false);

  const safeCategories = Array.isArray(categories) ? categories : [];

  const filtered = safeCategories.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q) ||
      (c.subcategories || []).some((s) => String(s).toLowerCase().includes(q))
    );
  });

  function openCreate() {
    setEditing(null);
    setSubcategories([]);
    setSubInput('');
    setModalOpen(true);
  }

  function openEdit(cat: AdminCategory) {
    setEditing(cat);
    setSubcategories([...(cat.subcategories || [])]);
    setSubInput('');
    setModalOpen(true);
  }

  function addSubcategory() {
    const val = subInput.trim();
    if (!val) return;
    if (!subcategories.includes(val)) {
      setSubcategories((prev) => [...prev, val]);
    }
    setSubInput('');
  }

  function removeSubcategory(name: string) {
    setSubcategories((prev) => prev.filter((s) => s !== name));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      imageUrl: String(fd.get('imageUrl') || '').trim(),
      itemCount: Number(fd.get('itemCount') || 0),
      sortOrder: Number(fd.get('sortOrder') || categories.length + 1),
      subcategories,
    };
    try {
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories or subcategories..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#078F91] outline-none"
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-500">
            {filtered.length} Categories ·{' '}
            {filtered.reduce(
              (sum, c) => sum + (c.subcategories?.length || 0),
              0,
            )}{' '}
            Subcategories
          </span>
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#078F91] hover:bg-[#056C6E] text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Add Category
          </button>
        </div>
      </div>

      {/* Category Grid */}
      {loading ? (
        <div className="py-20 text-center text-sm text-slate-400">
          Loading categories &amp; subcategories...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-xs text-slate-400">
          No matching categories found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((cat, idx) => (
            <div
              key={cat.id}
              style={{ ['--delay' as any]: `${idx * 45}ms` }}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover-lift animate-card-in overflow-hidden flex flex-col"
            >
              <div className="relative h-32 bg-slate-100">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[11px] font-bold backdrop-blur-sm">
                  {cat.itemCount} items
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">{cat.id}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">
                    {cat.description}
                  </p>

                  <div className="pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                      <Tag className="w-3 h-3" /> Subcategories (
                      {cat.subcategories?.length || 0})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(cat.subcategories || []).length > 0 ? (
                        cat.subcategories!.map((sub) => (
                          <span
                            key={sub}
                            className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-[11px] font-medium ring-1 ring-teal-600/15"
                          >
                            {sub}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-300">
                          No subcategories added
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openEdit(cat)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => onDelete(cat)}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Category Modal (portaled to document.body) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
            <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  {editing
                    ? `Edit Category: ${editing.name}`
                    : 'Create Medical Category'}
                </h3>
                <p className="text-[11px] text-cyan-200">
                  Manage category details and nested subcategories
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto"
            >
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Category Name
                </label>
                <input
                  name="name"
                  required
                  defaultValue={editing?.name || ''}
                  placeholder="e.g. Rehabilitation & Physiotherapy"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  defaultValue={editing?.description || ''}
                  placeholder="Short description shown on Flutter categories screen"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Item Count Display
                  </label>
                  <input
                    name="itemCount"
                    type="number"
                    min="0"
                    defaultValue={editing?.itemCount ?? 0}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Sort Order
                  </label>
                  <input
                    name="sortOrder"
                    type="number"
                    min="1"
                    defaultValue={editing?.sortOrder ?? categories.length + 1}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Cover Image URL
                </label>
                <input
                  name="imageUrl"
                  defaultValue={
                    editing?.imageUrl ||
                    'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&auto=format&fit=crop&q=80'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                />
              </div>

              {/* Subcategories Tag Builder */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Subcategories ({subcategories.length})
                </label>
                <div className="flex gap-2">
                  <input
                    value={subInput}
                    onChange={(e) => setSubInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSubcategory();
                      }
                    }}
                    placeholder="Type subcategory name & press Enter..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                  <button
                    type="button"
                    onClick={addSubcategory}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                  >
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {subcategories.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-semibold ring-1 ring-teal-600/20"
                    >
                      {sub}
                      <button
                        type="button"
                        onClick={() => removeSubcategory(sub)}
                        className="text-[#078F91] hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {subcategories.length === 0 && (
                    <span className="text-[11px] text-slate-400">
                      No subcategories yet. Add one above.
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#078F91] hover:bg-[#056C6E] text-white font-semibold"
                >
                  {saving
                    ? 'Saving...'
                    : editing
                      ? 'Save Changes'
                      : 'Create Category'}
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
