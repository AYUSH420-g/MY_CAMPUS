import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { ItemCard } from '../components/ItemCard';
import {
  ShoppingBag,
  Search,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const CATEGORIES = [
  'All',
  'Books',
  'Calculators & Tech',
  'Lab & Stationery',
  'Dorm & Room Gear',
  'Electronics',
  'Sports & Fitness',
  'Other',
];

const CONDITIONS = ['all', 'Brand New', 'Like New', 'Gently Used', 'Acceptable'];

export const MarketplacePage = ({ onOpenPostModal, onContact }) => {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || 'all');
  const [condition, setCondition] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchItems = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const data = await api.marketplace.getAll({
        search: search.trim(),
        category: selectedCategory,
        listingType,
        condition,
        maxPrice,
        sortBy,
        status: 'active',
        page: targetPage,
        limit: 12,
      });
      setItems(data.items || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Failed to fetch marketplace items:', err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, listingType, condition, maxPrice, sortBy, page]);

  useEffect(() => {
    fetchItems(page);
  }, [selectedCategory, listingType, condition, sortBy, page]);

  useEffect(() => {
    const refresh = () => fetchItems(1);
    window.addEventListener('campuscircle:itemCreated', refresh);
    window.addEventListener('campuscircle:itemUpdated', refresh);
    return () => {
      window.removeEventListener('campuscircle:itemCreated', refresh);
      window.removeEventListener('campuscircle:itemUpdated', refresh);
    };
  }, [fetchItems]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchItems(1);
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('All');
    setListingType('all');
    setCondition('all');
    setMaxPrice('');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-700 to-teal-800 rounded-3xl p-6 sm:p-10 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold backdrop-blur-xs">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Campus Student Marketplace</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Rent & Buy Gear Peer-to-Peer
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
            Borrow a graphing calculator for midterms, purchase textbooks from last semester&apos;s students, or find mini fridges and dorm desks.
          </p>
        </div>

        <button
          onClick={onOpenPostModal}
          className="px-5 py-3 rounded-xl bg-white text-emerald-900 font-bold text-xs sm:text-sm shadow-md hover:bg-emerald-50 transition shrink-0 flex items-center gap-2"
        >
          <PlusCircle className="w-4 h-4 text-emerald-700" />
          Post Listing
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col lg:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by title, course (e.g. B.S. Grewal, Casio fx-991EX, Study Chair)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-10 pr-20 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 px-3 py-1 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition"
            >
              Search
            </button>
          </form>

          {/* Rent vs Buy Filter Buttons */}
          <div className="flex p-1 bg-slate-100 rounded-xl shrink-0">
            <button
              onClick={() => {
                setListingType('all');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                listingType === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Types
            </button>
            <button
              onClick={() => {
                setListingType('rent');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                listingType === 'rent'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              For Rent
            </button>
            <button
              onClick={() => {
                setListingType('buy');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                listingType === 'buy'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              For Buy
            </button>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <select
              value={condition}
              onChange={(e) => {
                setCondition(e.target.value);
                setPage(1);
              }}
              className="text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Filter by condition"
            >
              {CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond === 'all' ? 'Condition: Any' : cond}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              onBlur={() => {
                setPage(1);
                fetchItems(1);
              }}
              className="w-24 text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Maximum price"
            />

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-semibold text-slate-400 shrink-0 hidden sm:inline">
            {total} {total === 1 ? 'listing' : 'listings'}
          </span>
        </div>
      </div>

      {/* Grid of items */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="text-xs font-medium text-slate-500">Loading campus listings...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-4">
          <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">No items match your criteria</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Try adjusting your search keywords, category filter, or post the first listing for your campus!
            </p>
          </div>
          <div className="flex justify-center gap-2">
            <button
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
            >
              Reset Filters
            </button>
            <button
              onClick={onOpenPostModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
            >
              + Post Listing Now
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} onContact={onContact} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <span className="text-xs font-semibold text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
