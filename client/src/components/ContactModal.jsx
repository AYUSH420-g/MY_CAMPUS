import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { X, Mail, Phone, MapPin, ShieldCheck, Copy, Check, MessageSquare, Lock, Sparkles } from 'lucide-react';

export const ContactModal = ({ item, isOpen, onClose }) => {
  const { isAuthenticated, demoLogin } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  if (!isOpen || !item) return null;

  const contact = item.contactInfo || {};
  const owner = item.seller || item.reporter || {};
  const isRedacted = !isAuthenticated || contact.redacted;
  const email = !isRedacted ? (contact.email || owner.email || '') : '';
  const phone = !isRedacted ? (contact.phone || owner.phone || '') : '';
  const preferred = contact.preferredMethod || 'Campus Meetup';

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopied(field);
    toast.success(`${field === 'email' ? 'Email' : 'Phone'} copied to clipboard`);
    setTimeout(() => setCopied(''), 2000);
  };

  const handleDemoLogin = async () => {
    setSigningIn(true);
    try {
      await demoLogin('aarav@campus.edu');
      toast.success('Signed in! Contact details unlocked.');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Demo login failed');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Contact Student</h3>
              <p className="text-xs text-slate-500 truncate max-w-[240px]">{item.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* User profile snippet */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
            <img
              src={owner.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(owner.name || 'Student')}`}
              alt={owner.name || 'Student'}
              className="w-10 h-10 rounded-full object-cover border border-slate-200"
            />
            <div>
              <h4 className="text-sm font-bold text-slate-900">{owner.name || 'Campus Student'}</h4>
              <p className="text-xs text-slate-500">{owner.campus || 'Dhirubhai Ambani University'}</p>
              <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-semibold mt-0.5">
                <span>Preferred: {preferred}</span>
              </div>
            </div>
          </div>

          {isRedacted ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
              <div className="flex items-start gap-2.5 text-amber-900">
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold">Student Contact Details Protected</p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    To protect student privacy from external scrapers, email addresses and phone numbers are only visible to signed-in campus members.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleDemoLogin}
                  className="flex-1 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {signingIn ? 'Signing in...' : '1-Click Demo Login'}
                </button>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="py-2 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100/60 transition"
                >
                  Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {email && (
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-slate-300 transition">
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Campus Email</p>
                      <p className="text-xs font-semibold text-slate-800">{email}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => copyToClipboard(email, 'email')}
                    className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition"
                    title="Copy email"
                  >
                    {copied === 'email' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {phone && (
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-slate-300 transition">
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-teal-600" />
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Phone / WhatsApp</p>
                      <p className="text-xs font-semibold text-slate-800">{phone}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => copyToClipboard(phone, 'phone')}
                    className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition"
                    title="Copy phone"
                  >
                    {copied === 'phone' ? <Check className="w-4 h-4 text-teal-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Handover location */}
          <div className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200">
            <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
            <div>
              <p className="text-[10px] text-slate-400 uppercase font-semibold">Meetup Location</p>
              <p className="text-xs font-semibold text-slate-800">{item.location || 'Campus Public Area'}</p>
            </div>
          </div>

          {/* Safety note */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[11px]">
              For personal security, always complete exchanges in visible campus areas like the Central Foyer or Resource Centre lobby.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
