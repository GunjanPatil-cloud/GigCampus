import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, Shield } from 'lucide-react';
import {
  Dispute,
  Gig,
  Order,
  Project,
  Report,
  Transaction,
  UserPrivateAccount,
  UserPublicProfile,
} from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import {
  adminResolveDispute,
  adminSetGigStatus,
  adminSetProjectStatus,
  adminToggleUserSuspend,
  adminUpdateReport,
  fetchAdminSnapshot,
} from '../lib/marketplaceService';

type AdminTab = 'users' | 'gigs' | 'projects' | 'disputes' | 'reports' | 'transactions';

export function AdminDashboard() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    users: { profile: UserPublicProfile; account?: UserPrivateAccount }[];
    gigs: Gig[];
    projects: Project[];
    orders: Order[];
    transactions: Transaction[];
    disputes: Dispute[];
    reports: Report[];
  } | null>(null);

  const loadSnapshot = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await fetchAdminSnapshot();
      setData(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin snapshot.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) void loadSnapshot();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <Shield className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">Administrator Access Only</h1>
        <p className="text-sm text-slate-600">
          This moderation console is restricted to verified GigCampus administrators.
        </p>
      </div>
    );
  }

  const totalVolumeInr = (data?.transactions || [])
    .filter((t) => t.status === 'verified')
    .reduce((sum, t) => sum + t.amountInr, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            GigCampus Admin &amp; Moderation Console
          </h1>
          <p className="text-sm text-slate-600">
            Manage campus accounts, moderate listings, resolve order disputes, and audit Razorpay
            transactions.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSnapshot}
          className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Platform KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Users</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {data?.users.length ?? 0}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Gigs</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {data?.gigs.length ?? 0}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Projects</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {data?.projects.length ?? 0}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Open Disputes</div>
          <div className="font-mono text-xl font-bold text-amber-700 tabular-nums mt-1">
            {(data?.disputes || []).filter((d) => d.status === 'open').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Open Reports</div>
          <div className="font-mono text-xl font-bold text-red-600 tabular-nums mt-1">
            {(data?.reports || []).filter((r) => r.status === 'open').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">INR Volume</div>
          <div className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-1">
            ₹{totalVolumeInr.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(['users', 'gigs', 'projects', 'disputes', 'reports', 'transactions'] as AdminTab[]).map(
          (t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                  active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-white rounded-md shadow-xs"
                  />
                )}
                <span className="relative z-10">{t}</span>
              </button>
            );
          }
        )}
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading platform records...</div>
        ) : (
          <div className="overflow-x-auto">
            {tab === 'users' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">College</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.users || []).map(({ profile, account }) => (
                    <tr key={profile.uid}>
                      <td className="px-4 py-3 font-medium text-slate-900">{profile.fullName}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{account?.email || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{profile.college}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {profile.isSuspended ? (
                          <span className="text-red-600">Suspended</span>
                        ) : (
                          <span className="text-emerald-700">Active</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminToggleUserSuspend(profile.uid, !profile.isSuspended);
                            await loadSnapshot();
                          }}
                          className="px-3 py-1 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                        >
                          {profile.isSuspended ? 'Restore' : 'Suspend'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'gigs' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Gig Title</th>
                    <th className="px-4 py-3">Seller</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.gigs || []).map((g) => (
                    <tr key={g.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{g.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{g.sellerName}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        ₹{g.startingPriceInr.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize font-semibold">{g.status}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminSetGigStatus(
                              g.id,
                              g.status === 'flagged' ? 'published' : 'flagged'
                            );
                            await loadSnapshot();
                          }}
                          className="px-3 py-1 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                        >
                          {g.status === 'flagged' ? 'Approve' : 'Flag'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'projects' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Project Title</th>
                    <th className="px-4 py-3">Buyer</th>
                    <th className="px-4 py-3">Budget</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.projects || []).map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{p.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{p.buyerName}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        ₹{p.budgetMinInr.toLocaleString('en-IN')}–₹{p.budgetMaxInr.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize font-semibold">{p.status}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminSetProjectStatus(
                              p.id,
                              p.status === 'flagged' ? 'open' : 'flagged'
                            );
                            await loadSnapshot();
                          }}
                          className="px-3 py-1 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                        >
                          {p.status === 'flagged' ? 'Restore' : 'Flag'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'disputes' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Resolution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.disputes || []).map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono text-xs">{d.orderId}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{d.reason}</td>
                      <td className="px-4 py-3 text-xs capitalize font-semibold">
                        {d.status.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {d.status === 'open' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminResolveDispute(
                                  d,
                                  'resolved_release',
                                  'Released to seller by admin.'
                                );
                                await loadSnapshot();
                              }}
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-semibold cursor-pointer"
                            >
                              Release Seller
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminResolveDispute(
                                  d,
                                  'resolved_refund',
                                  'Refunded to buyer by admin.'
                                );
                                await loadSnapshot();
                              }}
                              className="px-2.5 py-1 bg-red-600 text-white rounded text-xs font-semibold cursor-pointer"
                            >
                              Refund Buyer
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'reports' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.reports || []).map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {r.targetType}: {r.targetTitle}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{r.reason}</td>
                      <td className="px-4 py-3 text-xs capitalize font-semibold">
                        {r.status.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {r.status === 'open' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(r.id, 'action_taken', 'Reviewed and actioned.');
                                await loadSnapshot();
                              }}
                              className="px-2.5 py-1 bg-slate-900 text-white rounded text-xs font-semibold cursor-pointer"
                            >
                              Mark Actioned
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(r.id, 'dismissed', 'Dismissed.');
                                await loadSnapshot();
                              }}
                              className="px-2.5 py-1 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'transactions' && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Razorpay Payment ID</th>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.transactions || []).map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 font-mono text-xs">{tx.razorpayPaymentId}</td>
                      <td className="px-4 py-3 font-mono text-xs">{tx.orderId}</td>
                      <td className="px-4 py-3 text-xs capitalize">{tx.mode}</td>
                      <td className="px-4 py-3 text-xs capitalize font-semibold text-emerald-700">
                        {tx.status}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-right tabular-nums">
                        ₹{tx.amountInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
