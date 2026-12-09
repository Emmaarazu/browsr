'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Globe, Loader2, MessageCircle, Search, X } from 'lucide-react';
import type { SearchHistoryEntry, SearchResultItem } from '@/types/browsr';
import { SiteFavicon } from './SiteFavicon';

interface SearchOverlayProps {
  open: boolean;
  query: string;
  activeQuery: string;
  results: SearchResultItem[];
  history: SearchHistoryEntry[];
  searching: boolean;
  hasSearched: boolean;
  searchError: string | null;
  searchProviderConfigured: boolean;
  onQueryChange: (val: string) => void;
  onSubmitSearch: (queryOverride?: string) => void;
  onOpenUrl: (url: string, title?: string) => void;
  onOpenAiAssistant: () => void;
  onClose: () => void;
}

export function detectDirectUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.toString();
    } catch {
      return null;
    }
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.toString();
    } catch {
      return null;
    }
  }
  return null;
}

export function SearchOverlay({
  open,
  query,
  activeQuery,
  results,
  history,
  searching,
  hasSearched,
  searchError,
  searchProviderConfigured,
  onQueryChange,
  onSubmitSearch,
  onOpenUrl,
  onOpenAiAssistant,
  onClose,
}: SearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [open]);

  if (!open) return null;

  const directUrl = detectDirectUrl(query);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (directUrl) {
      onOpenUrl(directUrl, query.trim());
      return;
    }
    onSubmitSearch(query);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Browsr"
      className="fixed inset-0 z-50 bg-[#090A0D] flex flex-col"
    >
      {/* Chrome-style Search Top Header (no 'v' collapse arrow on this overlay) */}
      <div className="px-3 sm:px-5 py-2.5 border-b border-white/[0.08] bg-[#0D0F14] flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="h-11 w-11 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.06] transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <form onSubmit={handleFormSubmit} className="flex-1 min-w-0 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search Browsr or type a URL"
              aria-label="Search Browsr or enter URL"
              className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#14171F] border border-white/[0.1] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Clear search input"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="h-11 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {directUrl ? 'Open' : searching ? '...' : 'Search'}
          </button>
        </form>
      </div>

      {/* Overlay Scroll Body */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 max-w-4xl w-full mx-auto space-y-4">
        {/* Direct URL Quick Open Action */}
        {directUrl && (
          <button
            type="button"
            onClick={() => onOpenUrl(directUrl, query.trim())}
            className="w-full rounded-2xl bg-[#111318] hover:bg-[#171B24] border border-blue-500/35 px-4 py-3.5 flex items-center gap-3 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#F4F4F5] truncate">Open in Browsr</p>
              <p className="text-xs font-mono text-blue-400 truncate">{directUrl}</p>
            </div>
          </button>
        )}

        {/* Recent Searches when idle or typing */}
        {history.length > 0 && !searching && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#6B7280] px-1">Recent searches</p>
            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.05]">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onQueryChange(item.query);
                    const maybeUrl = detectDirectUrl(item.query);
                    if (maybeUrl) {
                      onOpenUrl(maybeUrl, item.query);
                    } else {
                      onSubmitSearch(item.query);
                    }
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-white/[0.03] transition-colors min-h-[44px]"
                >
                  <Search className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                  <span className="text-xs sm:text-sm text-[#E5E7EB] truncate">{item.query}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Loading State */}
        {searching && (
          <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 flex items-center justify-center gap-2.5 text-xs text-[#9CA3AF]">
            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
            <span>Searching for &ldquo;{activeQuery}&rdquo;...</span>
          </div>
        )}

        {/* Search Error */}
        {!searching && searchError && (
          <div
            role="alert"
            className="rounded-2xl bg-[#111318] border border-red-500/30 p-4 space-y-1.5 text-xs"
          >
            <p className="font-medium text-red-300">{searchError}</p>
            {!searchProviderConfigured && (
              <p className="text-[#9CA3AF]">
                Set <code className="font-mono text-[#F4F4F5]">SEARCH_PROVIDER</code> and{' '}
                <code className="font-mono text-[#F4F4F5]">SEARCH_PROVIDER_API_KEY</code> in server
                env vars for web search, or type any website domain directly (e.g.{' '}
                <code className="font-mono text-[#F4F4F5]">wikipedia.org</code>) to open it in Browsr.
              </p>
            )}
          </div>
        )}

        {/* Search Results — Clicking ANY result opens inside Browsr's own browser */}
        {!searching && !searchError && hasSearched && results.length === 0 && (
          <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 text-center text-xs text-[#9CA3AF]">
            No search results returned for &ldquo;{activeQuery}&rdquo;.
          </div>
        )}

        {!searching && results.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs text-[#9CA3AF] truncate">
                Results for &ldquo;{activeQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={onOpenAiAssistant}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Ask AI</span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
              {results.map((result, idx) => (
                <button
                  key={`${result.url}-${idx}`}
                  type="button"
                  onClick={() => onOpenUrl(result.url, result.title)}
                  className="w-full p-4 text-left hover:bg-white/[0.03] transition-colors space-y-1.5 block"
                >
                  <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                    <SiteFavicon
                      src={result.faviconUrl}
                      title={result.domain || result.title}
                      sizeClass="w-5 h-5"
                    />
                    <span className="truncate">{result.domain}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#F4F4F5] leading-snug">
                    {result.title}
                  </p>
                  {result.snippet && (
                    <p className="text-xs text-[#9CA3AF] leading-relaxed line-clamp-2">
                      {result.snippet}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
