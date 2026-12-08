import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Upload } from 'lucide-react';
import { OUTPACE_EASE } from './MotionPrimitives';
import { CATEGORIES, CATEGORY_FALLBACK_IMAGES, Gig, GigPackage } from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import { createOrUpdateGig, uploadFileToServer } from '../lib/marketplaceService';

interface GigFormModalProps {
  isOpen: boolean;
  editingGig: Gig | null;
  onClose: () => void;
  onSaved: () => void;
}

const emptyPkg = (price: number, days: number, rev: number, title: string): GigPackage => ({
  title,
  description: '',
  priceInr: price,
  deliveryDays: days,
  revisions: rev,
});

export function GigFormModal({ isOpen, editingGig, onClose, onSaved }: GigFormModalProps) {
  const { profile } = useAuth();

  const [title, setTitle] = useState(editingGig?.title || '');
  const [category, setCategory] = useState<string>(editingGig?.category || CATEGORIES[0]);
  const [description, setDescription] = useState(editingGig?.description || '');
  const [tagsText, setTagsText] = useState((editingGig?.tags || []).join(', '));
  const [coverImage, setCoverImage] = useState(editingGig?.coverImage || '');
  const [basic, setBasic] = useState<GigPackage>(
    editingGig?.packages.basic || emptyPkg(499, 3, 2, 'Starter Package')
  );
  const [enableStandard, setEnableStandard] = useState(Boolean(editingGig?.packages.standard));
  const [standard, setStandard] = useState<GigPackage>(
    editingGig?.packages.standard || emptyPkg(1299, 5, 4, 'Standard Package')
  );
  const [enablePremium, setEnablePremium] = useState(Boolean(editingGig?.packages.premium));
  const [premium, setPremium] = useState<GigPackage>(
    editingGig?.packages.premium || emptyPkg(2999, 7, 6, 'Complete Package')
  );
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(editingGig?.title || '');
    setCategory(editingGig?.category || CATEGORIES[0]);
    setDescription(editingGig?.description || '');
    setTagsText((editingGig?.tags || []).join(', '));
    setCoverImage(editingGig?.coverImage || '');
    setBasic(editingGig?.packages.basic || emptyPkg(499, 3, 2, 'Starter Package'));
    setEnableStandard(Boolean(editingGig?.packages.standard));
    setStandard(editingGig?.packages.standard || emptyPkg(1299, 5, 4, 'Standard Package'));
    setEnablePremium(Boolean(editingGig?.packages.premium));
    setPremium(editingGig?.packages.premium || emptyPkg(2999, 7, 6, 'Complete Package'));
    setError(null);
  }, [isOpen, editingGig]);
  const showModal = Boolean(isOpen && profile);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadFileToServer(file);
      setCoverImage(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (status: 'draft' | 'published') => {
    if (!profile) return;
    if (title.trim().length < 6) {
      setError('Gig title must be at least 6 characters.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Please write a detailed description (at least 20 characters).');
      return;
    }
    if (basic.description.trim().length < 5) {
      setError('Basic package description must be at least 5 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await createOrUpdateGig(profile, {
        id: editingGig?.id,
        title,
        category,
        description,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        coverImage: coverImage || CATEGORY_FALLBACK_IMAGES[category] || '',
        galleryUrls: editingGig?.galleryUrls || [],
        packages: {
          basic,
          ...(enableStandard ? { standard } : {}),
          ...(enablePremium ? { premium } : {}),
        },
        status,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save gig.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {showModal && profile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.28, ease: OUTPACE_EASE }}
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 my-8 space-y-5 shadow-lg max-h-[90vh] overflow-y-auto"
          >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {editingGig ? 'Edit Gig' : 'Publish a New Student Gig'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gig form"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Gig Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="I will build a responsive React + Tailwind landing page"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="react, frontend, figma"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain your deliverables, tools used, and what clients receive..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cover Image (optional — uses category studio image if left blank)
            </label>
            <div className="flex items-center gap-3">
              <label className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {coverImage && (
                <span className="text-xs text-emerald-700 truncate max-w-xs">{coverImage}</span>
              )}
            </div>
          </div>

          {/* Packages */}
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="text-sm font-bold text-slate-900">Pricing Packages (INR ₹)</div>

            {/* Basic */}
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-3">
              <div className="text-xs font-bold text-slate-900">Basic Tier (Required)</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={basic.title}
                  onChange={(e) => setBasic({ ...basic, title: e.target.value })}
                  placeholder="Package name"
                  className="sm:col-span-2 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={50}
                  value={basic.priceInr}
                  onChange={(e) => setBasic({ ...basic, priceInr: Number(e.target.value) })}
                  placeholder="Price ₹"
                  className="px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={basic.deliveryDays}
                    onChange={(e) => setBasic({ ...basic, deliveryDays: Number(e.target.value) })}
                    title="Delivery days"
                    className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={basic.revisions}
                    onChange={(e) => setBasic({ ...basic, revisions: Number(e.target.value) })}
                    title="Revisions"
                    className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <input
                type="text"
                value={basic.description}
                onChange={(e) => setBasic({ ...basic, description: e.target.value })}
                placeholder="What is included in Basic? (Price ₹, Days, Revisions)"
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            {/* Standard Toggle */}
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableStandard}
                  onChange={(e) => setEnableStandard(e.target.checked)}
                />
                <span>Include Standard Package</span>
              </label>
              {enableStandard && (
                <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={standard.title}
                      onChange={(e) => setStandard({ ...standard, title: e.target.value })}
                      className="sm:col-span-2 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={50}
                      value={standard.priceInr}
                      onChange={(e) => setStandard({ ...standard, priceInr: Number(e.target.value) })}
                      className="px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        value={standard.deliveryDays}
                        onChange={(e) =>
                          setStandard({ ...standard, deliveryDays: Number(e.target.value) })
                        }
                        className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="number"
                        min={0}
                        value={standard.revisions}
                        onChange={(e) =>
                          setStandard({ ...standard, revisions: Number(e.target.value) })
                        }
                        className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={standard.description}
                    onChange={(e) => setStandard({ ...standard, description: e.target.value })}
                    placeholder="What is included in Standard?"
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>

            {/* Premium Toggle */}
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enablePremium}
                  onChange={(e) => setEnablePremium(e.target.checked)}
                />
                <span>Include Premium Package</span>
              </label>
              {enablePremium && (
                <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={premium.title}
                      onChange={(e) => setPremium({ ...premium, title: e.target.value })}
                      className="sm:col-span-2 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={50}
                      value={premium.priceInr}
                      onChange={(e) => setPremium({ ...premium, priceInr: Number(e.target.value) })}
                      className="px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        value={premium.deliveryDays}
                        onChange={(e) =>
                          setPremium({ ...premium, deliveryDays: Number(e.target.value) })
                        }
                        className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="number"
                        min={0}
                        value={premium.revisions}
                        onChange={(e) =>
                          setPremium({ ...premium, revisions: Number(e.target.value) })
                        }
                        className="w-1/2 px-2 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={premium.description}
                    onChange={(e) => setPremium({ ...premium, description: e.target.value })}
                    placeholder="What is included in Premium?"
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSubmit('draft')}
              className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSubmit('published')}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Publishing...' : 'Publish Gig'}
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
