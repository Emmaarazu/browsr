'use client';

import React from 'react';
import { Globe, Loader2, Pencil, Trash2, X } from 'lucide-react';
import type { WebsiteWidget } from '@/types/browsr';
import { SiteFavicon } from './SiteFavicon';

interface TabOptionsSheetProps {
  widget: WebsiteWidget | null;
  deleting: boolean;
  onClose: () => void;
  onOpen: (widget: WebsiteWidget) => void;
  onEdit: (widget: WebsiteWidget) => void;
  onDelete: (widget: WebsiteWidget) => void;
}

export function TabOptionsSheet({
  widget,
  deleting,
  onClose,
  onOpen,
  onEdit,
  onDelete,
}: TabOptionsSheetProps) {
  if (!widget) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tab-options-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#111318] border border-white/[0.1] overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SiteFavicon src={widget.favicon_url} title={widget.title} sizeClass="w-9 h-9" />
            <div className="min-w-0">
              <h3 id="tab-options-title" className="text-sm font-semibold text-[#F4F4F5] truncate">
                {widget.title}
              </h3>
              <p className="text-[11px] font-mono text-[#9CA3AF] truncate">{widget.url}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tab options"
            className="h-10 w-10 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 space-y-1">
          <button
            type="button"
            onClick={() => onOpen(widget)}
            className="w-full min-h-[48px] px-3.5 rounded-xl hover:bg-white/[0.05] flex items-center gap-3 text-sm font-medium text-[#F4F4F5] transition-colors"
          >
            <Globe className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Open in Browsr</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(widget)}
            className="w-full min-h-[48px] px-3.5 rounded-xl hover:bg-white/[0.05] flex items-center gap-3 text-sm font-medium text-[#F4F4F5] transition-colors"
          >
            <Pencil className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            <span>Edit Tab</span>
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={() => onDelete(widget)}
            className="w-full min-h-[48px] px-3.5 rounded-xl hover:bg-red-950/50 flex items-center gap-3 text-sm font-medium text-red-300 transition-colors disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Trash2 className="w-4 h-4 shrink-0" />
            )}
            <span>{deleting ? 'Deleting tab...' : 'Delete Tab'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
