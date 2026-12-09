'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type {
  AgentRunStatus,
  AgentStepSummary,
  BrowserActionRecord,
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
  ConversationRecord,
  ExecutionMode,
  MessageRecord,
} from '@/types/browsr';
import { useAuth } from '@/context/AuthContext';
import { BrowserPreviewPanel } from '@/components/chat/BrowserPreviewPanel';
import { ScreenshotLightbox } from '@/components/chat/ScreenshotLightbox';
import { AgentChatPanel } from '@/components/chat/AgentChatPanel';

const EXECUTION_MODES: { id: ExecutionMode; label: string }[] = [
  { id: 'assisted', label: 'Assisted' },
  { id: 'task', label: 'Task' },
  { id: 'autonomous', label: 'Autonomous' },
];

type MobilePane = 'both' | 'chat' | 'browser';

function extractErrorDetail(parsed: Record<string, unknown>): string | null {
  if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error;
  if (parsed.error && typeof parsed.error === 'object') {
    const nested = parsed.error as Record<string, unknown>;
    if (typeof nested.message === 'string' && nested.message.trim()) {
      return typeof nested.code === 'string'
        ? `${nested.code}: ${nested.message}`
        : nested.message;
    }
  }
  if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message;
  if (typeof parsed.code === 'string' && parsed.code.trim()) return parsed.code;
  return null;
}

async function parseApiJson(
  res: Response,
  stepLabel?: string,
): Promise<{ ok: boolean; data: Record<string, unknown>; errorText: string | null }> {
  const rawText = await res.text();
  const prefix = stepLabel ? `[${stepLabel}] ` : '';
  try {
    const parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    if (!res.ok) {
      const detail = extractErrorDetail(parsed);
      const msg = detail
        ? `${prefix}${detail}`
        : rawText.trim()
          ? `${prefix}HTTP ${res.status}: ${rawText.trim().slice(0, 180)}`
          : `${prefix}Server returned HTTP ${res.status} with an empty response body`;
      return { ok: false, data: parsed, errorText: msg };
    }
    return { ok: true, data: parsed, errorText: null };
  } catch {
    const snippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    return {
      ok: false,
      data: {},
      errorText: `${prefix}Server error (HTTP ${res.status})${snippet ? `: ${snippet}` : ''}`,
    };
  }
}

