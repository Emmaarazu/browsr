'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Send, ShieldCheck } from 'lucide-react';
import type {
  BrowserActionRecord,
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
  ExecutionMode,
} from '@/types/browsr';
import { useAuth } from '@/context/AuthContext';
import { BrowserPreviewPanel } from '@/components/chat/BrowserPreviewPanel';
import { ScreenshotLightbox } from '@/components/chat/ScreenshotLightbox';

const EXECUTION_MODES: { id: ExecutionMode; label: string }[] = [
  { id: 'assisted', label: 'Assisted' },
  { id: 'task', label: 'Task' },
  { id: 'autonomous', label: 'Autonomous' },
];

function ChatWorkspaceContent() {
  const { user, accessToken, loading: authLoading, providers } = useAuth();
  const searchParams = useSearchParams();
  const handoffUrl = searchParams?.get('url') ?? null;
  const handoffQuery = searchParams?.get('q') ?? null;

  const [mode, setMode] = useState<ExecutionMode>('assisted');
  const [instruction, setInstruction] = useState('');
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  // Stage 3 Browser Session State
  const [session, setSession] = useState<BrowserSessionRecord | null>(null);
  const [tabs, setTabs] = useState<BrowserTabRecord[]>([]);
  const [screenshots, setScreenshots] = useState<BrowserScreenshotRecord[]>([]);
  const [actions, setActions] = useState<BrowserActionRecord[]>([]);
  const [browserBusy, setBrowserBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [enlargedShot, setEnlargedShot] = useState<BrowserScreenshotRecord | null>(null);

  useEffect(() => {
    if (handoffUrl && !instruction) {
      setInstruction(`Open ${handoffUrl}`);
    } else if (handoffQuery && !instruction) {
      setInstruction(`Research "${handoffQuery}" in the browser`);
    }
  }, [handoffUrl, handoffQuery, instruction]);

  const hydrateSession = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/browser/session/status', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setSession(data.session ?? null);
      setTabs(data.tabs ?? []);
      setScreenshots(data.screenshots ?? []);
      setActions(data.actions ?? []);
    } catch {
      // Non-fatal hydration miss
    }
  }, [accessToken]);

  useEffect(() => {
    if (!authLoading && accessToken) {
      void hydrateSession();
    }
  }, [authLoading, accessToken, hydrateSession]);

  const applyOperationPayload = (data: {
    session?: BrowserSessionRecord;
    tabs?: BrowserTabRecord[];
    screenshot?: BrowserScreenshotRecord;
    screenshots?: BrowserScreenshotRecord[];
    action?: BrowserActionRecord | null;
  }) => {
    if (data.session) setSession(data.session);
    if (data.tabs) setTabs(data.tabs);
    if (data.screenshots) {
      setScreenshots(data.screenshots);
    } else if (data.screenshot) {
      setScreenshots((prev) => [data.screenshot!, ...prev].slice(0, 12));
    }
    if (data.action) {
      setActions((prev) => [data.action!, ...prev].slice(0, 20));
    }
  };

  const handleStartSession = async (initialUrl?: string) => {
    if (!accessToken) {
      setBrowserError('Please sign in first to start a remote browser session.');
      return;
    }

    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel(initialUrl ? `Launching Chromium & opening ${initialUrl}...` : 'Launching remote Chromium...');

    try {
      const res = await fetch('/api/browser/session/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          initialUrl: initialUrl || handoffUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserError(data.error || 'Failed to start browser session.');
        return;
      }
      applyOperationPayload(data);
    } catch {
      setBrowserError('Network error starting remote browser session.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleCloseSession = async () => {
    if (!accessToken || !session) return;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel('Closing remote Chromium session...');

    try {
      const res = await fetch('/api/browser/session/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ sessionId: session.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserError(data.error || 'Failed to close browser session.');
        return;
      }
      setSession((prev) => (prev ? { ...prev, status: 'closed' } : null));
      void hydrateSession();
    } catch {
      setBrowserError('Network error closing browser session.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleNavigate = async (url: string) => {
    if (!accessToken || !session) return;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel(`Navigating to ${url}...`);

    try {
      const activeTab = tabs.find((t) => t.is_active);
      const res = await fetch('/api/browser/navigate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          sessionId: session.id,
          url,
          tabReference: activeTab?.tab_reference,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserError(data.error || 'Navigation failed.');
        if (data.code === 'SESSION_EXPIRED' || data.code === 'SESSION_DISCONNECTED') {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(data);
    } catch {
      setBrowserError('Network error during navigation.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleManualAction = async (
    action: 'back' | 'forward' | 'refresh' | 'new_tab' | 'switch_tab' | 'close_tab',
    tabReference?: string,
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
          tabReference: tabReference ?? activeTab?.tab_reference,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserError(data.error || 'Browser action failed.');
        if (data.code === 'SESSION_EXPIRED' || data.code === 'SESSION_DISCONNECTED') {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(data);
    } catch {
      setBrowserError('Network error executing browser action.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleRefreshScreenshot = async () => {
    if (!accessToken || !session) return;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel('Capturing live screenshot...');

    try {
      const activeTab = tabs.find((t) => t.is_active);
      const qs = new URLSearchParams({
        sessionId: session.id,
        refresh: '1',
      });
      if (activeTab?.tab_reference) {
        qs.set('tabReference', activeTab.tab_reference);
      }

      const res = await fetch(`/api/browser/screenshot?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setBrowserError(data.error || 'Failed to capture screenshot.');
        if (data.code === 'SESSION_EXPIRED' || data.code === 'SESSION_DISCONNECTED') {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(data);
    } catch {
      setBrowserError('Network error capturing screenshot.');
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleSubmitInstruction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim()) return;
    setStageNotice(
      'Stage 3 remote Chromium controls are active in the browser panel. Natural-language Groq agent orchestration arrives in Stage 4.',
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 md:py-6 space-y-5">
      {/* Workspace Header & Execution Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">Chat</h2>
          <p className="text-xs text-[#9CA3AF]">
            Human-supervised browser workspace ·{' '}
            {session ? `Session ${session.status}` : 'No active session'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Execution mode"
          className="inline-flex items-center p-1 rounded-xl bg-[#111318] border border-white/[0.08] self-start sm:self-auto"
        >
          {EXECUTION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                mode === m.id
                  ? 'bg-[#1D222C] text-[#F4F4F5]'
                  : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {!authLoading && !user && (
        <div className="rounded-xl bg-[#111318] border border-amber-500/30 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>Sign in to launch and control remote Chromium browser sessions.</span>
          <Link
            href="/auth"
            className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap shrink-0"
          >
            Sign in
          </Link>
        </div>
      )}

      {(handoffUrl || handoffQuery) && (
        <div className="rounded-xl bg-[#111318] border border-white/[0.08] px-4 py-3 text-xs text-[#D1D5DB] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[#9CA3AF]">Carried from Tabs:</span>
            {handoffUrl && <span className="font-mono text-[#F4F4F5] truncate">{handoffUrl}</span>}
            {handoffQuery && <span className="text-[#F4F4F5]">&ldquo;{handoffQuery}&rdquo;</span>}
          </div>
          {handoffUrl && session?.status === 'active' && (
            <button
              type="button"
              disabled={browserBusy}
              onClick={() => void handleNavigate(handoffUrl)}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
            >
              Open in active session
            </button>
          )}
        </div>
      )}

      {/* Responsive Split: Browser Viewport + Agent Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <BrowserPreviewPanel
            session={session}
            tabs={tabs}
            screenshots={screenshots}
            actions={actions}
            providerConfigured={Boolean(providers?.browser.configured)}
            providerName={providers?.browser.provider || 'unconfigured'}
            busy={browserBusy}
            busyLabel={busyLabel}
            error={browserError}
            initialUrlInput={handoffUrl || ''}
            onStartSession={(url) => void handleStartSession(url)}
            onCloseSession={() => void handleCloseSession()}
            onNavigate={(url) => void handleNavigate(url)}
            onManualAction={(act, tabRef) => void handleManualAction(act, tabRef)}
            onRefreshScreenshot={() => void handleRefreshScreenshot()}
            onEnlargeScreenshot={(shot) => setEnlargedShot(shot)}
          />
        </div>

        {/* Agent Conversation Panel (Stage 4 Activation) */}
        <section
          aria-label="Agent conversation"
          className="lg:col-span-5 rounded-2xl bg-[#111318] border border-white/[0.08] flex flex-col justify-between min-h-[360px]"
        >
          <div className="p-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#D1D5DB]">
              Agent Runtime · {mode.charAt(0).toUpperCase() + mode.slice(1)} mode
            </span>
            <Link
              href="/settings"
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap shrink-0"
            >
              Configure providers
            </Link>
          </div>

          <div className="flex-1 p-5 flex flex-col items-center justify-center text-center space-y-3">
            <ShieldCheck className="w-6 h-6 text-[#9CA3AF]" aria-hidden="true" />
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-medium text-[#F4F4F5]">
                Stage 3 browser engine active
              </p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                Use the browser panel controls to start Chromium, navigate, manage tabs, and verify
                screenshots. Natural-language AI agent commands arrive in Stage 4.
              </p>
            </div>
          </div>

          <div className="p-3 border-t border-white/[0.08] space-y-2.5">
            {stageNotice && (
              <p role="status" className="text-xs text-[#D1D5DB] px-1">
                {stageNotice}
              </p>
            )}
            <form onSubmit={handleSubmitInstruction} className="flex items-end gap-2">
              <textarea
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="AI agent commands arrive in Stage 4..."
                aria-label="Browser instruction"
                className="flex-1 min-w-0 resize-none rounded-xl bg-[#090A0D] border border-white/[0.08] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
              />
              <button
                type="submit"
                aria-label="Send instruction"
                className="h-11 w-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </section>
      </div>

      <ScreenshotLightbox screenshot={enlargedShot} onClose={() => setEnlargedShot(null)} />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 text-xs text-[#9CA3AF]">
          Loading workspace...
        </div>
      }
    >
      <ChatWorkspaceContent />
    </Suspense>
  );
}
