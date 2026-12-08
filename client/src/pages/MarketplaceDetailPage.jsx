import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/Badge';
import {
  MapPin,
  Eye,
  ShieldCheck,
  MessageSquare,
  ArrowLeft,
  Share2,
  AlertCircle,
  CheckCircle,
  Pencil,
  Trash2,
} from 'lucide-react';

export const MarketplaceDetailPage = ({ onContact, onEditListing }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchItem = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.marketplace.getById(id);
      setItem(data.item);
    } catch (err) {
      setError('Listing not found or has been removed.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchItem();
    const handleUpdated = () => fetchItem();
    window.addEventListener('campuscircle:itemUpdated', handleUpdated);
    return () => window.removeEventListener('campuscircle:itemUpdated', handleUpdated);
  }, [fetchItem]);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success('Listing link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.marketplace.delete(item._id);
      toast.success('Listing deleted.');
      navigate('/marketplace');
    } catch (err) {
      toast.error(err.message || 'Failed to delete listing');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mx-auto"></div>
        <p className="text-xs text-slate-500 font-medium">Loading listing details...</p>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-md mx-auto space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">{error || 'Item not found'}</h3>
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Marketplace
        </Link>
      </div>
    );
  }

  const isRent = item.listingType === 'rent';
  const seller = item.seller || {};
  const sellerId = typeof item.seller === 'object' ? item.seller?._id : item.seller;
  const isOwner = user && (String(user.id) === String(sellerId) || user.role === 'admin');

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back button & actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Marketplace
        </Link>

        <div className="flex items-center gap-2">
          {isOwner && (
            <>
              <button
                onClick={() => onEditListing?.(item)}
                className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-slate-700"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
              {confirmDelete ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    disabled={deleting}
                    onClick={handleDelete}
                    className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs font-semibold px-2 py-1.5 text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 transition text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </>
          )}

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition text-slate-700"
          >
            {copied ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied!' : 'Share'}
          </button>
        </div>
      </div>

      {/* Main Detail Grid */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="bg-slate-100 relative min-h-[350px] flex items-center justify-center overflow-hidden">
          <img
            src={item.images?.[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'}
            alt={item.title}
            className="w-full h-full object-cover max-h-[500px]"
          />
          <div className="absolute top-4 left-4 flex gap-2 flex-wrap">
            <Badge variant={isRent ? 'rent' : 'buy'} size="md">
              {isRent ? 'Available for Rent' : 'Available for Sale'}
            </Badge>
            <Badge variant="default" size="md" className="bg-white/90 backdrop-blur-md">
              {item.condition}
            </Badge>
            {item.status && item.status !== 'active' && (
              <Badge variant="resolved" size="md">
                {item.status.toUpperCase()}
              </Badge>
            )}
          </div>

          <div className="absolute bottom-4 right-4 bg-slate-900/70 backdrop-blur-md text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1 font-medium">
            <Eye className="w-3.5 h-3.5" />
            {item.views || 1} views
          </div>
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                {item.category}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                {item.title}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-2">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {item.location}
                </span>
                <span>•</span>
                <span>{item.campus}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-black text-slate-900">₹{Number(item.price || 0).toLocaleString('en-IN')}</span>
                {isRent && (
                  <span className="text-xs font-semibold text-slate-500 ml-1.5">
                    /{item.rentalPeriod?.replace('per ', '') || 'semester'}
                  </span>
                )}
              </div>
              {isRent && item.deposit > 0 && (
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-700">₹{Number(item.deposit).toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-slate-400 block">Refundable deposit</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Description & Notes
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {item.description}
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={seller.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seller.name || 'Student')}`}
                  alt={seller.name}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{seller.name || 'Campus Student'}</h4>
                  <p className="text-xs text-slate-500">{seller.campus || 'Dhirubhai Ambani University'}</p>
                </div>
              </div>

              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                Campus Member
              </span>
            </div>

            <button
              onClick={() => onContact?.(item)}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
            >
              <MessageSquare className="w-4 h-4" />
              Contact Seller / Arrange Campus Handover
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Recommended handover in Central Foyer, Resource Centre, or Student Canteen.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
