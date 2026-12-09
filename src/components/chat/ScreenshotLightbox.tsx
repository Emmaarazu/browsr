'use client';

import { X } from 'lucide-react';
import type { BrowserScreenshotRecord } from '@/types/browsr';

interface ScreenshotLightboxProps {
  screenshot: BrowserScreenshotRecord | null;
  onClose: () => void;
}

export function ScreenshotLightbox({ screenshot, onClose }: ScreenshotLightboxProps) {
  if (!screenshot || !screenshot.signed_url) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged browser screenshot"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col p-3 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4 pb-3">
        <div className="min-w-0">
          <p className="text-xs font-mono text-[#F4F4F5] truncate">{screenshot.page_url}</p>
          <p className="text-[11px] text-[#9CA3AF] tabular-nums">
            {new Date(screenshot.created_at).toLocaleString()}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close enlarged screenshot"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#111318] border border-white/[0.1] text-[#F4F4F5] hover:bg-[#171A21] transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center overflow-auto">
        <img
          src={screenshot.signed_url}
          alt={`Browser screenshot of ${screenshot.page_url}`}
          referrerPolicy="no-referrer"
          className="max-w-full max-h-full object-contain rounded-xl border border-white/[0.1]"
        />
      </div>
    </div>
  );
}
