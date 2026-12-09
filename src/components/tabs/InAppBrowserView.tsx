'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Loader2,
  Maximize2,
  MessageCircle,
  MonitorPlay,
  Camera,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import type {
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
} from '@/types/browsr';

interface InAppBrowserViewProps {
  session: BrowserSessionRecord | null;
  liveViewUrl: string | null;
  tabs: BrowserTabRecord[];
  latestScreenshot: BrowserScreenshotRecord | null;
  targetTitle: string;
  targetUrl: string;
  topNavCollapsed: boolean;
  busy: boolean;
  busyLabel: string | null;
  error: string | null;
  onAction: (
    action: 'back' | 'forward' | 'refresh' | 'new_tab' | 'switch_tab' | 'close_tab' | 'scroll',
    opts?: { tabReference?: string; direction?: 'up' | 'down' },
  ) => void;
  onTapCoordinates: (xRatio: number, yRatio: number) => void;
  onEnlargeScreenshot: (shot: BrowserScreenshotRecord) => void;
  onBackToGrid: () => void;
  onOpenAiOverlay: () => void;
}

export function InAppBrowserView({
  session,
  liveViewUrl,
  tabs,
  latestScreenshot,
  targetTitle,
  targetUrl,
  topNavCollapsed,
  busy,
  busyLabel,
  error,
  onAction,
  onTapCoordinates,
  onEnlargeScreenshot,
  onBackToGrid,
  onOpenAiOverlay,
}: InAppBrowserViewProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [viewMode, setViewMode] = useState<'live' | 'snapshot'>('live');
  const isActive = session?.status === 'active';
  const displayUrl = session?.current_url && session.current_url !== 'about:blank'
    ? session.current_url
    : latestScreenshot?.page_url || targetUrl;

  const canShowLiveIframe = Boolean(liveViewUrl && isActive);
  const showingLiveIframe = canShowLiveIframe && viewMode === 'live';

  useEffect(() => {
    if (liveViewUrl && isActive) {
      setViewMode('live');
    }
  }, [liveViewUrl, isActive]);

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (busy || !isActive || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    onTapCoordinates(xRatio, yRatio);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#090A0D]">
      {/* Compact Browser Controls Bar */}
      <div
        className={`px-2.5 sm:px-4 py-1.5 border-b border-white/[0.08] bg-[#0D0F14] flex items-center justify-between gap-1.5 shrink-0 ${
          topNavCollapsed ? 'pr-14' : ''
        }`}
      >
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!isActive || busy}
            onClick={() => onAction('back')}
            aria-label="Back"
            className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!isActive || busy}
            onClick={() => onAction('forward')}
            aria-label="Forward"
            className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!isActive || busy}
            onClick={() => onAction('refresh')}
            aria-label="Reload page"
            className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-w-0 px-1.5">
          <p className="text-xs font-medium text-[#F4F4F5] truncate">{targetTitle || displayUrl}</p>
          <p className="text-[11px] font-mono text-[#9CA3AF] truncate">{displayUrl}</p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!showingLiveIframe && (
            <>
              <button
                type="button"
                disabled={!isActive || busy}
                onClick={() => onAction('scroll', { direction: 'up' })}
                aria-label="Scroll page up"
                title="Scroll up"
                className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!isActive || busy}
                onClick={() => onAction('scroll', { direction: 'down' })}
                aria-label="Scroll page down"
                title="Scroll down"
                className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </>
          )}

          {canShowLiveIframe && latestScreenshot?.signed_url && (
            <button
              type="button"
              onClick={() => setViewMode((prev) => (prev === 'live' ? 'snapshot' : 'live'))}
              aria-label={showingLiveIframe ? 'Switch to snapshot view' : 'Switch to live interactive view'}
              title={showingLiveIframe ? 'Snapshot fallback' : 'Live interactive browser'}
              className="h-9 px-2.5 rounded-lg bg-[#14171F] border border-white/[0.08] text-[11px] font-medium text-[#D1D5DB] hover:text-[#F4F4F5] inline-flex items-center gap-1 transition-colors"
            >
              {showingLiveIframe ? (
                <>
                  <Camera className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span className="hidden sm:inline">Shot</span>
                </>
              ) : (
                <>
                  <MonitorPlay className="w-3.5 h-3.5 text-blue-400" />
                  <span className="hidden sm:inline">Live</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={!isActive || busy}
            onClick={() => onAction('new_tab')}
            aria-label="Open new browser tab"
            title="New browser tab"
            className="h-9 w-9 rounded-lg bg-[#14171F] border border-white/[0.08] text-[#9CA3AF] hover:text-[#F4F4F5] disabled:opacity-40 flex items-center justify-center transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBackToGrid}
            aria-label="Show tabs grid"
            title="Show tabs"
            className="h-9 px-2.5 rounded-lg bg-[#14171F] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] hover:bg-[#1B1F2A] inline-flex items-center gap-1.5 transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tabs</span>
          </button>
        </div>
      </div>

      {/* Multi-tab strip when more than one browser tab is open */}
      {tabs.length > 1 && (
        <div className="px-2.5 sm:px-4 py-1.5 border-b border-white/[0.06] bg-[#0B0C10] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((tab, idx) => (
            <div
              key={tab.id || tab.tab_reference}
              className={`inline-flex items-center rounded-lg border text-xs max-w-[160px] shrink-0 ${
                tab.is_active
                  ? 'bg-[#181C24] border-white/[0.14] text-[#F4F4F5]'
                  : 'bg-[#090A0D] border-white/[0.06] text-[#9CA3AF]'
              }`}
            >
              <button
                type="button"
                disabled={!isActive || busy}
                onClick={() => onAction('switch_tab', { tabReference: tab.tab_reference })}
                className="px-2.5 h-8 truncate text-left disabled:opacity-50"
                title={tab.url}
              >
                {tab.title || `Tab ${idx + 1}`}
              </button>
              <button
                type="button"
                disabled={!isActive || busy}
                onClick={() => onAction('close_tab', { tabReference: tab.tab_reference })}
                aria-label={`Close ${tab.title}`}
                className="pr-2 h-8 text-[#6B7280] hover:text-[#F4F4F5]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="px-4 py-2 bg-red-950/40 border-b border-red-500/30 text-xs text-red-200 shrink-0"
        >
          {error}
        </div>
      )}

      {/* Fullscreen Interactive Browser Viewport */}
      <div className="relative flex-1 min-h-0 w-full bg-[#090A0D] overflow-hidden flex items-center justify-center">
        {showingLiveIframe && liveViewUrl ? (
          <iframe
            key={liveViewUrl}
            src={liveViewUrl}
            title={`Interactive Chromium view of ${displayUrl}`}
            allow="clipboard-read; clipboard-write; autoplay; fullscreen"
            className="w-full h-full border-0 bg-white block"
          />
        ) : latestScreenshot?.signed_url ? (
          <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
            <img
              ref={imgRef}
              src={latestScreenshot.signed_url}
              alt={`Browser view of ${displayUrl}`}
              referrerPolicy="no-referrer"
              onClick={handleImageClick}
              className="w-full h-full object-contain cursor-pointer select-none"
            />
            <button
              type="button"
              onClick={() => onEnlargeScreenshot(latestScreenshot)}
              aria-label="Fullscreen snapshot"
              className="absolute top-2.5 right-2.5 h-9 px-2.5 rounded-lg bg-black/75 border border-white/[0.14] text-xs text-[#F4F4F5] inline-flex items-center gap-1 hover:bg-black/90 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="text-center space-y-2 max-w-xs p-6">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400 mx-auto" />
            <p className="text-xs text-[#9CA3AF]">
              {busyLabel || 'Loading website in Browsr remote Chromium...'}
            </p>
          </div>
        )}

        {busy && (showingLiveIframe || latestScreenshot?.signed_url) && (
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] flex items-center justify-center pointer-events-auto z-20">
            <div className="px-4 py-2.5 rounded-xl bg-[#111318] border border-white/[0.12] flex items-center gap-2 text-xs text-[#F4F4F5]">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span>{busyLabel || 'Updating browser...'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Floating AI Chat Overlay Icon — bottom right just above mobile bottom nav */}
      <button
        type="button"
        onClick={onOpenAiOverlay}
        aria-label="Open AI chat on this page"
        title="AI Chat"
        className="fixed bottom-[76px] right-4 md:bottom-6 md:right-6 z-40 h-13 w-13 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-950/50 border border-blue-400/30 flex items-center justify-center transition-transform active:scale-95"
      >
        <MessageCircle className="w-6 h-6" />
      </button>
    </div>
  );
}
