'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Globe,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { SearchHistoryEntry, SearchResultItem, WebsiteWidget } from '@/types/browsr';
import { SiteFavicon } from '@/components/tabs/SiteFavicon';
import { WidgetModal } from '@/components/tabs/WidgetModal';
import { BrowserViewerSheet } from '@/components/tabs/BrowserViewerSheet';
import { SearchAssistantSheet } from '@/components/tabs/SearchAssistantSheet';

function getDisplayHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export default function TabsPage() {
  const { user, accessToken, loading: authLoading, providers } = useAuth();

  // Widgets state
  const [widgets, setWidgets] = useState<WebsiteWidget[]>([]);
  const [widgetsLoading, setWidgetsLoading] = useState(false);
  const [widgetsError, setWidgetsError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<WebsiteWidget | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Search state
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchProviderUsed, setSearchProviderUsed] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);

  // Viewer & AI Assistant state
  const [viewerSite, setViewerSite] = useState<{
    title: string;
    url: string;
    faviconUrl?: string | null;
  } | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantTargetUrl, setAssistantTargetUrl] = useState<string | null>(null);
  const [assistantTargetTitle, setAssistantTargetTitle] = useState<string | null>(null);

  const loadWidgetsAndHistory = useCallback(async () => {
    if (!accessToken) {
      setWidgets([]);
      setHistory([]);
      return;
    }

    setWidgetsLoading(true);
    setWidgetsError(null);
    try {
      const [widgetsRes, historyRes] = await Promise.all([
        fetch('/api/widgets', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch('/api/search', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);

      if (widgetsRes.ok) {
        const wJson = await widgetsRes.json();
        setWidgets(wJson.widgets ?? []);
      } else {
        const wErr = await widgetsRes.json().catch(() => ({}));
        setWidgetsError(wErr.error || 'Unable to load saved websites.');
      }

      if (historyRes.ok) {
        const hJson = await historyRes.json();
        setHistory(hJson.history ?? []);
      }
    } catch {
      setWidgetsError('Network error loading saved websites.');
    } finally {
      setWidgetsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (!authLoading) {
      void loadWidgetsAndHistory();
    }
  }, [authLoading, loadWidgetsAndHistory]);

  const executeSearch = async (rawQuery: string) => {
    const clean = rawQuery.trim();
    if (!clean) return;
    if (!accessToken) {
      setSearchError('Please sign in to perform web searches.');
      return;
    }

    setQuery(clean);
    setActiveQuery(clean);
    setSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ query: clean }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSearchResults([]);
        setSearchError(data.error || 'Search request failed.');
        return;
      }

      setSearchResults(data.results ?? []);
      setSearchProviderUsed(data.provider ?? null);
      void loadWidgetsAndHistory();
    } catch {
      setSearchResults([]);
      setSearchError('Network error while performing search.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch(query);
  };

  const handleDeleteWidget = async (id: string) => {
    if (!accessToken) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/widgets/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setWidgets((prev) => prev.filter((w) => w.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSavedWidget = (saved: WebsiteWidget, isEdit: boolean) => {
    setWidgets((prev) => {
      if (isEdit) {
        return prev.map((w) => (w.id === saved.id ? saved : w));
      }
      return [...prev, saved];
    });
  };

  const openAssistantForPage = (url: string, title: string) => {
    setViewerSite(null);
    setAssistantTargetUrl(url);
    setAssistantTargetTitle(title);
    setAssistantOpen(true);
  };

  const openSearchAssistant = () => {
    setAssistantTargetUrl(null);
    setAssistantTargetTitle(null);
    setAssistantOpen(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8 space-y-8">
      {/* Search & AI Companion Header */}
      <section aria-label="Web search" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
              Tabs
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Personal website dashboard, manual search, and search companion.
            </p>
          </div>
          {!authLoading && !user && (
            <Link
              href="/auth"
              className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Sign in to sync widgets
            </Link>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the web..."
              aria-label="Search query"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111318] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-w-[44px]"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>

          <button
            type="button"
            onClick={openSearchAssistant}
            aria-label="Open AI search assistant"
            title="AI search assistant"
            className="h-11 w-11 rounded-xl bg-[#111318] hover:bg-[#171A21] border border-white/[0.08] text-[#9CA3AF] hover:text-blue-400 flex items-center justify-center transition-colors shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        </form>

        {/* Recent Search Queries */}
        {history.length > 0 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1 text-xs text-[#9CA3AF]">
            <span className="shrink-0 text-[#6B7280]">Recent:</span>
            {history.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void executeSearch(item.query)}
                className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
              >
                {item.query}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Search Results Section */}
      {(searching || hasSearched || searchError) && (
        <section aria-label="Search results" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF] min-w-0">
              <span className="font-medium text-[#D1D5DB] truncate">
                {searching ? `Searching for "${activeQuery}"...` : `Results for "${activeQuery}"`}
              </span>
              {searchProviderUsed && !searching && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{searchProviderUsed}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {searchResults.length > 0 && (
                <button
                  type="button"
                  onClick={openSearchAssistant}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
                >
                  Ask AI about results
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setHasSearched(false);
                  setSearchResults([]);
                  setSearchError(null);
                }}
                aria-label="Clear search results"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {searching && (
            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-4 space-y-2 animate-pulse">
                  <div className="h-3.5 w-32 bg-white/[0.06] rounded" />
                  <div className="h-4 w-3/4 bg-white/[0.08] rounded" />
                  <div className="h-3 w-full bg-white/[0.05] rounded" />
                </div>
              ))}
            </div>
          )}

          {!searching && searchError && (
            <div
              role="alert"
              className="rounded-2xl bg-[#111318] border border-red-500/30 p-4 space-y-1.5 text-xs"
            >
              <p className="font-medium text-red-300">{searchError}</p>
              {providers && !providers.search.configured && (
                <p className="text-[#9CA3AF]">
                  Configure <code className="font-mono text-[#F4F4F5]">SEARCH_PROVIDER</code>{' '}
                  (tavily, brave, or serper) and{' '}
                  <code className="font-mono text-[#F4F4F5]">SEARCH_PROVIDER_API_KEY</code> in your
                  environment variables to enable live web search.
                </p>
              )}
            </div>
          )}

          {!searching && !searchError && hasSearched && searchResults.length === 0 && (
            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 text-center text-xs text-[#9CA3AF]">
              No search results returned for &ldquo;{activeQuery}&rdquo;.
            </div>
          )}

          {!searching && searchResults.length > 0 && (
            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
              {searchResults.map((result, idx) => (
                <article key={`${result.url}-${idx}`} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setViewerSite({
                          title: result.title,
                          url: result.url,
                          faviconUrl: result.faviconUrl,
                        })
                      }
                      className="text-left min-w-0 flex-1 group space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
                    >
                      <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                        <SiteFavicon
                          src={result.faviconUrl}
                          title={result.domain || result.title}
                          sizeClass="w-5 h-5"
                        />
                        <span className="truncate">{result.domain}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-[#F4F4F5] group-hover:text-blue-400 transition-colors leading-snug">
                        {result.title}
                      </h4>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openAssistantForPage(result.url, result.title)}
                        aria-label={`Ask AI about ${result.title}`}
                        title="Ask AI about this page"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-blue-400 hover:bg-white/[0.05] transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/chat?url=${encodeURIComponent(result.url)}`}
                        aria-label={`Open ${result.title} in Chat`}
                        title="Automate in Chat"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
                      >
                        <Bot className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                  {result.snippet && (
                    <p className="text-xs text-[#9CA3AF] leading-relaxed line-clamp-3">
                      {result.snippet}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Website Widgets Dashboard */}
      <section aria-label="Saved websites" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-medium text-[#D1D5DB]">Saved Websites</h3>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                setWidgetsError('Sign in first to save websites to your personal dashboard.');
                return;
              }
              setEditingWidget(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-blue-400" />
            <span>Add Website</span>
          </button>
        </div>

        {widgetsError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl bg-[#111318] border border-amber-500/30 px-4 py-3 text-xs text-amber-200"
          >
            <span>{widgetsError}</span>
            {!user && (
              <Link
                href="/auth"
                className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap shrink-0"
              >
                Sign in
              </Link>
            )}
          </div>
        )}

        {widgetsLoading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-[#111318] border border-white/[0.08] p-4 animate-pulse space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.06]" />
                <div className="h-3.5 w-24 rounded bg-white/[0.08]" />
                <div className="h-3 w-16 rounded bg-white/[0.05]" />
              </div>
            ))}
          </div>
        )}

        {!widgetsLoading && widgets.length === 0 && (
          <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-8 md:p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center mx-auto text-[#9CA3AF]">
              <Globe className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-medium text-[#F4F4F5]">No saved websites yet</p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                {user
                  ? 'Add any website URL to create a quick-launch widget on your dashboard.'
                  : 'Sign in to add custom website widgets that stay synced across sessions.'}
              </p>
            </div>
          </div>
        )}

        {!widgetsLoading && widgets.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {widgets.map((widget) => {
              const host = getDisplayHost(widget.url);
              const isDeleting = deletingId === widget.id;

              return (
                <div
                  key={widget.id}
                  className="group rounded-2xl bg-[#111318] hover:bg-[#151820] border border-white/[0.08] transition-colors flex flex-col justify-between overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setViewerSite({
                        title: widget.title,
                        url: widget.url,
                        faviconUrl: widget.favicon_url,
                      })
                    }
                    className="p-4 text-left space-y-3 flex-1 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                  >
                    <SiteFavicon
                      src={widget.favicon_url}
                      title={widget.title}
                      sizeClass="w-10 h-10"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {widget.title}
                      </p>
                      <p className="text-xs text-[#9CA3AF] truncate">{host}</p>
                    </div>
                  </button>

                  <div className="px-2 pb-2 flex items-center justify-end gap-1 border-t border-white/[0.04] pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWidget(widget);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${widget.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDeleteWidget(widget.id)}
                      aria-label={`Remove ${widget.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-red-400 hover:bg-white/[0.05] transition-colors disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <WidgetModal
        open={modalOpen}
        accessToken={accessToken}
        editingWidget={editingWidget}
        onClose={() => setModalOpen(false)}
        onSaved={handleSavedWidget}
      />

      <BrowserViewerSheet
        site={viewerSite}
        onClose={() => setViewerSite(null)}
        onAskAssistant={openAssistantForPage}
      />

      <SearchAssistantSheet
        open={assistantOpen}
        accessToken={accessToken}
        searchQuery={activeQuery}
        results={searchResults}
        activeUrl={assistantTargetUrl}
        activeTitle={assistantTargetTitle}
        onClose={() => setAssistantOpen(false)}
      />
    </div>
  );
}
