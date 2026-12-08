import React, { useRef, useState } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { readImageAsPngDataUrl } from '../utils/imageUpload';

export const PngImageInput = ({
  value = '',
  onChange,
  label = 'Item Photo (PNG)',
  accent = 'emerald',
}) => {
  const fileInputRef = useRef(null);
  const [uploadError, setUploadError] = useState('');
  const [processing, setProcessing] = useState(false);

  const isDataUrl = value.startsWith('data:image/');
  const focusRing = accent === 'teal' ? 'focus:ring-teal-500' : 'focus:ring-emerald-500';
  const dropHover =
    accent === 'teal'
      ? 'hover:border-teal-400 hover:bg-teal-50/40'
      : 'hover:border-emerald-400 hover:bg-emerald-50/40';

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setProcessing(true);
    try {
      const pngDataUrl = await readImageAsPngDataUrl(file);
      onChange(pngDataUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not process image.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-slate-700">{label}</label>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,.png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {value ? (
        <div className="relative rounded-xl border border-slate-200 bg-slate-50 p-2 flex items-center gap-3">
          <img
            src={value}
            alt="Selected item preview"
            className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              {isDataUrl ? 'PNG image attached' : 'Custom image URL attached'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {isDataUrl ? 'Ready to upload with your post' : value}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => {
                setUploadError('');
                onChange('');
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
              title="Remove image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className={`w-full rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-center transition ${dropHover}`}
        >
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-500 shadow-2xs">
              {processing ? <ImageIcon className="w-4 h-4 animate-pulse" /> : <Upload className="w-4 h-4" />}
            </div>
            <p className="text-xs font-semibold text-slate-700">
              {processing ? 'Processing PNG...' : 'Click to upload a PNG image'}
            </p>
            <p className="text-[11px] text-slate-400">
              PNG supported (other image formats auto-converted to PNG, max 5 MB)
            </p>
          </div>
        </button>
      )}

      {!isDataUrl && (
        <input
          type="url"
          placeholder="Or paste an image URL (optional)..."
          value={value}
          onChange={(e) => {
            setUploadError('');
            onChange(e.target.value);
          }}
          className={`w-full text-[11px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 focus:outline-none focus:ring-2 ${focusRing}`}
        />
      )}

      {uploadError && (
        <p className="text-[11px] text-rose-600 font-medium">{uploadError}</p>
      )}
    </div>
  );
};
