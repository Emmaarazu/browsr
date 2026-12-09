'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Globe, Plus, Search, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type {
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
  SearchHistoryEntry,
  SearchResultItem,
  WebsiteWidget,
} from '@/types/browsr';
import { SiteFavicon } from '@/components/tabs/SiteFavicon';
import { WidgetModal } from '@/components/tabs/WidgetModal';
import { SearchAssistantSheet } from '@/components/tabs/SearchAssistantSheet';
import { SearchOverlay } from '@/components/tabs/SearchOverlay';
import { TabOptionsSheet } from '@/components/tabs/TabOptionsSheet';
import { InAppBrowserView } from '@/components/tabs/InAppBrowserView';
import { InAppAiDrawer } from '@/components/tabs/InAppAiDrawer';
import { ScreenshotLightbox } from '@/components/chat/ScreenshotLightbox';

async function parseJsonSafe(res: Response): Promise<{ ok: boolean; data: Record<string, unknown>; errorText: string | null }> {
  const rawText = await res.text();
  try {
    const parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    if (!res.ok) {
      const msg =
        typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error
          : `Request failed (HTTP ${res.status})`;
      return { ok: false, data: parsed, errorText: msg };
    }
    return { ok: true, data: parsed, errorText: null };
  } catch {
    return {
      ok: false,
      data: {},
      errorText: `Server error (HTTP ${res.status})`,
    };
  }
}

