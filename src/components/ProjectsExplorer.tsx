import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  X,
  Send,
  Check,
  MessageSquare,
  Flag,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CATEGORIES, Order, Project, Proposal } from '../types/marketplace';
import { OUTPACE_EASE, StaggerGrid, StaggerItem } from './MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  fileModerationReport,
  getOrCreateConversation,
  hireProposalAndCreateOrder,
  submitProposal,
  subscribeProjectProposals,
  updateProposalStatus,
} from '../lib/marketplaceService';

interface ProjectsExplorerProps {
  projects: Project[];
  onOpenCreateProject: () => void;
  onOpenAuth: () => void;
  onCheckoutOrder: (order: Order) => void;
  onOpenConversation: (convId: string) => void;
  onViewProfile: (uid: string) => void;
}

export function ProjectsExplorer({
  projects,
  onOpenCreateProject,
  onOpenAuth,
  onCheckoutOrder,
  onOpenConversation,
  onViewProfile,
}: ProjectsExplorerProps) {
  const { firebaseUser, profile } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress'>('open');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  // Proposal state
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [coverLetter, setCoverLetter] = useState('');
  const [bidAmountInr, setBidAmountInr] = useState(2000);
  const [deliveryDays, setDeliveryDays] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedProjectId || !firebaseUser) {
      setProposals([]);
      return;
    }
    const unsub = subscribeProjectProposals(selectedProjectId, setProposals);
    return () => unsub();
  }, [selectedProjectId, firebaseUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (category && p.category !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.skillsRequired.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [projects, search, category, statusFilter]);

  const openModal = (project: Project) => {
    setSelectedProjectId(project.id);
    setBidAmountInr(project.budgetMinInr);
    setError(null);
    setNotice(null);
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    if (!firebaseUser || !profile) {
      onOpenAuth();
      return;
    }
    if (!firebaseUser.emailVerified) {
      setError('Verify your email address before submitting proposals.');
      return;
    }
    if (coverLetter.trim().length < 20) {
      setError('Proposal pitch must be at least 20 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await submitProposal(selectedProject, profile, {
        coverLetter,
        bidAmountInr: Number(bidAmountInr),
        deliveryDays: Number(deliveryDays),
      });
      setCoverLetter('');
      setNotice('Proposal submitted successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleHire = async (proposal: Proposal) => {
    if (!selectedProject || !profile) return;
    setBusy(true);
    setError(null);
    try {
      const order = await hireProposalAndCreateOrder(profile, selectedProject, proposal);
      setSelectedProjectId(null);
      onCheckoutOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create order.');
    } finally {
      setBusy(false);
    }
  };

  const handleMessageApplicant = async (proposal: Proposal) => {
    if (!profile) return;
    const conv = await getOrCreateConversation(
      profile,
      proposal.freelancerId,
      proposal.freelancerName,
      {
        projectId: proposal.projectId,
        contextTitle: selectedProject?.title,
      }
    );
    setSelectedProjectId(null);
    onOpenConversation(conv.id);
  };

  const handleReportProject = async (proj: Project) => {
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    try {
      await fileModerationReport(
        firebaseUser.uid,
        'project',
        proj.id,
        proj.title,
        'Reported by marketplace user for review.'
      );
      setNotice('Project reported to administrators.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not report project.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Custom Client Projects
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse project briefs, submit competitive student proposals, and compare bids.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateProject}
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Post a Project</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by title, stack, or deliverables..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-1 p-1 bg-slate-100 rounded-lg">
            {(['open', 'in_progress', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`relative flex-1 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                  statusFilter === st ? 'text-slate-900' : 'text-slate-600'
                }`}
              >
                {statusFilter === st && (
                  <motion.span
                    layoutId="proj-status-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 bg-white rounded-md shadow-xs"
                  />
                )}
                <span className="relative z-10">{st === 'in_progress' ? 'Active' : st}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            No projects match your filters
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {projects.length === 0
              ? 'No client projects have been posted yet. Post a custom project to start receiving student proposals.'
              : 'Adjust your search or status filter to see more projects.'}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Post First Project
            </button>
          )}
        </div>
      ) : (
        <StaggerGrid className="space-y-4">
          {filtered.map((proj) => (
            <StaggerItem key={proj.id}>
              <motion.div
                whileHover={{ y: -2 }}
                transition={{ duration: 0.18, ease: OUTPACE_EASE }}
                className="bg-white border border-slate-200 rounded-xl p-6 hover:border-emerald-500 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-emerald-700 capitalize">
                      {proj.status.replace('_', ' ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{proj.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Posted by {proj.buyerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Due {proj.deadline}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900">{proj.title}</h3>
                  <p className="text-sm text-slate-600 line-clamp-2">{proj.description}</p>
                  {proj.skillsRequired.length > 0 && (
                    <div className="text-xs text-slate-500 pt-1">
                      Skills: <span className="text-slate-700">{proj.skillsRequired.join(' · ')}</span>
                    </div>
                  )}
                </div>

                <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-slate-100">
                  <div className="text-left md:text-right">
                    <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                      ₹{proj.budgetMinInr.toLocaleString('en-IN')} – ₹
                      {proj.budgetMaxInr.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {proj.proposalCount} proposals
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.16, ease: OUTPACE_EASE }}
                    onClick={() => openModal(proj)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {firebaseUser?.uid === proj.buyerId ? 'Review Proposals' : 'View & Apply'}
                  </motion.button>
                </div>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      {/* Project Detail & Proposals Modal */}
      <AnimatePresence>
      {selectedProject && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: OUTPACE_EASE }}
            className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 my-8 space-y-6 shadow-lg max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  <span>{selectedProject.category}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>Budget ₹{selectedProject.budgetMinInr.toLocaleString('en-IN')} – ₹{selectedProject.budgetMaxInr.toLocaleString('en-IN')}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {selectedProject.title}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {firebaseUser?.uid !== selectedProject.buyerId && (
                  <button
                    type="button"
                    onClick={() => handleReportProject(selectedProject)}
                    title="Report project"
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {selectedProject.description}
              </p>
              {selectedProject.skillsRequired.length > 0 && (
                <div className="text-xs text-slate-500">
                  Required skills:{' '}
                  <span className="text-slate-800 font-medium">
                    {selectedProject.skillsRequired.join(' · ')}
                  </span>
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}
            {notice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
                {notice}
              </div>
            )}

            {/* Buyer View: Compare & Hire Proposals */}
            {firebaseUser?.uid === selectedProject.buyerId ? (
              <div className="space-y-4 pt-4 border-t border-slate-200">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Submitted Proposals ({proposals.length})
                </h3>
                {proposals.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No student proposals yet. Invite talented students from the Talent directory to
                    accelerate applications.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {proposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="p-4 border border-slate-200 rounded-lg space-y-3 bg-slate-50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProjectId(null);
                                onViewProfile(prop.freelancerId);
                              }}
                              className="font-semibold text-sm text-slate-900 hover:text-emerald-700 cursor-pointer"
                            >
                              {prop.freelancerName}
                            </button>
                            <div className="text-xs text-slate-500">
                              {prop.freelancerCollege} · Status:{' '}
                              <span className="capitalize font-semibold text-slate-700">
                                {prop.status}
                              </span>
                            </div>
                          </div>
                          <div className="text-right font-mono text-sm">
                            <div className="font-bold text-slate-900 tabular-nums">
                              ₹{prop.bidAmountInr.toLocaleString('en-IN')}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              in {prop.deliveryDays} days
                            </div>
                          </div>
                        </div>

                        <p className="text-sm text-slate-700">{prop.coverLetter}</p>

                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleMessageApplicant(prop)}
                            className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Message</span>
                          </button>

                          {selectedProject.status === 'open' && prop.status !== 'rejected' && (
                            <>
                              {prop.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateProposalStatus(selectedProject, prop, 'shortlisted')
                                  }
                                  className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                                >
                                  Shortlist
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateProposalStatus(selectedProject, prop, 'rejected')
                                }
                                className="px-3 py-1.5 border border-slate-300 bg-white text-red-600 text-xs font-semibold rounded-lg cursor-pointer"
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleHire(prop)}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Hire &amp; Pay ₹{prop.bidAmountInr.toLocaleString('en-IN')}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Freelancer View: Submit Proposal */
              <div className="pt-4 border-t border-slate-200 space-y-4">
                {proposals.some((p) => p.freelancerId === firebaseUser?.uid) ? (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
                    You have already submitted a proposal for this project. Track its status in your
                    Seller Dashboard.
                  </div>
                ) : selectedProject.status !== 'open' ? (
                  <div className="p-4 bg-slate-100 rounded-lg text-sm text-slate-600">
                    This project is no longer accepting new proposals.
                  </div>
                ) : (
                  <form onSubmit={handleSubmitProposal} className="space-y-4">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Submit Your Student Proposal
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Your Bid (INR ₹)
                        </label>
                        <input
                          type="number"
                          min={50}
                          required
                          value={bidAmountInr}
                          onChange={(e) => setBidAmountInr(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Delivery Timeline (days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={deliveryDays}
                          onChange={(e) => setDeliveryDays(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Proposal Pitch &amp; Relevant Experience
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={coverLetter}
                        onChange={(e) => setCoverLetter(e.target.value)}
                        placeholder="Explain how you'll execute this project and link relevant campus or portfolio work..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                      <span>{busy ? 'Submitting...' : 'Submit Proposal'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
