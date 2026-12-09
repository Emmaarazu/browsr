'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw, X } from 'lucide-react';
import type { WebsiteWidget } from '@/types/browsr';
import { SiteFavicon } from './SiteFavicon';

interface WidgetModalProps {
  open: boolean;
  accessToken: string | null;
  editingWidget: WebsiteWidget | null;
  onClose: () => void;
  onSaved: (widget: WebsiteWidget, isEdit: boolean) => void;
}

export function WidgetModal({
  open,
  accessToken,
  editingWidget,
  onClose,
  onSaved,
}: WidgetModalProps) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingWidget) {
      setUrl(editingWidget.url);
      setTitle(editingWidget.title);
      setFaviconUrl(editingWidget.favicon_url);
    } else {
      setUrl('');
      setTitle('');
      setFaviconUrl(null);
    }
    setError(null);
  }, [open, editingWidget]);

  if (!open) return null;

  const handleFetchMetadata = async () => {
    if (!url.trim() || !accessToken) return;
    setError(null);
    setFetchingMeta(true);
    try {
      const res = await fetch('/api/widgets/metadata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not retrieve website details.');
        return;
      }
      setUrl(data.url || url.trim());
      if (data.title && !title.trim()) {
        setTitle(data.title);
      } else if (data.title) {
        setTitle(data.title);
      }
      setFaviconUrl(data.faviconUrl ?? null);
    } catch {
      setError('Failed to retrieve website details.');
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      setError('Sign in to save website widgets.');
      return;
    }
    if (!url.trim()) {
      setError('Please enter a website URL.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const isEdit = Boolean(editingWidget);
      const endpoint = isEdit ? `/api/widgets/${editingWidget!.id}` : '/api/widgets';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          url: url.trim(),
          title: title.trim() || undefined,
          favicon_url: faviconUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to save website widget.');
        return;
      }
      onSaved(data.widget, isEdit);
      onClose();
    } catch {
      setError('Network error while saving widget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="widget-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#111318] border border-white/[0.1] p-5 sm:p-6 space-y-5">
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3">
          <h3 id="widget-modal-title" className="text-base font-semibold text-[#F4F4F5]">
            {editingWidget ? 'Edit website' : 'Add website'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="widget-url" className="block text-xs font-medium text-[#D1D5DB]">
              Website URL
            </label>
            <div className="flex items-center gap-2">
              <input
                id="widget-url"
                type="text"
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com"
                className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
              />
              <button
                type="button"
                onClick={handleFetchMetadata}
                disabled={fetchingMeta || !url.trim()}
                title="Fetch site title and favicon"
                className="h-11 px-3.5 rounded-xl bg-[#171A21] hover:bg-[#1E222B] disabled:opacity-50 border border-white/[0.08] text-xs font-medium text-[#F4F4F5] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {fetchingMeta ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Fetch</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="widget-title" className="block text-xs font-medium text-[#D1D5DB]">
              Display name
            </label>
            <div className="flex items-center gap-3">
              <SiteFavicon src={faviconUrl} title={title || url || 'W'} sizeClass="w-11 h-11" />
              <input
                id="widget-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional (auto-detected if blank)"
                maxLength={120}
                className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-medium text-white transition-colors"
            >
              {saving ? 'Saving...' : editingWidget ? 'Save changes' : 'Save website'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
