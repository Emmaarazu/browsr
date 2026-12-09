'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bot, ExternalLink, MessageCircle, X } from 'lucide-react';
import { SiteFavicon } from './SiteFavicon';

interface BrowserViewerSheetProps {
  site: {
    title: string;
    url: string;
    faviconUrl?: string | null;
  } | null;
  onClose: () => void;
  onAskAssistant: (url: string, title: string) => void;
}

export function BrowserViewerSheet({ site, onClose, onAskAssistant }: BrowserViewerSheetProps) {
  const [showEmbed, setShowEmbed] = useState(false);

  if (!site) return null;

  const isSafeHttp = /^https?:\/\//i.test(site.url);
  const safeHref = isSafeHttp ? site.url : '#';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111318] border border-white/[0.1] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SiteFavicon src={site.faviconUrl} title={site.title} sizeClass="w-9 h-9" />
            <div className="min-w-0">
              <h3 id="viewer-title" className="text-sm font-semibold text-[#F4F4F5] truncate">
                {site.title}
              </h3>
              <p className="text-xs font-mono text-[#9CA3AF] truncate">{site.url}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close website viewer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2.5">
            {isSafeHttp && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open website</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onAskAssistant(site.url, site.title)}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-blue-400" />
              <span>Ask AI about page</span>
            </button>

            <Link
              href={`/chat?url=${encodeURIComponent(site.url)}`}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap"
            >
              <Bot className="w-4 h-4 text-[#9CA3AF]" />
              <span>Automate in Chat</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowEmbed((prev) => !prev)}
              className="h-11 px-3.5 rounded-xl bg-transparent hover:bg-white/[0.04] border border-white/[0.08] text-xs text-[#9CA3AF] hover:text-[#F4F4F5] transition-colors whitespace-nowrap"
            >
              {showEmbed ? 'Hide embed preview' : 'Try embed preview'}
            </button>
          </div>

          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Many websites block iframe embedding for security. Use{' '}
            <span className="text-[#D1D5DB]">Open website</span> for direct browsing,{' '}
            <span className="text-[#D1D5DB]">Ask AI about page</span> to inspect text content, or{' '}
            <span className="text-[#D1D5DB]">Automate in Chat</span> for remote Chromium control.
          </p>

          {showEmbed && isSafeHttp && (
            <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#090A0D]">
              <iframe
                src={safeHref}
                title={site.title}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                className="w-full h-[52dvh] bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
