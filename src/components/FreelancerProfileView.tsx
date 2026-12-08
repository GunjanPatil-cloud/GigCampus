import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { OUTPACE_EASE } from './MotionPrimitives';
import {
  ArrowLeft,
  Star,
  ExternalLink,
  MessageSquare,
  Send,
  Edit3,
  Plus,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  Gig,
  PortfolioItem,
  Project,
  Review,
  UserPublicProfile,
} from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import {
  getOrCreateConversation,
  getUserReviews,
  sanitizeUrl,
  sendProjectInvitation,
  updateStudentProfile,
  uploadFileToServer,
} from '../lib/marketplaceService';

interface FreelancerProfileViewProps {
  student: UserPublicProfile;
  studentGigs: Gig[];
  myOpenProjects: Project[];
  isOnline: boolean;
  onBack: () => void;
  onSelectGig: (gig: Gig) => void;
  onOpenAuth: () => void;
  onOpenConversation: (convId: string) => void;
}

export function FreelancerProfileView({
  student,
  studentGigs,
  myOpenProjects,
  isOnline,
  onBack,
  onSelectGig,
  onOpenAuth,
  onOpenConversation,
}: FreelancerProfileViewProps) {
  const { firebaseUser, profile } = useAuth();
  const isOwnProfile = firebaseUser?.uid === student.uid;

  const [reviews, setReviews] = useState<Review[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteProjectId, setInviteProjectId] = useState(myOpenProjects[0]?.id || '');
  const [inviteMsg, setInviteMsg] = useState('');
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  // Edit own profile modal state
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(student.fullName);
  const [college, setCollege] = useState(student.college);
  const [course, setCourse] = useState(student.course || '');
  const [branch, setBranch] = useState(student.branch || '');
  const [graduationYear, setGraduationYear] = useState(student.graduationYear || 2027);
  const [skillsText, setSkillsText] = useState((student.skills || []).join(', '));
  const [bio, setBio] = useState(student.bio || '');
  const [githubUrl, setGithubUrl] = useState(student.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(student.linkedinUrl || '');
  const [avatarUrl, setAvatarUrl] = useState(student.avatarUrl || '');
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>(
    student.portfolioItems || []
  );
  const [newPortTitle, setNewPortTitle] = useState('');
  const [newPortDesc, setNewPortDesc] = useState('');
  const [newPortUrl, setNewPortUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getUserReviews(student.uid)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [student.uid]);

  useEffect(() => {
    setFullName(student.fullName);
    setCollege(student.college);
    setCourse(student.course || '');
    setBranch(student.branch || '');
    setGraduationYear(student.graduationYear || 2027);
    setSkillsText((student.skills || []).join(', '));
    setBio(student.bio || '');
    setGithubUrl(student.githubUrl || '');
    setLinkedinUrl(student.linkedinUrl || '');
    setAvatarUrl(student.avatarUrl || '');
    setPortfolioItems(student.portfolioItems || []);
  }, [student]);

  const handleMessage = async () => {
    if (!firebaseUser || !profile) {
      onOpenAuth();
      return;
    }
    const conv = await getOrCreateConversation(profile, student.uid, student.fullName);
    onOpenConversation(conv.id);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const proj = myOpenProjects.find((p) => p.id === inviteProjectId);
    if (!proj) return;
    setError(null);
    try {
      await sendProjectInvitation(
        profile,
        proj,
        student.uid,
        inviteMsg || `Hi ${student.fullName}, we would love your proposal on "${proj.title}".`
      );
      setInviteOpen(false);
      setInviteMsg('');
      setInviteNotice(`Invitation sent to ${student.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation.');
    }
  };

  const handleAddPortfolioItem = () => {
    if (!newPortTitle.trim() || !newPortDesc.trim()) return;
    setPortfolioItems((prev) => [
      ...prev.slice(0, 7),
      {
        id: `port_${Date.now()}`,
        title: newPortTitle.trim().slice(0, 80),
        description: newPortDesc.trim().slice(0, 300),
        projectUrl: sanitizeUrl(newPortUrl),
      },
    ]);
    setNewPortTitle('');
    setNewPortDesc('');
    setNewPortUrl('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setError(null);
    try {
      await updateStudentProfile(firebaseUser.uid, {
        fullName,
        college,
        course,
        branch,
        graduationYear: Number(graduationYear),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        bio,
        githubUrl,
        linkedinUrl,
        avatarUrl,
        portfolioItems,
        activeMode: student.activeMode,
        isSellerEnabled: true,
        onboardingComplete: true,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadFileToServer(file);
      setAvatarUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  const safeGithub = sanitizeUrl(student.githubUrl);
  const safeLinkedin = sanitizeUrl(student.linkedinUrl);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Talent Directory</span>
      </button>

      {inviteNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
          {inviteNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Identity Column */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
              {student.avatarUrl ? (
                <img
                  src={student.avatarUrl}
                  alt={student.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserIcon className="w-7 h-7 text-slate-400" />
              )}
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">{student.fullName}</h1>
              <div className="text-xs text-slate-600">{student.college}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {[student.course, student.branch, student.graduationYear].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-center">
            <div>
              <div className="font-mono text-base font-bold text-slate-900 tabular-nums inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {student.reviewCount > 0 ? student.avgRating.toFixed(1) : '—'}
              </div>
              <div className="text-[11px] text-slate-500">{student.reviewCount} reviews</div>
            </div>
            <div>
              <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {student.completedOrders}
              </div>
              <div className="text-[11px] text-slate-500">Completed</div>
            </div>
            <div>
              <div
                className={`text-xs font-semibold pt-1 ${
                  isOnline ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {isOnline ? 'Online' : 'Offline'}
              </div>
              <div className="text-[11px] text-slate-500">Status</div>
            </div>
          </div>

          {student.bio && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">About</div>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {student.bio}
              </p>
            </div>
          )}

          {student.skills && student.skills.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">Skills &amp; Stack</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {student.skills.join(' · ')}
              </p>
            </div>
          )}

          {(safeGithub || safeLinkedin) && (
            <div className="flex flex-wrap gap-3 pt-1">
              {safeGithub && (
                <a
                  href={safeGithub}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {safeLinkedin && (
                <a
                  href={safeLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Profile &amp; Portfolio</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleMessage}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Message {student.fullName.split(' ')[0]}</span>
                </button>
                {myOpenProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInviteProjectId(myOpenProjects[0].id);
                      setInviteOpen((p) => !p);
                    }}
                    className="w-full py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Invite to Project</span>
                  </button>
                )}
              </>
            )}
          </div>

          {inviteOpen && (
            <form onSubmit={handleSendInvite} className="pt-3 border-t border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-900">Select Open Project</div>
              <select
                value={inviteProjectId}
                onChange={(e) => setInviteProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {myOpenProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                value={inviteMsg}
                onChange={(e) => setInviteMsg(e.target.value)}
                placeholder="Add a brief note..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Send Invitation
              </button>
            </form>
          )}
        </div>

        {/* Right Portfolio, Gigs & Work History */}
        <div className="lg:col-span-8 space-y-8">
          {/* Portfolio Projects */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">Portfolio Showcase</h2>
            {(!student.portfolioItems || student.portfolioItems.length === 0) ? (
              <p className="text-sm text-slate-500">
                No portfolio projects added yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {student.portfolioItems.map((item) => {
                  const safeLink = sanitizeUrl(item.projectUrl);
                  return (
                    <div
                      key={item.id}
                      className="p-4 border border-slate-200 rounded-lg space-y-2 bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-700 hover:text-emerald-800 shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student's Published Gigs */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Published Gigs ({studentGigs.length})
            </h2>
            {studentGigs.length === 0 ? (
              <p className="text-sm text-slate-500">No published gigs yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {studentGigs.map((g) => (
                  <motion.button
                    key={g.id}
                    type="button"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.99 }}
                    transition={{ duration: 0.2, ease: OUTPACE_EASE }}
                    onClick={() => onSelectGig(g)}
                    className="group text-left border border-slate-200 rounded-lg overflow-hidden hover:border-emerald-500 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={g.coverImage}
                        alt={g.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                        {g.title}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{g.minDeliveryDays}d delivery</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          From ₹{g.startingPriceInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </div>

          {/* Reviews */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Work History &amp; Client Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No client reviews yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <div key={rev.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-900">{rev.reviewerName}</span>
                      <span className="font-mono text-xs tabular-nums inline-flex items-center gap-1">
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
      </div>

      {/* Edit Own Profile Modal */}
      <AnimatePresence>
        {editing && (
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
            <h2 className="font-display text-xl font-bold text-slate-900">
              Edit Profile &amp; Portfolio
            </h2>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <label className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  Upload Profile Photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {avatarUrl && <span className="text-xs text-emerald-700">Photo updated</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="College / University"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="Course (e.g. B.Tech)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="Branch"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(Number(e.target.value))}
                  placeholder="Graduation Year"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Skills (comma-separated)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="GitHub URL"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="LinkedIn URL"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="About your skills and coursework..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />

              {/* Portfolio builder */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-900">Portfolio Projects</div>
                {portfolioItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{item.title}</span> —{' '}
                      <span className="text-slate-600">{item.description}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPortfolioItems((prev) => prev.filter((p) => p.id !== item.id))
                      }
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newPortTitle}
                    onChange={(e) => setNewPortTitle(e.target.value)}
                    placeholder="Project title"
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={newPortDesc}
                    onChange={(e) => setNewPortDesc(e.target.value)}
                    placeholder="Short summary"
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newPortUrl}
                      onChange={(e) => setNewPortUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={handleAddPortfolioItem}
                      className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
