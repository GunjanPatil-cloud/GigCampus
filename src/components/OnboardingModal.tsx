import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GraduationCap } from 'lucide-react';
import { OUTPACE_EASE } from './MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { updateStudentProfile } from '../lib/marketplaceService';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const { firebaseUser, profile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || firebaseUser?.displayName || '');
  const [college, setCollege] = useState(
    profile?.college && profile.college !== 'Pending Campus Onboarding' ? profile.college : ''
  );
  const [course, setCourse] = useState(profile?.course || 'B.Tech');
  const [branch, setBranch] = useState(profile?.branch || 'Computer Science');
  const [graduationYear, setGraduationYear] = useState(profile?.graduationYear || 2027);
  const [skillsText, setSkillsText] = useState((profile?.skills || []).join(', '));
  const [bio, setBio] = useState(profile?.bio || '');
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl || '');
  const [roleChoice, setRoleChoice] = useState<'buyer' | 'seller'>(
    profile?.activeMode || 'seller'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showModal = Boolean(isOpen && firebaseUser && profile);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (college.trim().length < 2) {
      setError('Please enter your college or university name.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await updateStudentProfile(firebaseUser.uid, {
        fullName,
        college,
        course,
        branch,
        graduationYear: Number(graduationYear) || 2027,
        skills,
        bio,
        githubUrl,
        linkedinUrl,
        avatarUrl: profile.avatarUrl || firebaseUser.photoURL || '',
        portfolioItems: profile.portfolioItems || [],
        activeMode: roleChoice,
        isSellerEnabled: roleChoice === 'seller' || profile.isSellerEnabled,
        onboardingComplete: true,
      });
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save onboarding details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {showModal && firebaseUser && profile && (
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
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Complete Your Campus Profile
            </h2>
            <p className="text-sm text-slate-500">
              Set your university credentials and choose your starting workspace mode.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rohan Kulkarni"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College / University
              </label>
              <input
                type="text"
                required
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="IIT Bombay / VIT Vellore"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <input
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="B.Tech / BBA / M.Des"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="Computer Science"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Graduation Year
              </label>
              <input
                type="number"
                min={2015}
                max={2035}
                value={graduationYear}
                onChange={(e) => setGraduationYear(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Starting Mode (you can switch anytime)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRoleChoice('seller')}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  roleChoice === 'seller'
                    ? 'border-emerald-600 bg-emerald-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-semibold">Student Freelancer</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Publish gigs, bid on projects, earn in INR
                </div>
              </button>
              <button
                type="button"
                onClick={() => setRoleChoice('buyer')}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  roleChoice === 'buyer'
                    ? 'border-emerald-600 bg-emerald-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-semibold">Client / Buyer</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Hire campus talent, post custom projects
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Key Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Figma, Python, Video Editing"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">About</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your campus background, notable coursework, and services you deliver..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GitHub URL (optional)
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                LinkedIn URL (optional)
              </label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Saving Profile...' : 'Save & Continue to GigCampus'}
          </button>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