export default function TabsPage() {
  const { user, accessToken, loading: authLoading, providers } = useAuth();

  // Collapsible Top Nav State
  const [topNavCollapsed, setTopNavCollapsed] = useState(false);

  // Saved Tab Widgets State
  const [widgets, setWidgets] = useState<WebsiteWidget[]>([]);
  const [widgetsLoading, setWidgetsLoading] = useState(false);
  const [widgetsError, setWidgetsError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<WebsiteWidget | null>(null);
  const [optionsWidget, setOptionsWidget] = useState<WebsiteWidget | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Long-press handling for Tab App Covers
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  // Dedicated Chrome-style Search Overlay State
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [assistantOpen, setAssistantOpen] = useState(false);

  // In-App Remote Browser State
  const [activeSiteTarget, setActiveSiteTarget] = useState<{ title: string; url: string } | null>(
    null,
  );
  const [session, setSession] = useState<BrowserSessionRecord | null>(null);
  const [liveViewUrl, setLiveViewUrl] = useState<string | null>(null);
  const [tabs, setTabs] = useState<BrowserTabRecord[]>([]);
  const [screenshots, setScreenshots] = useState<BrowserScreenshotRecord[]>([]);
  const [browserBusy, setBrowserBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [enlargedShot, setEnlargedShot] = useState<BrowserScreenshotRecord | null>(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);

  const userInitial = user?.email ? user.email.charAt(0).toUpperCase() : null;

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
        setWidgetsError(wErr.error || 'Unable to load tabs.');
      }

      if (historyRes.ok) {
        const hJson = await historyRes.json();
        setHistory(hJson.history ?? []);
      }
    } catch {
      setWidgetsError('Network error loading tabs.');
    } finally {
      setWidgetsLoading(false);
    }
  }, [accessToken]);

  const hydrateBrowserSession = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/browser/session/status', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const parsed = await parseJsonSafe(res);
      if (!parsed.ok) return;
      if (parsed.data.session) setSession(parsed.data.session as BrowserSessionRecord);
      if ('liveViewUrl' in parsed.data) {
        setLiveViewUrl((parsed.data.liveViewUrl as string | null) ?? null);
      }
      if (Array.isArray(parsed.data.tabs)) setTabs(parsed.data.tabs as BrowserTabRecord[]);
      if (Array.isArray(parsed.data.screenshots)) {
        setScreenshots(parsed.data.screenshots as BrowserScreenshotRecord[]);
      }
    } catch {
      // Non-fatal hydration miss
    }
  }, [accessToken]);

  useEffect(() => {
    if (!authLoading) {
      void loadWidgetsAndHistory();
      if (accessToken) {
        void hydrateBrowserSession();
      }
    }
  }, [authLoading, accessToken, loadWidgetsAndHistory, hydrateBrowserSession]);

  const applyBrowserPayload = (data: Record<string, unknown>) => {
    if ('session' in data) setSession((data.session as BrowserSessionRecord | null) ?? null);
    if ('liveViewUrl' in data) setLiveViewUrl((data.liveViewUrl as string | null) ?? null);
    if (Array.isArray(data.tabs)) setTabs(data.tabs as BrowserTabRecord[]);
    if (Array.isArray(data.screenshots)) {
      setScreenshots(data.screenshots as BrowserScreenshotRecord[]);
    } else if (data.screenshot) {
      const shot = data.screenshot as BrowserScreenshotRecord;
      setScreenshots((prev) => [shot, ...prev].slice(0, 12));
    }
  };

  const openUrlInBrowsrBrowser = async (url: string, title?: string) => {
    setSearchOverlayOpen(false);
    setActiveSiteTarget({ url, title: title || url });
    setBrowserError(null);

    if (!accessToken) {
      setBrowserError('Please sign in first to open websites in Browsr.');
      return;
    }

    setBrowserBusy(true);
    setBusyLabel(`Opening ${title || url} in Browsr...`);

    const getDesiredViewport = () => {
      if (typeof window === 'undefined') return { width: 390, height: 700 };
      if (window.innerWidth < 768) {
        return {
          width: Math.max(360, Math.min(430, Math.round(window.innerWidth))),
          height: Math.max(560, Math.min(860, Math.round(window.innerHeight - 170))),
        };
      }
      return {
        width: Math.max(800, Math.min(1440, Math.round(window.innerWidth - 260))),
        height: Math.max(600, Math.min(960, Math.round(window.innerHeight - 140))),
      };
    };

    const createFreshSession = async (): Promise<BrowserSessionRecord | null> => {
      setBusyLabel('Starting Browsr remote Chromium...');
      const createRes = await fetch('/api/browser/session/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ viewport: getDesiredViewport() }),
      });
      const created = await parseJsonSafe(createRes);
      if (!created.ok) {
        setBrowserError(created.errorText || 'Failed to start remote browser.');
        return null;
      }
      applyBrowserPayload(created.data);
      return (created.data.session as BrowserSessionRecord) ?? null;
    };

    try {
      let targetSession: BrowserSessionRecord | null =
        session && session.status === 'active' ? session : null;

      if (!targetSession) {
        targetSession = await createFreshSession();
        if (!targetSession) return;
      }

      setBusyLabel(`Loading ${url}...`);
      const activeTab = tabs.find((t) => t.is_active);
      let navRes = await fetch('/api/browser/navigate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          sessionId: targetSession.id,
          url,
          tabReference: activeTab?.tab_reference,
        }),
      });
      let navParsed = await parseJsonSafe(navRes);

      if (
        !navParsed.ok &&
        (navParsed.data.code === 'SESSION_EXPIRED' ||
          navParsed.data.code === 'SESSION_DISCONNECTED' ||
          navParsed.data.code === 'SESSION_NOT_FOUND')
      ) {
        targetSession = await createFreshSession();
        if (!targetSession) return;

        setBusyLabel(`Loading ${url}...`);
        navRes = await fetch('/api/browser/navigate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            sessionId: targetSession.id,
            url,
          }),
        });
        navParsed = await parseJsonSafe(navRes);
      }

      if (!navParsed.ok) {
        setBrowserError(navParsed.errorText || 'Failed to load website.');
        return;
      }

      applyBrowserPayload(navParsed.data);
    } catch (err) {
      setBrowserError(err instanceof Error ? err.message : 'Network error opening website.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleInAppAction = async (
    action: 'back' | 'forward' | 'refresh' | 'new_tab' | 'switch_tab' | 'close_tab' | 'scroll',
    opts?: { tabReference?: string; direction?: 'up' | 'down' },
  ) => {
    if (!accessToken || !session) return;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel(`Running ${action.replace('_', ' ')}...`);

    try {
      const activeTab = tabs.find((t) => t.is_active);
      const res = await fetch('/api/browser/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          sessionId: session.id,
          action,
          tabReference: opts?.tabReference ?? activeTab?.tab_reference,
          direction: opts?.direction,
        }),
      });
      const parsed = await parseJsonSafe(res);
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Browser action failed.');
        if (
          parsed.data.code === 'SESSION_EXPIRED' ||
          parsed.data.code === 'SESSION_DISCONNECTED'
        ) {
          void hydrateBrowserSession();
        }
        return;
      }
      applyBrowserPayload(parsed.data);
    } catch (err) {
      setBrowserError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleTapCoordinates = async (xRatio: number, yRatio: number) => {
    if (!accessToken || !session) return;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel('Clicking page element...');

    try {
      const activeTab = tabs.find((t) => t.is_active);
      const res = await fetch('/api/browser/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          sessionId: session.id,
          action: 'click_at',
          xRatio,
          yRatio,
          tabReference: activeTab?.tab_reference,
        }),
      });
      const parsed = await parseJsonSafe(res);
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Click action failed.');
        return;
      }
      applyBrowserPayload(parsed.data);
    } catch (err) {
      setBrowserError(err instanceof Error ? err.message : 'Network error clicking element.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const executeSearch = async (rawQuery: string) => {
    const clean = rawQuery.trim();
    if (!clean) return;
    if (!accessToken) {
      setSearchError('Please sign in to search the web.');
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
      void loadWidgetsAndHistory();
    } catch {
      setSearchResults([]);
      setSearchError('Network error while searching.');
    } finally {
      setSearching(false);
    }
  };

  const handleDeleteWidget = async (widget: WebsiteWidget) => {
    if (!accessToken) return;
    setDeletingId(widget.id);
    try {
      const res = await fetch(`/api/widgets/${widget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setWidgets((prev) => prev.filter((w) => w.id !== widget.id));
        setOptionsWidget(null);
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

  // Long-press handlers for app-cover tabs
  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const startLongPress = (widget: WebsiteWidget, clientX: number, clientY: number) => {
    clearLongPress();
    longPressTriggeredRef.current = false;
    pointerStartRef.current = { x: clientX, y: clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      setOptionsWidget(widget);
    }, 450);
  };

  const moveLongPress = (clientX: number, clientY: number) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(clientX - pointerStartRef.current.x);
    const dy = Math.abs(clientY - pointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const activeSearchLabel = activeSiteTarget
    ? session?.current_url && session.current_url !== 'about:blank'
      ? session.current_url
      : activeSiteTarget.url
    : 'Search Browsr';

  return (
    <div
      className={
        activeSiteTarget
          ? 'h-[calc(100dvh-60px)] md:h-dvh flex flex-col overflow-hidden'
          : 'min-h-[calc(100dvh-60px)] md:min-h-dvh flex flex-col'
      }
    >
      {/* Custom Top Nav on Tabs: [Email Icon Card] [Search Browsr Card] [v] */}
      {!searchOverlayOpen && !topNavCollapsed && (
        <header className="sticky top-0 z-30 bg-[#090A0D]/95 backdrop-blur-md px-3 sm:px-5 py-2.5 flex items-center gap-2.5">
          {/* Top-Left Theme-Colored Circle Email Card -> opens Account & Settings */}
          <Link
            href={user ? '/settings' : '/auth'}
            aria-label={user ? `Account and settings (${user.email})` : 'Sign in and settings'}
            title={user ? `${user.email} · Account & Settings` : 'Sign in'}
            className="w-11 h-11 rounded-full bg-blue-400 hover:bg-blue-300 flex items-center justify-center text-sm font-bold text-[#090A0D] shrink-0 transition-colors shadow-sm"
          >
            {userInitial ?? <UserIcon className="w-4 h-4 text-[#090A0D]" />}
          </Link>

          {/* Search Browsr Card */}
          <button
            type="button"
            onClick={() => setSearchOverlayOpen(true)}
            aria-label="Search Browsr"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#111318] hover:bg-[#171A21] border border-white/[0.08] flex items-center gap-2.5 text-left transition-colors"
          >
            <Search className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
            <span
              className={`text-sm truncate ${
                activeSiteTarget ? 'font-mono text-xs text-[#E5E7EB]' : 'text-[#9CA3AF]'
              }`}
            >
              {activeSearchLabel}
            </span>
          </button>

          {/* 'v' Collapse Arrow */}
          <button
            type="button"
            onClick={() => setTopNavCollapsed(true)}
            aria-label="Hide top navigation"
            title="Hide top bar"
            className="h-11 w-11 rounded-xl bg-[#111318] hover:bg-[#171A21] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5] transition-colors shrink-0"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </header>
      )}

      {/* Reveal Icon when Top Nav is Hidden (still visible so user can reveal top nav back) */}
      {!searchOverlayOpen && topNavCollapsed && (
        <button
          type="button"
          onClick={() => setTopNavCollapsed(false)}
          aria-label="Show top navigation"
          title="Reveal top bar"
          className="fixed top-2 right-3 z-40 h-9 w-9 rounded-xl bg-[#111318]/90 backdrop-blur-md border border-white/[0.14] shadow-md flex items-center justify-center text-[#F4F4F5] hover:bg-[#1A1E28] transition-colors"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
      )}

      {/* Main Content: Either Opened Website in Browsr OR App-Cover Tab Grid */}
      {activeSiteTarget ? (
        <InAppBrowserView
          session={session}
          liveViewUrl={liveViewUrl}
          tabs={tabs}
          latestScreenshot={screenshots[0] ?? null}
          targetTitle={activeSiteTarget.title}
          targetUrl={activeSiteTarget.url}
          topNavCollapsed={topNavCollapsed}
          busy={browserBusy}
          busyLabel={busyLabel}
          error={browserError}
          onAction={(act, opts) => void handleInAppAction(act, opts)}
          onTapCoordinates={(xRatio, yRatio) => void handleTapCoordinates(xRatio, yRatio)}
          onEnlargeScreenshot={(shot) => setEnlargedShot(shot)}
          onBackToGrid={() => setActiveSiteTarget(null)}
          onOpenAiOverlay={() => setAiDrawerOpen(true)}
        />
      ) : (
        <div className="max-w-5xl w-full mx-auto px-4 md:px-8 py-5 space-y-5">
          {/* Action Row: Only Add Tab (removed "Saved Websites" heading) */}
          <div className="flex items-center justify-between gap-3">
            {!authLoading && !user ? (
              <Link
                href="/auth"
                className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
              >
                Sign in to sync tabs
              </Link>
            ) : (
              <span className="text-xs text-[#6B7280]">Long press a tab for options</span>
            )}

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  setWidgetsError('Sign in first to add tabs.');
                  return;
                }
                setEditingWidget(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#14171F] hover:bg-[#1B1F2A] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-blue-400" />
              <span>Add Tab</span>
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
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-x-3 gap-y-5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="flex flex-col items-center gap-2 animate-pulse">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#14171F] border border-white/[0.08]" />
                  <div className="h-3 w-12 rounded bg-white/[0.08]" />
                </div>
              ))}
            </div>
          )}

          {!widgetsLoading && widgets.length === 0 && (
            <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center mx-auto text-[#9CA3AF]">
                <Globe className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="text-sm font-medium text-[#F4F4F5]">No tabs added yet</p>
                <p className="text-xs leading-relaxed text-[#9CA3AF]">
                  Tap Add Tab to pin websites as app icons, or tap Search Browsr above to open any
                  site directly in Browsr.
                </p>
              </div>
            </div>
          )}

          {/* App-Cover Tab Grid */}
          {!widgetsLoading && widgets.length > 0 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-x-3 gap-y-5">
              {widgets.map((widget) => (
                <button
                  key={widget.id}
                  type="button"
                  onPointerDown={(e) => startLongPress(widget, e.clientX, e.clientY)}
                  onPointerMove={(e) => moveLongPress(e.clientX, e.clientY)}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    clearLongPress();
                    setOptionsWidget(widget);
                  }}
                  onClick={() => {
                    if (longPressTriggeredRef.current) {
                      longPressTriggeredRef.current = false;
                      return;
                    }
                    void openUrlInBrowsrBrowser(widget.url, widget.title);
                  }}
                  className="group flex flex-col items-center gap-2 text-center select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl p-1"
                >
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#14171F] group-hover:bg-[#1B202C] border border-white/[0.08] group-hover:border-white/[0.16] flex items-center justify-center transition-all group-active:scale-95 shadow-sm">
                    <SiteFavicon
                      src={widget.favicon_url}
                      title={widget.title}
                      sizeClass="w-9 h-9 sm:w-10 sm:h-10"
                    />
                  </div>
                  <span className="text-[11px] sm:text-xs font-medium text-[#E5E7EB] truncate w-full px-0.5 leading-tight">
                    {widget.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chrome-Style Dedicated Search Overlay */}
      <SearchOverlay
        open={searchOverlayOpen}
        query={query}
        activeQuery={activeQuery}
        results={searchResults}
        history={history}
        searching={searching}
        hasSearched={hasSearched}
        searchError={searchError}
        searchProviderConfigured={Boolean(providers?.search.configured)}
        onQueryChange={setQuery}
        onSubmitSearch={(q) => void executeSearch(q ?? query)}
        onOpenUrl={(url, title) => void openUrlInBrowsrBrowser(url, title)}
        onOpenAiAssistant={() => {
          setSearchOverlayOpen(false);
          setAssistantOpen(true);
        }}
        onClose={() => setSearchOverlayOpen(false)}
      />

      {/* Long-Press Tab Options Sheet */}
      <TabOptionsSheet
        widget={optionsWidget}
        deleting={Boolean(optionsWidget && deletingId === optionsWidget.id)}
        onClose={() => setOptionsWidget(null)}
        onOpen={(w) => {
          setOptionsWidget(null);
          void openUrlInBrowsrBrowser(w.url, w.title);
        }}
        onEdit={(w) => {
          setOptionsWidget(null);
          setEditingWidget(w);
          setModalOpen(true);
        }}
        onDelete={(w) => void handleDeleteWidget(w)}
      />

      {/* Add / Edit Tab Modal */}
      <WidgetModal
        open={modalOpen}
        accessToken={accessToken}
        editingWidget={editingWidget}
        onClose={() => setModalOpen(false)}
        onSaved={handleSavedWidget}
      />

      {/* Search AI Companion Sheet */}
      <SearchAssistantSheet
        open={assistantOpen}
        accessToken={accessToken}
        searchQuery={activeQuery}
        results={searchResults}
        activeUrl={null}
        activeTitle={null}
        onClose={() => setAssistantOpen(false)}
      />

      {/* Floating Bottom-Right AI Chat Drawer over Opened Website */}
      <InAppAiDrawer
        open={aiDrawerOpen}
        accessToken={accessToken}
        session={session}
        aiConfigured={Boolean(providers?.ai.configured)}
        browserConfigured={Boolean(providers?.browser.configured)}
        onClose={() => setAiDrawerOpen(false)}
        onBrowserStateUpdated={(payload) => {
          if ('session' in payload && payload.session !== undefined) setSession(payload.session);
          if ('liveViewUrl' in payload && payload.liveViewUrl !== undefined) {
            setLiveViewUrl(payload.liveViewUrl);
          }
          if (Array.isArray(payload.tabs)) setTabs(payload.tabs);
          if (Array.isArray(payload.screenshots)) setScreenshots(payload.screenshots);
          else if (payload.screenshot) {
            const shot = payload.screenshot;
            setScreenshots((prev) => [shot, ...prev].slice(0, 12));
          }
        }}
      />

      <ScreenshotLightbox screenshot={enlargedShot} onClose={() => setEnlargedShot(null)} />
    </div>
  );
}