function ChatWorkspaceContent() {
  const { user, accessToken, loading: authLoading, providers } = useAuth();
  const searchParams = useSearchParams();
  const handoffUrl = searchParams?.get('url') ?? null;
  const handoffQuery = searchParams?.get('q') ?? null;

  const [mode, setMode] = useState<ExecutionMode>('assisted');
  const [mobilePane, setMobilePane] = useState<MobilePane>('both');
  const [instruction, setInstruction] = useState('');

  // Stage 4 Conversation & Agent State
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [latestSteps, setLatestSteps] = useState<AgentStepSummary[]>([]);
  const [runStatus, setRunStatus] = useState<AgentRunStatus>('idle');
  const [agentSending, setAgentSending] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  // Stage 3 Browser Session State
  const [session, setSession] = useState<BrowserSessionRecord | null>(null);
  const [liveViewUrl, setLiveViewUrl] = useState<string | null>(null);
  const [tabs, setTabs] = useState<BrowserTabRecord[]>([]);
  const [screenshots, setScreenshots] = useState<BrowserScreenshotRecord[]>([]);
  const [actions, setActions] = useState<BrowserActionRecord[]>([]);
  const [browserBusy, setBrowserBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [enlargedShot, setEnlargedShot] = useState<BrowserScreenshotRecord | null>(null);

  useEffect(() => {
    if (handoffUrl && !instruction) {
      setInstruction(`Open ${handoffUrl} and summarize what's on the page`);
    } else if (handoffQuery && !instruction) {
      setInstruction(`Research "${handoffQuery}" in the browser and summarize key findings`);
    }
  }, [handoffUrl, handoffQuery, instruction]);

  const applyOperationPayload = useCallback((data: Record<string, unknown>) => {
    if ('session' in data) setSession((data.session as BrowserSessionRecord | null) ?? null);
    if ('liveViewUrl' in data) setLiveViewUrl((data.liveViewUrl as string | null) ?? null);
    if (Array.isArray(data.tabs)) setTabs(data.tabs as BrowserTabRecord[]);
    if (Array.isArray(data.screenshots)) {
      setScreenshots(data.screenshots as BrowserScreenshotRecord[]);
    } else if (data.screenshot) {
      const shot = data.screenshot as BrowserScreenshotRecord;
      setScreenshots((prev) => [shot, ...prev].slice(0, 12));
    }
    if (Array.isArray(data.actions)) {
      setActions(data.actions as BrowserActionRecord[]);
    } else if (data.action) {
      const act = data.action as BrowserActionRecord;
      setActions((prev) => [act, ...prev].slice(0, 20));
    }
  }, []);

  const hydrateSession = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/browser/session/status', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const { ok, data } = await parseApiJson(res);
      if (!ok) return;
      applyOperationPayload(data);
    } catch {
      // Non-fatal hydration miss
    }
  }, [accessToken, applyOperationPayload]);

  const loadConversationDetail = useCallback(
    async (conversationId: string) => {
      if (!accessToken) return;
      try {
        const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const parsed = await parseApiJson(res, 'load conversation');
        if (!parsed.ok) return;

        setActiveConversationId(conversationId);
        setMessages((parsed.data.messages as MessageRecord[]) ?? []);
        setLatestSteps([]);
        if (parsed.data.session) {
          applyOperationPayload(parsed.data);
        } else {
          await hydrateSession();
        }
      } catch {
        // Ignore transient hydration issue
      }
    },
    [accessToken, applyOperationPayload, hydrateSession],
  );

  const hydrateWorkspace = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/conversations', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const parsed = await parseApiJson(res);
      if (parsed.ok) {
        const list = (parsed.data.conversations as ConversationRecord[]) ?? [];
        setConversations(list);
        if (list.length > 0) {
          await loadConversationDetail(list[0].id);
          return;
        }
      }
      await hydrateSession();
    } catch {
      await hydrateSession();
    }
  }, [accessToken, hydrateSession, loadConversationDetail]);

  useEffect(() => {
    if (!authLoading && accessToken) {
      void hydrateWorkspace();
    }
  }, [authLoading, accessToken, hydrateWorkspace]);

  const handleStartSession = async (initialUrl?: string) => {
    if (!accessToken) {
      setBrowserError('Please sign in first to start a remote browser session.');
      return;
    }

    const targetUrl = initialUrl || handoffUrl || undefined;
    setBrowserError(null);
    setBrowserBusy(true);
    setBusyLabel('Provisioning remote Chromium session...');

    try {
      const createRes = await fetch('/api/browser/session/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({}),
      });
      const created = await parseApiJson(createRes, 'create session');
      if (!created.ok) {
        setBrowserError(created.errorText || 'Failed to create remote browser session.');
        return;
      }

      applyOperationPayload(created.data);
      const createdSession = created.data.session as BrowserSessionRecord | undefined;
      if (!createdSession) return;

      if (targetUrl) {
        setBusyLabel(`Navigating to ${targetUrl}...`);
        const navRes = await fetch('/api/browser/navigate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            sessionId: createdSession.id,
            url: targetUrl,
          }),
        });
        const navParsed = await parseApiJson(navRes, 'initial navigate');
        if (!navParsed.ok) {
          setBrowserError(navParsed.errorText || 'Session created, but initial navigation failed.');
          return;
        }
        applyOperationPayload(navParsed.data);
      } else {
        setBusyLabel('Capturing initial browser view...');
        const shotRes = await fetch(
          `/api/browser/screenshot?sessionId=${encodeURIComponent(createdSession.id)}&refresh=1`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const shotParsed = await parseApiJson(shotRes, 'initial screenshot');
        if (!shotParsed.ok) {
          setBrowserError(
            shotParsed.errorText || 'Session created, but initial screenshot capture failed.',
          );
          return;
        }
        applyOperationPayload(shotParsed.data);
      }
    } catch (err) {
      setBrowserError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error starting remote browser session.',
      );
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
      const parsed = await parseApiJson(res, 'close session');
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Failed to close browser session.');
        return;
      }
      setSession((prev) => (prev ? { ...prev, status: 'closed' } : null));
      setLiveViewUrl(null);
      void hydrateSession();
    } catch (err) {
      setBrowserError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error closing browser session.',
      );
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
      const parsed = await parseApiJson(res, 'navigate');
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Navigation failed.');
        if (
          parsed.data.code === 'SESSION_EXPIRED' ||
          parsed.data.code === 'SESSION_DISCONNECTED'
        ) {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(parsed.data);
    } catch (err) {
      setBrowserError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error during navigation.',
      );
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
      const parsed = await parseApiJson(res, action);
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Browser action failed.');
        if (
          parsed.data.code === 'SESSION_EXPIRED' ||
          parsed.data.code === 'SESSION_DISCONNECTED'
        ) {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(parsed.data);
    } catch (err) {
      setBrowserError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error executing browser action.',
      );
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
      const parsed = await parseApiJson(res, 'screenshot');
      if (!parsed.ok) {
        setBrowserError(parsed.errorText || 'Failed to capture screenshot.');
        if (
          parsed.data.code === 'SESSION_EXPIRED' ||
          parsed.data.code === 'SESSION_DISCONNECTED'
        ) {
          void hydrateSession();
        }
        return;
      }
      applyOperationPayload(parsed.data);
    } catch (err) {
      setBrowserError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error capturing screenshot.',
      );
    } finally {
      setBrowserBusy(false);
      setBusyLabel(null);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setLatestSteps([]);
    setAgentError(null);
    setRunStatus('idle');
  };

  const handleDeleteConversation = async (conversationId: string) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const parsed = await parseApiJson(res, 'delete conversation');
      if (!parsed.ok) {
        setAgentError(parsed.errorText || 'Failed to delete conversation.');
        return;
      }
      const remaining = conversations.filter((c) => c.id !== conversationId);
      setConversations(remaining);
      if (remaining.length > 0) {
        await loadConversationDetail(remaining[0].id);
      } else {
        handleNewConversation();
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  const handleSubmitInstruction = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = instruction.trim();
    if (!prompt || agentSending) return;

    if (!accessToken) {
      setAgentError('Please sign in first to run AI browser instructions.');
      return;
    }

    setAgentError(null);
    setBrowserError(null);
    setInstruction('');
    setAgentSending(true);
    setRunStatus('interpreting');
    setLatestSteps([]);

    const optimisticId = `temp-${Date.now()}`;
    const optimisticUserMsg: MessageRecord = {
      id: optimisticId,
      conversation_id: activeConversationId || 'pending',
      role: 'user',
      content: prompt,
      message_type: 'text',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    // Advance subtle UI status phase hint while waiting on server turn
    const planningTimer = setTimeout(() => setRunStatus('executing'), 1400);

    try {
      const res = await fetch('/api/agent/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          sessionId: session?.status === 'active' ? session.id : null,
          message: prompt,
          mode,
        }),
      });

      const parsed = await parseApiJson(res, 'agent message');
      if (!parsed.ok) {
        setRunStatus('failed');
        setAgentError(parsed.errorText || 'Failed to run browser instruction.');
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setInstruction(prompt);
        return;
      }

      const conv = parsed.data.conversation as ConversationRecord;
      const userMsg = parsed.data.userMessage as MessageRecord;
      const assistantMsg = parsed.data.assistantMessage as MessageRecord;
      const steps = (parsed.data.steps as AgentStepSummary[]) ?? [];
      const nextStatus = (parsed.data.runStatus as AgentRunStatus) ?? 'completed';

      setActiveConversationId(conv.id);
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        userMsg,
        assistantMsg,
      ]);
      setLatestSteps(steps);
      setRunStatus(nextStatus);
      applyOperationPayload(parsed.data);
    } catch (err) {
      setRunStatus('failed');
      setAgentError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : 'Connection error executing browser instruction.',
      );
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setInstruction(prompt);
    } finally {
      clearTimeout(planningTimer);
      setAgentSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 md:py-6 space-y-4">
      {/* Workspace Header & Execution Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">Chat</h2>
          <p className="text-xs text-[#9CA3AF]">
            Human-supervised browser workspace ·{' '}
            {session ? `Session ${session.status}` : 'No active session'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Execution mode"
            className="inline-flex items-center p-1 rounded-xl bg-[#111318] border border-white/[0.08]"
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

          {/* Mobile Pane Switcher (< lg) */}
          <div
            role="group"
            aria-label="Mobile workspace view"
            className="inline-flex lg:hidden items-center p-1 rounded-xl bg-[#111318] border border-white/[0.08]"
          >
            {(['both', 'chat', 'browser'] as MobilePane[]).map((pane) => (
              <button
                key={pane}
                type="button"
                onClick={() => setMobilePane(pane)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  mobilePane === pane
                    ? 'bg-[#1D222C] text-[#F4F4F5]'
                    : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                }`}
              >
                {pane}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!authLoading && !user && (
        <div className="rounded-xl bg-[#111318] border border-amber-500/30 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>Sign in to launch and instruct remote Chromium browser sessions.</span>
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
              disabled={browserBusy || agentSending}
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
        <div
          className={`lg:col-span-7 ${
            mobilePane === 'chat' ? 'hidden lg:block' : 'block'
          }`}
        >
          <BrowserPreviewPanel
            session={session}
            liveViewUrl={liveViewUrl}
            tabs={tabs}
            screenshots={screenshots}
            actions={actions}
            providerConfigured={Boolean(providers?.browser.configured)}
            providerName={providers?.browser.provider || 'unconfigured'}
            busy={browserBusy || agentSending}
            busyLabel={
              agentSending ? 'Agent controlling remote Chromium...' : busyLabel
            }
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

        <div
          className={`lg:col-span-5 ${
            mobilePane === 'browser' ? 'hidden lg:block' : 'block'
          }`}
        >
          <AgentChatPanel
            conversations={conversations}
            activeConversationId={activeConversationId}
            messages={messages}
            latestSteps={latestSteps}
            runStatus={runStatus}
            mode={mode}
            instruction={instruction}
            aiConfigured={Boolean(providers?.ai.configured)}
            browserConfigured={Boolean(providers?.browser.configured)}
            sending={agentSending}
            error={agentError}
            onInstructionChange={setInstruction}
            onSubmitInstruction={(e) => void handleSubmitInstruction(e)}
            onSelectConversation={(id) => void loadConversationDetail(id)}
            onNewConversation={handleNewConversation}
            onDeleteConversation={(id) => void handleDeleteConversation(id)}
          />
        </div>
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
