import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  RefreshCw,
  Star,
  MessageSquare,
  Flag,
  Check,
  User as UserIcon,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Gig, Order, PackageTierKey, Review } from '../types/marketplace';
import { OUTPACE_EASE } from './MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  createOrderFromGig,
  fileModerationReport,
  getGigReviews,
  getOrCreateConversation,
} from '../lib/marketplaceService';

interface GigDetailViewProps {
  gig: Gig;
  onBack: () => void;
  onOpenAuth: () => void;
  onViewSellerProfile: (sellerUid: string) => void;
  onOpenConversation: (convId: string) => void;
  onCheckoutOrder: (order: Order) => void;
}

export function GigDetailView({
  gig,
  onBack,
  onOpenAuth,
  onViewSellerProfile,
  onOpenConversation,
  onCheckoutOrder,
}: GigDetailViewProps) {
  const { firebaseUser, profile } = useAuth();
  const [selectedTier, setSelectedTier] = useState<PackageTierKey>('basic');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTier('basic');
    setError(null);
    setReportOpen(false);
    setReportNotice(null);
    getGigReviews(gig.id)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [gig.id]);

  const availableTiers = (['basic', 'standard', 'premium'] as PackageTierKey[]).filter(
    (t) => Boolean(gig.packages[t])
  );
  const activePkg = gig.packages[selectedTier] || gig.packages.basic;
  const isOwnGig = firebaseUser?.uid === gig.sellerId;

  const handleOrder = async () => {
    if (!firebaseUser || !profile) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setError('Please verify your email address before placing an order.');
      return;
    }
    if (isOwnGig) {
      setError('You cannot purchase your own gig.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const order = await createOrderFromGig(profile, gig, selectedTier);
      onCheckoutOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create order.');
    } finally {
      setBusy(false);
    }
  };

  const handleMessageSeller = async () => {
    if (!firebaseUser || !profile) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setError('Please verify your email address before messaging sellers.');
      return;
    }
    if (isOwnGig) return;
    setBusy(true);
    try {
      const conv = await getOrCreateConversation(profile, gig.sellerId, gig.sellerName, {
        contextTitle: gig.title,
      });
      onOpenConversation(conv.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open conversation.');
    } finally {
      setBusy(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    if (reportReason.trim().length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }
    try {
      await fileModerationReport(firebaseUser.uid, 'gig', gig.id, gig.title, reportReason);
      setReportOpen(false);
      setReportReason('');
      setReportNotice('Report submitted to GigCampus moderators.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Gigs</span>
        </button>

        {!isOwnGig && (
          <button
            type="button"
            onClick={() => setReportOpen((p) => !p)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Report Listing</span>
          </button>
        )}
      </div>

      {reportNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
          {reportNotice}
        </div>
      )}

      {reportOpen && (
        <form
          onSubmit={handleReport}
          className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-900">Report this Gig</div>
          <textarea
            rows={2}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe why this listing violates GigCampus guidelines..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Submit Report
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Imagery, Overview, Seller & Reviews */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <div className="text-xs text-slate-500">
              <span>{gig.category}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{gig.sellerCollege}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {gig.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <button
                type="button"
                onClick={() => onViewSellerProfile(gig.sellerId)}
                className="inline-flex items-center gap-2 font-semibold text-slate-900 hover:text-emerald-700 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden">
                  {gig.sellerAvatar ? (
                    <img
                      src={gig.sellerAvatar}
                      alt={gig.sellerName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-slate-500" />
                  )}
                </span>
                <span>{gig.sellerName}</span>
              </button>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                {gig.reviewCount > 0 ? `${gig.avgRating.toFixed(1)} (${gig.reviewCount} reviews)` : 'No reviews yet'}
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {gig.orderCount} orders completed
              </span>
            </div>
          </div>

          <div className="aspect-[16/10] bg-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            <img
              src={gig.coverImage}
              alt={gig.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          {gig.galleryUrls && gig.galleryUrls.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {gig.galleryUrls.map((url, idx) => (
                <div
                  key={idx}
                  className="aspect-[4/3] bg-slate-100 border border-slate-200 rounded-lg overflow-hidden"
                >
                  <img
                    src={url}
                    alt={`${gig.title} sample ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">About This Gig</h2>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {gig.description}
            </p>
            {gig.tags.length > 0 && (
              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                Tags: <span className="text-slate-700">{gig.tags.join(' · ')}</span>
              </div>
            )}
          </div>

          {/* Verified Reviews */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Verified Client Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">
                Reviews appear here once buyers complete orders and rate the work.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <div key={rev.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-900">{rev.reviewerName}</span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-slate-900">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50">
              {availableTiers.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
                  className={`relative py-3 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    selectedTier === tier
                      ? 'bg-white text-emerald-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tier}
                  {selectedTier === tier && (
                    <motion.span
                      layoutId="gig-tier-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600"
                    />
                  )}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={selectedTier}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: OUTPACE_EASE }}
                className="p-6 space-y-5"
              >
              <div className="flex items-baseline justify-between gap-4">
                <div className="font-display text-base font-bold text-slate-900">
                  {activePkg.title}
                </div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums shrink-0">
                  ₹{activePkg.priceInr.toLocaleString('en-IN')}
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{activePkg.description}</p>

              <div className="flex items-center gap-6 text-xs font-medium text-slate-700 pt-2">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-4 h-4 text-slate-400" />
                  {activePkg.deliveryDays} day delivery
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <RefreshCw className="w-4 h-4 text-slate-400" />
                  {activePkg.revisions} revisions
                </span>
              </div>

              <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Escrow-protected Razorpay INR payment</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Direct messaging &amp; deliverable review</span>
                </div>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-2.5 pt-2">
                <motion.button
                  type="button"
                  disabled={busy || isOwnGig}
                  whileHover={!busy && !isOwnGig ? { y: -1 } : undefined}
                  whileTap={!busy && !isOwnGig ? { scale: 0.98 } : undefined}
                  transition={{ duration: 0.16, ease: OUTPACE_EASE }}
                  onClick={handleOrder}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isOwnGig
                    ? 'This is your Gig'
                    : busy
                      ? 'Preparing Order...'
                      : `Continue to Pay ₹${activePkg.priceInr.toLocaleString('en-IN')}`}
                </motion.button>

                {!isOwnGig && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleMessageSeller}
                    className="w-full py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Message {gig.sellerName.split(' ')[0]}</span>
                  </button>
                )}
              </div>
            </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
