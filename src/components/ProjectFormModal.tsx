import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { OUTPACE_EASE } from './MotionPrimitives';
import { CATEGORIES } from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import { createProject } from '../lib/marketplaceService';

interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function ProjectFormModal({ isOpen, onClose, onCreated }: ProjectFormModalProps) {
  const { profile } = useAuth();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [budgetMinInr, setBudgetMinInr] = useState(1500);
  const [budgetMaxInr, setBudgetMaxInr] = useState(5000);
  const [deadline, setDeadline] = useState('7 days');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showModal = Boolean(isOpen && profile);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (title.trim().length < 6) {
      setError('Project title must be at least 6 characters.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Please describe your project scope in at least 20 characters.');
      return;
    }
    if (budgetMaxInr < budgetMinInr) {
      setError('Maximum budget must be at least the minimum budget.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await createProject(profile, {
        title,
        category,
        description,
        skillsRequired: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        budgetMinInr: Number(budgetMinInr),
        budgetMaxInr: Number(budgetMaxInr),
        deadline,
      });
      setTitle('');
      setDescription('');
      setSkillsText('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post project.');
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
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 my-8 space-y-5 shadow-lg"
          >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Post a Custom Project</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Build a college fest registration portal with QR check-in"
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
                Target Deadline
              </label>
              <input
                type="text"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="10 days / Dec 15"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Min Budget (INR ₹)
              </label>
              <input
                type="number"
                min={50}
                required
                value={budgetMinInr}
                onChange={(e) => setBudgetMinInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Max Budget (INR ₹)
              </label>
              <input
                type="number"
                min={50}
                required
                value={budgetMaxInr}
                onChange={(e) => setBudgetMaxInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Required Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, TypeScript, Tailwind CSS, Node.js"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Brief &amp; Deliverables
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe scope, expected deliverables, and any technical preferences..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Posting...' : 'Post Project'}
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
