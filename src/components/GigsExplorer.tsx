import React, { useMemo, useState } from 'react';
import { Search, Star, Clock, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { CATEGORIES, Gig } from '../types/marketplace';
import { OUTPACE_EASE, RevealBlock, StaggerGrid, StaggerItem } from './MotionPrimitives';

interface GigsExplorerProps {
  gigs: Gig[];
  initialQuery: string;
  initialCategory: string;
  onSelectGig: (gig: Gig) => void;
  onOpenCreateGig: () => void;
}

export function GigsExplorer({
  gigs,
  initialQuery,
  initialCategory,
  onSelectGig,
  onOpenCreateGig,
}: GigsExplorerProps) {
  const [search, setSearch] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [maxDays, setMaxDays] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'rating' | 'price_asc'>('newest');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const maxP = maxPrice ? Number(maxPrice) : Infinity;
    const maxD = maxDays ? Number(maxDays) : Infinity;

    const list = gigs.filter((g) => {
      if (category && g.category !== category) return false;
      if (g.startingPriceInr > maxP) return false;
      if (g.minDeliveryDays > maxD) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.sellerName.toLowerCase().includes(q) ||
        g.sellerCollege.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount);
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.startingPriceInr - b.startingPriceInr);
    }
    return list;
  }, [gigs, search, category, maxPrice, maxDays, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Student Gigs Marketplace
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compare fixed-scope Basic, Standard, and Premium packages crafted by college talent.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          transition={{ duration: 0.16, ease: OUTPACE_EASE }}
          onClick={onOpenCreateGig}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Publish a Gig</span>
        </motion.button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search skills, college, or service..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="">Any Budget (INR)</option>
              <option value="500">Up to ₹500</option>
              <option value="1500">Up to ₹1,500</option>
              <option value="5000">Up to ₹5,000</option>
              <option value="15000">Up to ₹15,000</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={maxDays}
              onChange={(e) => setMaxDays(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="">Any Delivery</option>
              <option value="2">Up to 2 days</option>
              <option value="5">Up to 5 days</option>
              <option value="14">Up to 14 days</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'rating' | 'price_asc')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="newest">Sort: Newest</option>
              <option value="rating">Sort: Top Rated</option>
              <option value="price_asc">Sort: Lowest Price</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              category === '' ? 'text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            {category === '' && (
              <motion.span
                layoutId="gigs-cat-active"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 bg-slate-900 rounded-lg"
              />
            )}
            <span className="relative z-10">All Categories</span>
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                category === cat ? 'text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {category === cat && (
                <motion.span
                  layoutId="gigs-cat-active"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 bg-emerald-600 rounded-lg"
                />
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <RevealBlock className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            No matching gigs found
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {gigs.length === 0
              ? 'No student gigs have been published yet. Create the first service listing to kick off the marketplace.'
              : 'Try adjusting your search keywords, category, or budget filter.'}
          </p>
          {gigs.length === 0 && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.16, ease: OUTPACE_EASE }}
              onClick={onOpenCreateGig}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Publish First Gig
            </motion.button>
          )}
        </RevealBlock>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((gig) => (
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
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 truncate">
                      <span>{gig.sellerName}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{gig.sellerCollege}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-emerald-700 line-clamp-2 transition-colors">
                      {gig.title}
                    </h3>
                    <div className="text-xs text-slate-500">{gig.category}</div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-900 tabular-nums">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {gig.reviewCount > 0 ? `${gig.avgRating.toFixed(1)} (${gig.reviewCount})` : 'New'}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {gig.minDeliveryDays}d
                      </span>
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      ₹{gig.startingPriceInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </motion.button>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
