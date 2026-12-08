import React, { useMemo, useState } from 'react';
import { Search, Star, GraduationCap, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { UserPublicProfile } from '../types/marketplace';
import { OUTPACE_EASE, RevealBlock, StaggerGrid, StaggerItem } from './MotionPrimitives';

interface FreelancersDirectoryProps {
  freelancers: UserPublicProfile[];
  onlineUserIds: string[];
  onSelectFreelancer: (uid: string) => void;
}

export function FreelancersDirectory({
  freelancers,
  onlineUserIds,
  onSelectFreelancer,
}: FreelancersDirectoryProps) {
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('');

  const colleges = useMemo(
    () => Array.from(new Set(freelancers.map((f) => f.college).filter(Boolean))),
    [freelancers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return freelancers.filter((f) => {
      if (collegeFilter && f.college !== collegeFilter) return false;
      if (!q) return true;
      return (
        f.fullName.toLowerCase().includes(q) ||
        f.college.toLowerCase().includes(q) ||
        (f.branch || '').toLowerCase().includes(q) ||
        (f.skills || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [freelancers, search, collegeFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Student Freelancers Directory
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Explore verified university portfolios, technical branches, skills, and client ratings.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, skill, or branch..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Colleges &amp; Universities</option>
            {colleges.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <RevealBlock className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            No student profiles found
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {freelancers.length === 0
              ? 'Sign in and complete your student onboarding profile to appear in the campus talent directory.'
              : 'Try clearing your search or college filter.'}
          </p>
        </RevealBlock>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((student) => {
            const isOnline = onlineUserIds.includes(student.uid);
            return (
              <StaggerItem key={student.uid}>
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.18, ease: OUTPACE_EASE }}
                  onClick={() => onSelectFreelancer(student.uid)}
                  className="w-full h-full text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-500 transition-colors flex flex-col justify-between space-y-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {student.avatarUrl ? (
                          <img
                            src={student.avatarUrl}
                            alt={student.fullName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserIcon className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold text-slate-900 truncate">
                          {student.fullName}
                        </div>
                        <div className="text-xs text-slate-600 truncate">{student.college}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {[student.course, student.branch, student.graduationYear]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>

                    {student.bio && (
                      <p className="text-sm text-slate-600 line-clamp-2">{student.bio}</p>
                    )}

                    {student.skills && student.skills.length > 0 && (
                      <div className="text-xs text-slate-500 truncate">
                        {student.skills.slice(0, 4).join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-900 tabular-nums">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {student.reviewCount > 0
                          ? `${student.avgRating.toFixed(1)} (${student.reviewCount})`
                          : 'New'}
                      </span>
                      <span className="font-mono tabular-nums">
                        {student.completedOrders} orders
                      </span>
                    </div>
                    <span className={isOnline ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {isOnline ? 'Online' : 'View Profile'}
                    </span>
                  </div>
                </motion.button>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}
    </div>
  );
}
