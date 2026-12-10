import { ChangeEvent, FormEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  ImagePlus,
  MapPin,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { adminApi, CatalogContent } from '../api/adminApi';

interface Props {
  content: CatalogContent | null;
  loading: boolean;
  onToggleBanner: (id: string) => void;
  onCreateBanner: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteBanner: (id: string, title: string) => Promise<void>;
  onCreateEvent: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteEvent: (id: string, title: string) => Promise<void>;
}

export function CatalogContentPage({
  content,
  loading,
  onToggleBanner,
  onCreateBanner,
  onDeleteBanner,
  onCreateEvent,
  onDeleteEvent,
}: Props) {
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [eventImageUrl, setEventImageUrl] = useState(
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  if (loading || !content) {
    return (
      <div className="py-20 text-center text-sm text-slate-400">
        Loading banners and medical events...
      </div>
    );
  }

  async function handleFileUpload(
    e: ChangeEvent<HTMLInputElement>,
    target: 'banner' | 'event',
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImage(file);
      if (target === 'banner') setBannerImageUrl(res.imageUrl);
      else setEventImageUrl(res.imageUrl);
    } catch (err: any) {
      alert(err.message || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  }

  async function handleBannerSubmit(e: FormEvent) {
    e.preventDefault();
    if (!bannerImageUrl.trim()) return;
    setSaving(true);
    try {
      await onCreateBanner({ imageUrl: bannerImageUrl.trim() });
      setBannerModalOpen(false);
      setBannerImageUrl('');
    } finally {
      setSaving(false);
    }
  }

  async function handleEventSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = Object.fromEntries(fd.entries());
    payload.imageUrl = eventImageUrl.trim();
    payload.isFreePass = (
      e.currentTarget.elements.namedItem('isFreePass') as HTMLInputElement
    ).checked;
    try {
      await onCreateEvent(payload);
      setEventModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* 1. Home Hero Banners — IMAGE ONLY */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Home Hero Banners ({content.banners.length})
            </h3>
            <p className="text-xs text-slate-500">
              Upload banner images directly for the Flutter Home carousel
            </p>
          </div>
          <button
            onClick={() => {
              setBannerImageUrl('');
              setBannerModalOpen(true);
            }}
            className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
          >
            <Plus className="w-4 h-4" /> Add Banner Image
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {content.banners.map((b, idx) => (
            <div
              key={b.id}
              style={{ ['--delay' as any]: `${idx * 45}ms` }}
              className="relative h-44 rounded-[6px] overflow-hidden border border-slate-200 bg-slate-100 shadow-sm hover-lift animate-card-in"
            >
              <img
                src={b.imageUrl}
                alt={b.id}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                <button
                  onClick={() => onToggleBanner(b.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-bold shadow-sm backdrop-blur-sm transition ${
                    b.isActive
                      ? 'bg-emerald-600/90 text-white'
                      : 'bg-slate-900/75 text-slate-200'
                  }`}
                >
                  {b.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  onClick={() => onDeleteBanner(b.id, b.id)}
                  title="Delete Banner"
                  className="p-1.5 rounded-[6px] bg-white/90 text-rose-600 hover:bg-rose-600 hover:text-white shadow-sm transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Upcoming Medical Events — FULL FIELDS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Upcoming Medical Expos &amp; Conferences ({content.events.length})
            </h3>
            <p className="text-xs text-slate-500">
              Healthcare trade shows with dates, venue, timing &amp; Free Pass
              tracking
            </p>
          </div>
          <button
            onClick={() => {
              setEventImageUrl(
                'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
              );
              setEventModalOpen(true);
            }}
            className="px-4 py-2 rounded-[6px] bg-[#102746] hover:opacity-95 text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
          >
            <Plus className="w-4 h-4" /> Add Event
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {content.events.map((e, idx) => (
            <div
              key={e.id}
              style={{ ['--delay' as any]: `${idx * 45}ms` }}
              className="bg-white rounded-[6px] border border-slate-200/80 p-5 shadow-sm hover-lift animate-card-in flex items-start gap-4"
            >
              <div className="w-16 h-16 rounded-[6px] bg-gradient-to-br from-[#102746] to-[#078F91] text-white flex flex-col items-center justify-center shrink-0">
                <span className="text-[10px] font-bold tracking-wider uppercase text-cyan-200">
                  {e.dateMonth || 'TBA'}
                </span>
                <span className="text-sm font-extrabold">
                  {e.dateDay || '--'}
                </span>
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-bold text-slate-900 text-sm">
                    {e.title || 'Medical Expo'}
                  </h4>
                  <button
                    onClick={() => onDeleteEvent(e.id, e.title || e.id)}
                    title="Delete Event"
                    className="p-1.5 rounded-[6px] border border-rose-200 text-rose-600 hover:bg-rose-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {e.theme && <p className="text-xs text-slate-500">{e.theme}</p>}
                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-500">
                  {e.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#078F91]" />{' '}
                      {e.location}
                    </span>
                  )}
                  {e.timing && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#078F91]" />{' '}
                      {e.timing}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#078F91]">
                    <Users className="w-3.5 h-3.5" /> {e.registrationsCount}{' '}
                    App Passes Claimed
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Banner Modal — IMAGE ONLY */}
      {bannerModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-md w-full overflow-hidden animate-modal-pop">
              <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">Add Hero Banner Image</h3>
                  <p className="text-[11px] text-cyan-200">
                    Upload an image file or paste an image URL
                  </p>
                </div>
                <button
                  onClick={() => setBannerModalOpen(false)}
                  className="p-1 rounded-[6px] hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={handleBannerSubmit}
                className="p-6 space-y-4 text-xs"
              >
                <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-[6px] p-6 cursor-pointer bg-slate-50/70 transition text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, 'banner')}
                    className="hidden"
                  />
                  <div className="w-10 h-10 rounded-[6px] bg-teal-50 text-[#078F91] flex items-center justify-center">
                    {uploading ? (
                      <Upload className="w-5 h-5 animate-bounce" />
                    ) : (
                      <ImagePlus className="w-5 h-5" />
                    )}
                  </div>
                  <div className="font-semibold text-slate-700">
                    {uploading
                      ? 'Uploading image...'
                      : 'Click to choose banner image'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    PNG, JPG, or WEBP
                  </div>
                </label>

                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <div className="flex-1 h-px bg-slate-200" />
                  OR PASTE IMAGE URL
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                <input
                  value={bannerImageUrl}
                  onChange={(e) => setBannerImageUrl(e.target.value)}
                  required
                  placeholder="https://example.com/banner.jpg"
                  className="w-full px-3 py-2.5 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                />

                {bannerImageUrl && (
                  <div className="rounded-[6px] overflow-hidden border border-slate-200 h-40 bg-slate-100">
                    <img
                      src={bannerImageUrl}
                      alt="Banner Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setBannerModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploading || !bannerImageUrl.trim()}
                    className="px-5 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] disabled:opacity-50 text-white font-semibold"
                  >
                    {saving ? 'Saving...' : 'Save Banner'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Event Modal — FULL DETAILS + IMAGE UPLOAD */}
      {eventModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop">
            <div className="bg-white rounded-[6px] shadow-2xl max-w-lg w-full overflow-hidden animate-modal-pop">
              <div className="px-6 py-4 bg-gradient-to-r from-[#102746] to-[#078F91] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">Add Medical Event / Expo</h3>
                  <p className="text-[11px] text-cyan-200">
                    Shown in Flutter Upcoming Events &amp; Free Pass flow
                  </p>
                </div>
                <button
                  onClick={() => setEventModalOpen(false)}
                  className="p-1 rounded-[6px] hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form
                onSubmit={handleEventSubmit}
                className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto"
              >
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Event Title
                  </label>
                  <input
                    name="title"
                    required
                    placeholder="Hyderabad MedTech & Hospital Expo 2026"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Theme / Tagline
                  </label>
                  <input
                    name="theme"
                    required
                    placeholder="Smart ICU, Robotics & Digital Diagnostics"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Day(s)
                    </label>
                    <input
                      name="dateDay"
                      required
                      placeholder="14-16"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Month
                    </label>
                    <input
                      name="dateMonth"
                      required
                      placeholder="MAY"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Attendees
                    </label>
                    <input
                      name="attendees"
                      defaultValue="10,000+ Leaders"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Venue / Location
                    </label>
                    <input
                      name="location"
                      required
                      placeholder="HITEX Exhibition Centre, Hyderabad"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Timing
                    </label>
                    <input
                      name="timing"
                      defaultValue="09:30 AM - 06:00 PM IST"
                      className="w-full px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Cover Image (Upload or URL)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={eventImageUrl}
                      onChange={(e) => setEventImageUrl(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-[6px] border border-slate-200 focus:border-[#078F91] outline-none"
                    />
                    <label className="px-3 py-2 rounded-[6px] border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer inline-flex items-center gap-1 shrink-0">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, 'event')}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <label className="flex items-center gap-2 pt-1">
                  <input type="checkbox" name="isFreePass" defaultChecked />
                  <span className="font-medium text-slate-700">
                    Enable Free Trade Pass registration in Flutter app
                  </span>
                </label>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEventModalOpen(false)}
                    className="px-4 py-2 rounded-[6px] border border-slate-200 text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploading}
                    className="px-5 py-2 rounded-[6px] bg-[#102746] hover:opacity-95 text-white font-semibold"
                  >
                    {saving ? 'Saving...' : 'Publish Event'}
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
