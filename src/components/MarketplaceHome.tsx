import React, { useRef, useState } from 'react';
import { Search, ArrowRight, Star, Briefcase, Sparkles, Clock } from 'lucide-react';
import { motion, useScroll, useTransform } from 'motion/react';
import { CATEGORIES, Gig, Project } from '../types/marketplace';
import { AppView } from './Navbar';
import {
  MaskedHeadline,
  OUTPACE_EASE,
  RevealBlock,
  StaggerGrid,
  StaggerItem,
} from './MotionPrimitives';

interface MarketplaceHomeProps {
  gigs: Gig[];
  projects: Project[];
  onSearchGigs: (query: string, category?: string) => void;
  onSelectGig: (gig: Gig) => void;
  onNavigate: (view: AppView) => void;
  onOpenCreateGig: () => void;
  onOpenCreateProject: () => void;
}

const FEATURED_CATEGORIES = [
  {
    name: 'Web & App Engineering',
    summary: 'Full-stack React apps, campus portals, APIs, and bug fixes.',
    image: '/src/assets/images/cat_web_engineering_1795292079175.jpg',
  },
  {
    name: 'UI/UX & Graphic Design',
    summary: 'Figma systems, club posters, pitch decks, and brand identities.',
    image: '/src/assets/images/cat_brand_design_1795292080114.jpg',
  },
  {
    name: 'Video, Motion & Audio',
    summary: 'Reels editing, event aftermovies, podcast mastering, and motion.',
    image: '/src/assets/images/cat_video_media_1795292080748.jpg',
  },
];

