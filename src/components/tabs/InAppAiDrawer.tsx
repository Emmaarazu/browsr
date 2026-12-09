'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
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
import { AgentChatPanel } from '@/components/chat/AgentChatPanel';

interface InAppAiDrawerProps {
  open: boolean;
  accessToken: string | null;
  session: BrowserSessionRecord | null;
  aiConfigured: boolean;
  browserConfigured: boolean;
  onClose: () => void;
  onBrowserStateUpdated: (payload: {
    session?: BrowserSessionRecord | null;
    liveViewUrl?: string | null;
    tabs?: BrowserTabRecord[];
    screenshot?: BrowserScreenshotRecord | null;
    screenshots?: BrowserScreenshotRecord[];
    actions?: BrowserActionRecord[];
  }) => void;
}

export function InAppAiDrawer({
  open,
  accessToken,
  session,
  aiConfigured,
  browserConfigured,
  onClose,
  onBrowserStateUpdated,
}: InAppAiDrawerProps) {
  const [mode, setMode] = useState<ExecutionMode>('assisted');
  const [instruction, setInstruction] = useState('');
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [latestSteps, setLatestSteps] = useState<AgentStepSummary[]>([]);
  const [runStatus, setRunStatus] = useState<AgentRunStatus>('idle');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/conversations', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { conversations?: ConversationRecord[] };
      setConversations(data.conversations ?? []);
    } catch {
      // Non-fatal
    }
  }, [accessToken]);

  useEffect(() => {
    if (open && accessToken) {
      void loadConversations();
    }
  }, [open, accessToken, loadConversations]);

  if (!open) return null;

  const handleSelectConversation = async (conversationId: string) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setActiveConversationId(conversationId);
      setMessages(data.messages ?? []);
      setLatestSteps([]);
    } catch {
      // Ignore
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setLatestSteps([]);
    setError(null);
    setRunStatus('idle');
  };

  const handleDeleteConversation = async (conversationId: string) => {
    if (!accessToken) return;
    const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        handleNewConversation();
      }
    }
  };

  const handleSubmitInstruction = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = instruction.trim();
    if (!prompt || sending) return;
    if (!accessToken) {
      setError('Please sign in first to chat with Browsr AI.');
      return;
    }

    setError(null);
    setInstruction('');
    setSending(true);
    setRunStatus('interpreting');
    setLatestSteps([]);

    const optimisticId = `temp-${Date.now()}`;
    const optimisticMsg: MessageRecord = {
      id: optimisticId,
      conversation_id: activeConversationId || 'pending',
      role: 'user',
      content: prompt,
      message_type: 'text',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    const timer = setTimeout(() => setRunStatus('executing'), 1300);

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

      const raw = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        parsed = { error: `HTTP ${res.status}: ${raw.slice(0, 160)}` };
      }

      if (!res.ok) {
        setRunStatus('failed');
        setError(
          typeof parsed.error === 'string' ? parsed.error : `Request failed (HTTP ${res.status})`,
        );
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setInstruction(prompt);
        return;
      }

      const conv = parsed.conversation as ConversationRecord;
      const userMsg = parsed.userMessage as MessageRecord;
      const assistantMsg = parsed.assistantMessage as MessageRecord;

      setActiveConversationId(conv.id);
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setMessages((prev) => [...prev.filter((m) => m.id !== optimisticId), userMsg, assistantMsg]);
      setLatestSteps((parsed.steps as AgentStepSummary[]) ?? []);
      setRunStatus((parsed.runStatus as AgentRunStatus) ?? 'completed');

      onBrowserStateUpdated({
        session: (parsed.session as BrowserSessionRecord) ?? undefined,
        liveViewUrl:
          typeof parsed.liveViewUrl === 'string' || parsed.liveViewUrl === null
            ? (parsed.liveViewUrl as string | null)
            : undefined,
        tabs: (parsed.tabs as BrowserTabRecord[]) ?? undefined,
        screenshot: (parsed.screenshot as BrowserScreenshotRecord) ?? undefined,
        screenshots: (parsed.screenshots as BrowserScreenshotRecord[]) ?? undefined,
        actions: (parsed.actions as BrowserActionRecord[]) ?? undefined,
      });
    } catch (err) {
      setRunStatus('failed');
      setError(err instanceof Error ? err.message : 'Network error running instruction.');
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setInstruction(prompt);
    } finally {
      clearTimeout(timer);
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="In-page AI chat"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111318] border border-white/[0.1] overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#0D0F14]">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#090A0D] border border-white/[0.08]">
            {(['assisted', 'task', 'autonomous'] as ExecutionMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-colors ${
                  mode === m ? 'bg-[#1D222C] text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI chat"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2 overflow-y-auto">
          <AgentChatPanel
            conversations={conversations}
            activeConversationId={activeConversationId}
            messages={messages}
            latestSteps={latestSteps}
            runStatus={runStatus}
            mode={mode}
            instruction={instruction}
            aiConfigured={aiConfigured}
            browserConfigured={browserConfigured}
            sending={sending}
            error={error}
            onInstructionChange={setInstruction}
            onSubmitInstruction={(e) => void handleSubmitInstruction(e)}
            onSelectConversation={(id) => void handleSelectConversation(id)}
            onNewConversation={handleNewConversation}
            onDeleteConversation={(id) => void handleDeleteConversation(id)}
          />
        </div>
      </div>
    </div>
  );
}
