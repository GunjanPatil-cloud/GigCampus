import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Edit3,
  Trash2,
  Upload,
  Check,
  RefreshCw,
  AlertTriangle,
  Star,
  LogOut,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import {
  Gig,
  Order,
  Project,
  ProjectInvitation,
} from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import {
  approveOrderCompletion,
  createOrUpdateGig,
  deleteGig,
  getOrCreateConversation,
  openOrderDispute,
  requestOrderRevision,
  respondToInvitation,
  sanitizeUrl,
  submitOrderDelivery,
  submitOrderReview,
  uploadFileToServer,
} from '../lib/marketplaceService';

interface WorkspaceDashboardProps {
  buyerOrders: Order[];
  sellerOrders: Order[];
  myGigs: Gig[];
  myProjects: Project[];
  invitations: ProjectInvitation[];
  onOpenCreateGig: () => void;
  onEditGig: (gig: Gig) => void;
  onOpenCreateProject: () => void;
  onCheckoutOrder: (order: Order) => void;
  onNavigateProjects: () => void;
  onViewOwnProfile: () => void;
  onOpenConversation: (convId: string) => void;
  onOpenAuth: () => void;
}

export function WorkspaceDashboard({
  buyerOrders,
  sellerOrders,
  myGigs,
  myProjects,
  invitations,
  onOpenCreateGig,
  onEditGig,
  onOpenCreateProject,
  onCheckoutOrder,
  onNavigateProjects,
  onViewOwnProfile,
  onOpenConversation,
  onOpenAuth,
}: WorkspaceDashboardProps) {
  const {
    firebaseUser,
    profile,
    switchMode,
    signOutUser,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();

  const [deliveryOrderId, setDeliveryOrderId] = useState<string | null>(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [deliveryFile, setDeliveryFile] = useState<{ url: string; name: string } | null>(null);

  const [revisionOrderId, setRevisionOrderId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState('');

  const [disputeOrderId, setDisputeOrderId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const [reviewOrderId, setReviewOrderId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Sign in to access your Dashboard
        </h1>
        <p className="text-sm text-slate-600">
          Manage your student gigs, project proposals, orders, and Razorpay escrow payments.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const mode = profile.activeMode;

  const totalEarnedInr = sellerOrders
    .filter((o) => o.status === 'completed')
    .reduce((sum, o) => sum + o.amountInr, 0);
  const totalSpentInr = buyerOrders
    .filter((o) => o.paymentStatus === 'paid_verified')
    .reduce((sum, o) => sum + o.amountInr, 0);

  const handleUploadDeliveryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const uploaded = await uploadFileToServer(file);
      setDeliveryFile(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed.');
    }
  };

  const handleSubmitDelivery = async (order: Order) => {
    if (deliveryNote.trim().length < 2) {
      setError('Add a short summary of your delivered work.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitOrderDelivery(order, profile.uid, deliveryNote, deliveryFile || undefined);
      setDeliveryOrderId(null);
      setDeliveryNote('');
      setDeliveryFile(null);
      setStatusMsg('Work delivery submitted to the buyer.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit delivery.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestRevision = async (order: Order) => {
    if (revisionNote.trim().length < 5) {
      setError('Describe what needs to be revised.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestOrderRevision(order, profile.uid, revisionNote);
      setRevisionOrderId(null);
      setRevisionNote('');
      setStatusMsg('Revision request sent to the seller.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request revision.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveOrder = async (order: Order) => {
    setBusy(true);
    setError(null);
    try {
      await approveOrderCompletion(order, profile.uid);
      setStatusMsg('Order approved and completed. You can now leave a verified review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve order.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async (order: Order) => {
    if (reviewComment.trim().length < 5) {
      setError('Please write at least 5 characters in your review.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitOrderReview(order, profile, reviewRating, reviewComment);
      setReviewOrderId(null);
      setReviewComment('');
      setStatusMsg('Review published to the freelancer profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit review.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDispute = async (order: Order) => {
    if (disputeReason.trim().length < 10) {
      setError('Please describe the dispute reason in at least 10 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await openOrderDispute(order, profile.uid, disputeReason);
      setDisputeOrderId(null);
      setDisputeReason('');
      setStatusMsg('Dispute opened and escalated to GigCampus moderators.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open dispute.');
    } finally {
      setBusy(false);
    }
  };

  const handleMessageCounterparty = async (order: Order) => {
    const isBuyer = order.buyerId === profile.uid;
    const conv = await getOrCreateConversation(
      profile,
      isBuyer ? order.sellerId : order.buyerId,
      isBuyer ? order.sellerName : order.buyerName,
      { orderId: order.id, contextTitle: order.title }
    );
    onOpenConversation(conv.id);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Workspace Toolbar with Role Switcher (below top bar) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {mode === 'seller' ? 'Student Freelancer Workspace' : 'Client Buyer Workspace'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile.fullName} · {profile.college}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
            {(['buyer', 'seller'] as const).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? m === 'seller'
                        ? 'text-white'
                        : 'text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="workspace-mode-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className={`absolute inset-0 rounded-md shadow-xs ${
                        m === 'seller' ? 'bg-emerald-600' : 'bg-white'
                      }`}
                    />
                  )}
                  <span className="relative z-10">
                    {m === 'buyer' ? 'Buyer Mode' : 'Seller Mode'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onViewOwnProfile}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer"
          >
            My Profile &amp; Portfolio
          </button>

          <button
            type="button"
            onClick={signOutUser}
            className="px-3 py-2 border border-slate-200 text-xs font-semibold text-slate-600 hover:text-red-600 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Email Verification Gate Banner */}
      {!firebaseUser.emailVerified && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-amber-900 space-y-1">
            <div className="font-bold">Email Verification Required</div>
            <p>
              Verify <strong>{firebaseUser.email}</strong> via the link sent to your inbox to
              publish gigs, post projects, submit proposals, or send messages.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                setStatusMsg('Verification email resent.');
              }}
              className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshVerificationStatus();
                setStatusMsg(
                  ok ? 'Email verified!' : 'Still awaiting verification — check your inbox.'
                );
              }}
              className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              I Verified · Refresh
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {mode === 'buyer' ? (
        /* BUYER DASHBOARD */
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Total Funded (INR)</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                ₹{totalSpentInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Buyer Orders</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {buyerOrders.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Posted Projects</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {myProjects.length}
              </div>
            </div>
          </div>

          {/* Buyer Orders */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Your Orders</h2>
            </div>

            {buyerOrders.length === 0 ? (
              <p className="text-sm text-slate-500">
                You haven&apos;t ordered a gig or hired a project freelancer yet.
              </p>
            ) : (
              <div className="space-y-4">
                {buyerOrders.map((order) => {
                  const safeDeliveryUrl = sanitizeUrl(order.latestDeliveryFileUrl);
                  return (
                    <div
                      key={order.id}
                      className="p-4 border border-slate-200 rounded-lg space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="font-display text-base font-bold text-slate-900">
                            {order.title}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Seller: {order.sellerName} · Status:{' '}
                            <span className="font-semibold text-slate-800 capitalize">
                              {order.status.replace('_', ' ')}
                            </span>{' '}
                            · Payment:{' '}
                            <span className="font-semibold text-emerald-700">
                              {order.paymentStatus.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                        <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          ₹{order.amountInr.toLocaleString('en-IN')}
                        </div>
                      </div>

                      {order.latestDeliveryNote && (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
                          <div className="font-semibold text-slate-900">Latest Delivery Note</div>
                          <p className="text-slate-700">{order.latestDeliveryNote}</p>
                          {safeDeliveryUrl && (
                            <a
                              href={safeDeliveryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-700 font-semibold underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{order.latestDeliveryFileName || 'Download Deliverable'}</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {order.status === 'pending_payment' && (
                          <button
                            type="button"
                            onClick={() => onCheckoutOrder(order)}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Pay ₹{order.amountInr.toLocaleString('en-IN')} Now
                          </button>
                        )}

                        {order.status === 'delivered' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleApproveOrder(order)}
                              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve &amp; Complete</span>
                            </button>
                            {order.revisionsUsed < order.maxRevisions && (
                              <button
                                type="button"
                                onClick={() => setRevisionOrderId(order.id)}
                                className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>
                                  Request Revision ({order.maxRevisions - order.revisionsUsed} left)
                                </span>
                              </button>
                            )}
                          </>
                        )}

                        {order.status === 'completed' && !order.reviewedByBuyer && (
                          <button
                            type="button"
                            onClick={() => setReviewOrderId(order.id)}
                            className="px-4 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>Leave Review</span>
                          </button>
                        )}

                        {['active', 'delivered', 'revision_requested'].includes(order.status) && (
                          <button
                            type="button"
                            onClick={() => setDisputeOrderId(order.id)}
                            className="px-3 py-1.5 border border-slate-300 text-red-600 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Open Dispute</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleMessageCounterparty(order)}
                          className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Message Seller</span>
                        </button>
                      </div>

                      {revisionOrderId === order.id && (
                        <div className="pt-3 border-t border-slate-200 space-y-2">
                          <textarea
                            rows={2}
                            value={revisionNote}
                            onChange={(e) => setRevisionNote(e.target.value)}
                            placeholder="Explain the changes you need..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleRequestRevision(order)}
                              className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Send Revision Request
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevisionOrderId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {reviewOrderId === order.id && (
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                            <span>Rating:</span>
                            {[1, 2, 3, 4, 5].map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setReviewRating(r)}
                                className={`px-2 py-1 rounded border cursor-pointer ${
                                  reviewRating === r
                                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                                    : 'border-slate-200 text-slate-500'
                                }`}
                              >
                                {r}★
                              </button>
                            ))}
                          </div>
                          <textarea
                            rows={2}
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="Share feedback on communication, quality, and delivery..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSubmitReview(order)}
                              className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Publish Review
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewOrderId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {disputeOrderId === order.id && (
                        <div className="pt-3 border-t border-slate-200 space-y-2">
                          <textarea
                            rows={2}
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            placeholder="Explain the issue for moderator review..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleOpenDispute(order)}
                              className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Submit Dispute
                            </button>
                            <button
                              type="button"
                              onClick={() => setDisputeOrderId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Buyer Posted Projects */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Your Posted Projects</h2>
              <button
                type="button"
                onClick={onOpenCreateProject}
                className="px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Post Project</span>
              </button>
            </div>
            {myProjects.length === 0 ? (
              <p className="text-sm text-slate-500">No custom projects posted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myProjects.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{p.title}</div>
                      <div className="text-xs text-slate-500">
                        {p.proposalCount} proposals · Status:{' '}
                        <span className="capitalize font-medium">{p.status.replace('_', ' ')}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onNavigateProjects}
                      className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer"
                    >
                      Manage Proposals
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SELLER DASHBOARD */
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Completed Earnings</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                ₹{totalEarnedInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Seller Orders</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {sellerOrders.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Your Gigs</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {myGigs.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Project Invitations</div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {invitations.filter((i) => i.status === 'pending').length}
              </div>
            </div>
          </div>

          {/* Seller Orders */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Incoming Orders to Deliver
            </h2>
            {sellerOrders.length === 0 ? (
              <p className="text-sm text-slate-500">
                No incoming orders yet. Publish a gig or submit proposals on open projects.
              </p>
            ) : (
              <div className="space-y-4">
                {sellerOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 border border-slate-200 rounded-lg space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-display text-base font-bold text-slate-900">
                          {order.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Buyer: {order.buyerName} · Status:{' '}
                          <span className="font-semibold text-slate-800 capitalize">
                            {order.status.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        ₹{order.amountInr.toLocaleString('en-IN')}
                      </div>
                    </div>

                    {order.status === 'revision_requested' && order.revisionNote && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                        <strong>Buyer Revision Note:</strong> {order.revisionNote}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {['active', 'revision_requested'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => setDeliveryOrderId(order.id)}
                          className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Submit Delivery
                        </button>
                      )}
                      {['active', 'delivered', 'revision_requested'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => setDisputeOrderId(order.id)}
                          className="px-3 py-1.5 border border-slate-300 text-red-600 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Open Dispute
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleMessageCounterparty(order)}
                        className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message Buyer</span>
                      </button>
                    </div>

                    {deliveryOrderId === order.id && (
                      <div className="pt-3 border-t border-slate-200 space-y-3">
                        <textarea
                          rows={3}
                          value={deliveryNote}
                          onChange={(e) => setDeliveryNote(e.target.value)}
                          placeholder="Describe completed work, repository links, or instructions..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Attach Deliverable</span>
                            <input
                              type="file"
                              onChange={handleUploadDeliveryFile}
                              className="hidden"
                            />
                          </label>
                          {deliveryFile && (
                            <span className="text-xs text-emerald-700">{deliveryFile.name}</span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSubmitDelivery(order)}
                            className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Send Final Delivery
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeliveryOrderId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {disputeOrderId === order.id && (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <textarea
                          rows={2}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Explain the issue for moderator review..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOpenDispute(order)}
                            className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Submit Dispute
                          </button>
                          <button
                            type="button"
                            onClick={() => setDisputeOrderId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Seller Gigs */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Your Gigs Catalog</h2>
              <button
                type="button"
                onClick={onOpenCreateGig}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Gig</span>
              </button>
            </div>
            {myGigs.length === 0 ? (
              <p className="text-sm text-slate-500">You have not created any gigs yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myGigs.map((g) => (
                  <div
                    key={g.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{g.title}</div>
                      <div className="text-xs text-slate-500">
                        {g.category} · Starting ₹{g.startingPriceInr.toLocaleString('en-IN')} ·{' '}
                        <span className="capitalize font-semibold">{g.status}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {g.status !== 'flagged' && (
                        <button
                          type="button"
                          onClick={() =>
                            createOrUpdateGig(profile, {
                              id: g.id,
                              title: g.title,
                              category: g.category,
                              description: g.description,
                              tags: g.tags,
                              coverImage: g.coverImage,
                              galleryUrls: g.galleryUrls || [],
                              packages: g.packages,
                              status: g.status === 'published' ? 'paused' : 'published',
                            })
                          }
                          className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer"
                        >
                          {g.status === 'published' ? 'Pause' : 'Publish'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditGig(g)}
                        className="p-1.5 border border-slate-300 text-slate-700 rounded-lg cursor-pointer"
                        title="Edit gig"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGig(g.id)}
                        className="p-1.5 border border-slate-300 text-red-600 rounded-lg cursor-pointer"
                        title="Delete gig"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Project Invitations */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Project Invitations ({invitations.length})
            </h2>
            {invitations.length === 0 ? (
              <p className="text-sm text-slate-500">No project invitations yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-sm text-slate-900">{inv.projectTitle}</div>
                      <div className="text-xs text-slate-600">
                        From {inv.buyerName}: {inv.message}
                      </div>
                    </div>
                    {inv.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await respondToInvitation(inv.id, 'accepted');
                            onNavigateProjects();
                          }}
                          className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Accept &amp; Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToInvitation(inv.id, 'declined')}
                          className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-slate-600 rounded-lg cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold capitalize text-slate-500">
                        {inv.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