export function MarketplaceHome({
  gigs,
  projects,
  onSearchGigs,
  onSelectGig,
  onNavigate,
  onOpenCreateGig,
  onOpenCreateProject,
}: MarketplaceHomeProps) {
  const [searchInput, setSearchInput] = useState('');
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroImgY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const heroImgScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.12]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchGigs(searchInput);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Storefront Hero */}
      <section ref={heroRef} className="bg-white border-b border-slate-200 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: OUTPACE_EASE }}
                className="text-xs font-semibold text-emerald-700 tracking-wide"
              >
                Student Freelance &amp; Micro-Gig Network
              </motion.div>

              <MaskedHeadline
                lines={[
                  'Hire verified college talent',
                  'or ship your first paid gig.',
                ]}
                className="font-display text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12] [text-wrap:balance]"
              />

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16, ease: OUTPACE_EASE }}
                className="text-base text-slate-600 leading-relaxed max-w-xl"
              >
                GigCampus pairs Fiverr-style fixed-price student micro-gigs with Upwork-style custom
                projects, real-time collaboration, and Razorpay INR escrow.
              </motion.p>

              <motion.form
                onSubmit={handleHeroSearch}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24, ease: OUTPACE_EASE }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search React developer, Figma UI, video editing..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition-colors"
                  />
                </div>
                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.16, ease: OUTPACE_EASE }}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Search Gigs
                </motion.button>
              </motion.form>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.32, ease: OUTPACE_EASE }}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500"
              >
                <span>Popular:</span>
                {CATEGORIES.slice(0, 4).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSearchGigs('', cat)}
                    className="text-slate-700 hover:text-emerald-700 underline decoration-slate-300 underline-offset-4 transition-colors cursor-pointer"
                  >
                    {cat}
                  </button>
                ))}
              </motion.div>
            </div>

            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.12, ease: OUTPACE_EASE }}
            >
              <div className="h-64 sm:h-80 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <motion.img
                  src="/src/assets/images/hero_campus_studio_1795292080181.jpg"
                  alt="College student freelancers collaborating at a bright campus workspace"
                  referrerPolicy="no-referrer"
                  style={{ y: heroImgY, scale: heroImgScale }}
                  className="w-full h-full object-cover will-change-transform"
                />
              </div>
            </motion.div>
          </div>

          {/* 4-column summary bar below split */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.34, ease: OUTPACE_EASE }}
            className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6"
          >
            <div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {gigs.length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Published Student Gigs</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {projects.filter((p) => p.status === 'open').length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Open Custom Projects</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">INR ₹</div>
              <div className="text-xs text-slate-500 mt-0.5">Razorpay Verified Escrow</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">2 Modes</div>
              <div className="text-xs text-slate-500 mt-0.5">Instant Buyer / Seller Switch</div>
            </div>
          </motion.div>
        </div>

        {/* Kinetic Infinite Capability Strip (pauses on hover, links to filtered gigs) */}
        <div className="border-t border-slate-200 bg-slate-50/70 py-3.5 overflow-hidden gc-marquee-wrap">
          <div className="gc-marquee-track items-center">
            {[0, 1].map((dupIdx) => (
              <div key={dupIdx} className="flex items-center shrink-0" aria-hidden={dupIdx === 1}>
                {CATEGORIES.map((cat, idx) => (
                  <button
                    key={`${dupIdx}-${cat}`}
                    type="button"
                    tabIndex={dupIdx === 1 ? -1 : 0}
                    onClick={() => onSearchGigs('', cat)}
                    className="group inline-flex items-center gap-6 px-4 text-xs font-medium text-slate-600 hover:text-emerald-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span className="font-mono text-[11px] text-slate-400 group-hover:text-emerald-600 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span className="font-display font-semibold tracking-tight text-sm text-slate-800 group-hover:text-emerald-700">
                      {cat}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      /
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <RevealBlock className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Explore Campus Categories
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Discover student specialists across engineering, design, media, and academics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gigs')}
            className="group text-sm font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View all categories</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </RevealBlock>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURED_CATEGORIES.map((cat) => (
            <StaggerItem key={cat.name}>
              <motion.button
                type="button"
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.99 }}
                transition={{ duration: 0.18, ease: OUTPACE_EASE }}
                onClick={() => onSearchGigs('', cat.name)}
                className="w-full h-full group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-emerald-500 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300 ease-out"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      {cat.name}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </div>
                  <p className="text-sm text-slate-600">{cat.summary}</p>
                </div>
              </motion.button>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* Live Gigs Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <RevealBlock className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Available Student Gigs
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Fixed-price service packages ready for immediate Razorpay INR checkout.
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.16, ease: OUTPACE_EASE }}
            onClick={onOpenCreateGig}
            className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Publish a Gig
          </motion.button>
        </RevealBlock>

        {gigs.length === 0 ? (
          <RevealBlock className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-emerald-600 mx-auto" />
            <h3 className="font-display text-lg font-bold text-slate-900">
              No gigs published yet
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Be the first student freelancer on GigCampus to publish a packaged service with
              Basic, Standard, and Premium INR tiers.
            </p>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.16, ease: OUTPACE_EASE }}
              onClick={onOpenCreateGig}
              className="mt-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Publish First Gig
            </motion.button>
          </RevealBlock>
        ) : (
          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {gigs.slice(0, 6).map((gig) => (
              <StaggerItem key={gig.id}>
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.18, ease: OUTPACE_EASE }}
                  onClick={() => onSelectGig(gig)}
                  className="w-full h-full group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-emerald-500 transition-colors flex flex-col cursor-pointer"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={gig.coverImage}
                      alt={gig.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300 ease-out"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-500 truncate">
                        <span>{gig.sellerName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{gig.sellerCollege}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-emerald-700 line-clamp-2 transition-colors">
                        {gig.title}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3 text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-900 tabular-nums">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          {gig.reviewCount > 0 ? gig.avgRating.toFixed(1) : 'New'}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {gig.minDeliveryDays}d
                        </span>
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        From ₹{gig.startingPriceInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                </motion.button>
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </section>

      {/* Custom Projects Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <RevealBlock className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Open Client Projects
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Upwork-style custom briefs where students submit tailored INR proposals.
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.16, ease: OUTPACE_EASE }}
            onClick={onOpenCreateProject}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Post a Project
          </motion.button>
        </RevealBlock>

        {projects.filter((p) => p.status === 'open').length === 0 ? (
          <RevealBlock className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-display text-lg font-bold text-slate-900">
              No open custom projects yet
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Need a custom app, research deck, or campus campaign? Post a project brief and compare
              student proposals side by side.
            </p>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.16, ease: OUTPACE_EASE }}
              onClick={onOpenCreateProject}
              className="mt-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Post First Project
            </motion.button>
          </RevealBlock>
        ) : (
          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects
              .filter((p) => p.status === 'open')
              .slice(0, 4)
              .map((proj) => (
                <StaggerItem key={proj.id}>
                  <motion.button
                    type="button"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.99 }}
                    transition={{ duration: 0.18, ease: OUTPACE_EASE }}
                    onClick={() => onNavigate('projects')}
                    className="w-full h-full text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-500 transition-colors space-y-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{proj.category}</span>
                      <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                        ₹{proj.budgetMinInr.toLocaleString('en-IN')} – ₹
                        {proj.budgetMaxInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900">{proj.title}</h3>
                    <p className="text-sm text-slate-600 line-clamp-2">{proj.description}</p>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>Posted by {proj.buyerName}</span>
                      <span className="font-mono tabular-nums">
                        {proj.proposalCount} proposals · Due {proj.deadline}
                      </span>
                    </div>
                  </motion.button>
                </StaggerItem>
              ))}
          </StaggerGrid>
        )}
      </section>
    </div>
  );
}
