'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Loader2,
  Maximize2,
  Monitor,
  Play,
  Plus,
  Power,
  RotateCw,
  X,
} from 'lucide-react';
import type {
  BrowserActionRecord,
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
} from '@/types/browsr';

interface BrowserPreviewPanelProps {
  session: BrowserSessionRecord | null;
  liveViewUrl?: string | null;
  tabs: BrowserTabRecord[];
  screenshots: BrowserScreenshotRecord[];
  actions: BrowserActionRecord[];
  providerConfigured: boolean;
  providerName: string;
  busy: boolean;
  busyLabel: string | null;
  error: string | null;
  initialUrlInput: string;
  onStartSession: (initialUrl?: string) => void;
  onCloseSession: () => void;
  onNavigate: (url: string) => void;
  onManualAction: (
    action: 'back' | 'forward' | 'refresh' | 'new_tab' | 'switch_tab' | 'close_tab',
    tabReference?: string,
  ) => void;
  onRefreshScreenshot: () => void;
  onEnlargeScreenshot: (shot: BrowserScreenshotRecord) => void;
}

export function BrowserPreviewPanel({
  session,
  liveViewUrl = null,
  tabs,
  screenshots,
  actions,
  providerConfigured,
  providerName,
  busy,
  busyLabel,
  error,
  initialUrlInput,
  onStartSession,
  onCloseSession,
  onNavigate,
  onManualAction,
  onRefreshScreenshot,
  onEnlargeScreenshot,
}: BrowserPreviewPanelProps) {
  const [urlInput, setUrlInput] = useState(initialUrlInput || '');
  const [selectedShotId, setSelectedShotId] = useState<string | null>(null);
  const [showActionHistory, setShowActionHistory] = useState(false);
  const [viewMode, setViewMode] = useState<'live' | 'snapshot'>('live');

  const isSessionActive = session?.status === 'active';
  const latestShot = screenshots[0] ?? null;
  const displayedShot =
    screenshots.find((s) => s.id === selectedShotId) ?? latestShot;
  const isViewingLatest = Boolean(displayedShot && latestShot && displayedShot.id === latestShot.id);
  const canShowLiveIframe = Boolean(liveViewUrl && isSessionActive);
  const showingLiveIframe = canShowLiveIframe && viewMode === 'live';

  useEffect(() => {
    if (liveViewUrl && isSessionActive) {
      setViewMode('live');
    }
  }, [liveViewUrl, isSessionActive]);

  useEffect(() => {
    if (session?.current_url && session.current_url !== 'about:blank') {
      setUrlInput(session.current_url);
    } else if (initialUrlInput) {
      setUrlInput(initialUrlInput);
    }
  }, [session?.current_url, initialUrlInput]);

  useEffect(() => {
    if (latestShot) {
      setSelectedShotId(latestShot.id);
    }
  }, [latestShot?.id]);

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = urlInput.trim();
    if (!target || busy) return;
    if (!isSessionActive) {
      onStartSession(target);
      return;
    }
    onNavigate(target);
  };

  return (
    <section
      aria-label="Browser preview"
      className="rounded-2xl bg-[#111318] border border-white/[0.08] flex flex-col overflow-hidden"
    >
      {/* Top Session & Controls Bar */}
      <div className="p-3 border-b border-white/[0.08] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF] min-w-0">
            <span className="font-medium text-[#F4F4F5]">
              {session ? `Session: ${session.status}` : 'No active session'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">
              {providerConfigured ? providerName : 'Provider unconfigured'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canShowLiveIframe && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#090A0D] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setViewMode('live')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    viewMode === 'live' ? 'bg-[#1D222C] text-blue-400' : 'text-[#9CA3AF]'
                  }`}
                >
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('snapshot')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    viewMode === 'snapshot' ? 'bg-[#1D222C] text-[#F4F4F5]' : 'text-[#9CA3AF]'
                  }`}
                >
                  Snapshots
                </button>
              </div>
            )}

            {!isSessionActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onStartSession(urlInput.trim() || undefined)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>Start browser</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={onCloseSession}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#171A21] hover:bg-red-950/60 border border-white/[0.08] hover:border-red-500/40 text-xs font-medium text-[#D1D5DB] hover:text-red-200 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Close session</span>
              </button>
            )}
          </div>
        </div>

        {/* Address Bar & Navigation Controls */}
        <form onSubmit={handleAddressSubmit} className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={!isSessionActive || busy}
              onClick={() => onManualAction('back')}
              aria-label="Go back"
              title="Back"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#090A0D] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!isSessionActive || busy}
              onClick={() => onManualAction('forward')}
              aria-label="Go forward"
              title="Forward"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#090A0D] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!isSessionActive || busy}
              onClick={() => onManualAction('refresh')}
              aria-label="Refresh page"
              title="Refresh"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#090A0D] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            inputMode="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com"
            aria-label="Browser address bar"
            className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#090A0D] border border-white/[0.08] text-xs font-mono text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
          />

          <button
            type="submit"
            disabled={busy || !urlInput.trim()}
            className="h-10 px-3.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            Go
          </button>

          <button
            type="button"
            disabled={!isSessionActive || busy}
            onClick={onRefreshScreenshot}
            aria-label="Capture screenshot"
            title="Capture screenshot"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-[#D1D5DB] hover:text-blue-400 disabled:opacity-40 transition-colors shrink-0"
          >
            <Camera className="w-4 h-4" />
          </button>
        </form>

        {/* Browser Tabs Strip */}
        {tabs.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map((tab, idx) => (
              <div
                key={tab.id || tab.tab_reference}
                className={`inline-flex items-center rounded-lg border text-xs max-w-[180px] shrink-0 ${
                  tab.is_active
                    ? 'bg-[#181C24] border-white/[0.14] text-[#F4F4F5]'
                    : 'bg-[#090A0D] border-white/[0.06] text-[#9CA3AF]'
                }`}
              >
                <button
                  type="button"
                  disabled={!isSessionActive || busy}
                  onClick={() => onManualAction('switch_tab', tab.tab_reference)}
                  className="px-2.5 h-8 truncate text-left disabled:opacity-50"
                  title={tab.url}
                >
                  {tab.title || `Tab ${idx + 1}`}
                </button>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    disabled={!isSessionActive || busy}
                    onClick={() => onManualAction('close_tab', tab.tab_reference)}
                    aria-label={`Close ${tab.title}`}
                    className="pr-2 h-8 text-[#6B7280] hover:text-[#F4F4F5]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              disabled={!isSessionActive || busy}
              onClick={() => onManualAction('new_tab')}
              aria-label="Open new tab"
              title="New tab"
              className="h-8 w-8 rounded-lg bg-[#090A0D] border border-white/[0.06] text-[#9CA3AF] hover:text-[#F4F4F5] flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="px-4 py-2.5 bg-red-950/40 border-b border-red-500/30 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Main Interactive Live View or Snapshot */}
      <div className="relative aspect-[16/10] bg-[#0B0C10] flex items-center justify-center overflow-hidden">
        {showingLiveIframe && liveViewUrl ? (
          <iframe
            key={liveViewUrl}
            src={liveViewUrl}
            title={`Interactive remote browser (${session?.current_url || 'live'})`}
            allow="clipboard-read; clipboard-write; autoplay; fullscreen"
            className="w-full h-full border-0 bg-white block"
          />
        ) : displayedShot?.signed_url ? (
          <>
            <img
              src={displayedShot.signed_url}
              alt={`Remote Chromium screenshot of ${displayedShot.page_url}`}
              referrerPolicy="no-referrer"
              onClick={() => onEnlargeScreenshot(displayedShot)}
              className="w-full h-full object-contain cursor-zoom-in"
            />
            <button
              type="button"
              onClick={() => onEnlargeScreenshot(displayedShot)}
              aria-label="Enlarge screenshot"
              className="absolute bottom-3 right-3 h-9 px-3 rounded-lg bg-black/75 border border-white/[0.15] text-xs text-[#F4F4F5] flex items-center gap-1.5 hover:bg-black/90 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Expand</span>
            </button>
          </>
        ) : (
          <div className="p-6 text-center space-y-3 max-w-sm">
            <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center mx-auto text-[#9CA3AF]">
              <Monitor className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F4F4F5]">
                {session
                  ? `Session is ${session.status}`
                  : 'Remote Chromium ready'}
              </p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                {providerConfigured
                  ? 'Tap Start browser or enter a URL above to launch a real remote Chromium session and capture live screenshots.'
                  : 'Configure BROWSER_PROVIDER and credentials in your environment secrets to launch real remote Chromium sessions.'}
              </p>
            </div>
          </div>
        )}

        {busy && (
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex items-center justify-center">
            <div className="px-4 py-2.5 rounded-xl bg-[#111318] border border-white/[0.12] flex items-center gap-2 text-xs text-[#F4F4F5]">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span>{busyLabel || 'Executing browser operation...'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Screenshot Metadata & History Strip */}
      {screenshots.length > 0 && displayedShot && (
        <div className="p-3 border-t border-white/[0.08] space-y-2.5 bg-[#0D0F14]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
            <span className="truncate font-mono max-w-[260px] sm:max-w-md">
              {displayedShot.page_url}
            </span>
            <div className="flex items-center gap-2 tabular-nums shrink-0">
              <span className={isViewingLatest ? 'text-blue-400 font-medium' : 'text-[#9CA3AF]'}>
                {isViewingLatest ? 'Latest state' : 'Historical snapshot'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{new Date(displayedShot.created_at).toLocaleTimeString()}</span>
            </div>
          </div>

          {screenshots.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {screenshots.map((shot, idx) => {
                const selected = shot.id === displayedShot.id;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    onClick={() => {
                      setSelectedShotId(shot.id);
                      setViewMode('snapshot');
                    }}
                    title={`${shot.page_url} (${new Date(shot.created_at).toLocaleTimeString()})`}
                    className={`relative w-20 h-12 rounded-lg overflow-hidden border shrink-0 transition-colors ${
                      selected
                        ? 'border-blue-500'
                        : 'border-white/[0.08] opacity-70 hover:opacity-100'
                    }`}
                  >
                    {shot.signed_url && (
                      <img
                        src={shot.signed_url}
                        alt={`Snapshot ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Browser Action History */}
      {actions.length > 0 && (
        <div className="border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => setShowActionHistory((prev) => !prev)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-[#9CA3AF] hover:text-[#F4F4F5] transition-colors"
          >
            <span>Browser action history ({actions.length})</span>
            <span>{showActionHistory ? 'Hide' : 'Show'}</span>
          </button>

          {showActionHistory && (
            <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.05] border-t border-white/[0.06] bg-[#0B0C10]">
              {actions.map((act) => (
                <div key={act.id} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-[#F4F4F5]">
                      {act.action_name}{' '}
                      <span
                        className={
                          act.execution_status === 'succeeded' ? 'text-emerald-400' : 'text-red-400'
                        }
                      >
                        ({act.execution_status})
                      </span>
                    </p>
                    <p className="text-[#9CA3AF] truncate">
                      {act.error_message || act.result_summary || 'Completed'}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#6B7280] tabular-nums shrink-0">
                    {new Date(act.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
