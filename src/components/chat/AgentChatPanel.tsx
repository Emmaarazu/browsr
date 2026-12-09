'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  Terminal,
  Trash2,
} from 'lucide-react';
import type {
  AgentRunStatus,
  AgentStepSummary,
  ConversationRecord,
  ExecutionMode,
  MessageRecord,
} from '@/types/browsr';

interface AgentChatPanelProps {
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  messages: MessageRecord[];
  latestSteps: AgentStepSummary[];
  runStatus: AgentRunStatus;
  mode: ExecutionMode;
  instruction: string;
  aiConfigured: boolean;
  browserConfigured: boolean;
  sending: boolean;
  error: string | null;
  onInstructionChange: (value: string) => void;
  onSubmitInstruction: (e: React.FormEvent) => void;
  onSelectConversation: (conversationId: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (conversationId: string) => void;
}

const STATUS_LABELS: Record<AgentRunStatus, string> = {
  idle: 'Ready',
  interpreting: 'Interpreting instruction...',
  planning: 'Planning browser steps...',
  executing: 'Executing in remote Chromium...',
  verifying: 'Verifying page & capturing screenshot...',
  awaiting_approval: 'Awaiting your approval',
  completed: 'Completed',
  failed: 'Execution failed',
  paused: 'Paused (time budget)',
};

export function AgentChatPanel({
  conversations,
  activeConversationId,
  messages,
  latestSteps,
  runStatus,
  mode,
  instruction,
  aiConfigured,
  browserConfigured,
  sending,
  error,
  onInstructionChange,
  onSubmitInstruction,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
}: AgentChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, latestSteps.length, sending]);

  return (
    <section
      aria-label="Agent conversation"
      className="rounded-2xl bg-[#111318] border border-white/[0.08] flex flex-col min-h-[460px] lg:h-[640px] overflow-hidden"
    >
      {/* Top Conversation Header */}
      <div className="p-3 border-b border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F4F4F5] truncate">
              Agent Runtime · {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </p>
            <p className="text-[11px] text-[#9CA3AF] truncate">{STATUS_LABELS[runStatus]}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={sending}
              onClick={onNewConversation}
              className="h-9 px-2.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New chat</span>
            </button>
            {activeConversationId && (
              <button
                type="button"
                disabled={sending}
                onClick={() => onDeleteConversation(activeConversationId)}
                aria-label="Delete current conversation"
                title="Delete conversation"
                className="h-9 w-9 rounded-lg bg-[#090A0D] hover:bg-red-950/60 border border-white/[0.08] hover:border-red-500/40 text-[#9CA3AF] hover:text-red-200 flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {conversations.length > 0 && (
          <select
            aria-label="Select conversation"
            value={activeConversationId || ''}
            disabled={sending}
            onChange={(e) => {
              if (e.target.value) onSelectConversation(e.target.value);
            }}
            className="w-full h-9 px-2.5 rounded-lg bg-[#090A0D] border border-white/[0.08] text-xs text-[#D1D5DB] focus:outline-none focus:border-blue-500/70"
          >
            {!activeConversationId && <option value="">Current new conversation</option>}
            {conversations.map((conv) => (
              <option key={conv.id} value={conv.id}>
                {conv.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Missing Provider Banner */}
      {(!aiConfigured || !browserConfigured) && (
        <div className="px-3.5 py-2.5 bg-amber-950/30 border-b border-amber-500/30 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>
            {!aiConfigured
              ? 'Set GROQ_API_KEY in server secrets to run AI instructions.'
              : 'Configure BROWSER_PROVIDER credentials in server secrets.'}
          </span>
          <Link
            href="/settings"
            className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap shrink-0"
          >
            Settings
          </Link>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 bg-red-950/40 border-b border-red-500/30 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      {/* Message Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center space-y-2.5 px-3">
            <Terminal className="w-6 h-6 text-[#9CA3AF]" aria-hidden="true" />
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-medium text-[#F4F4F5]">Instruct Browsr</p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                Ask the agent to open any public website, inspect pages, search, fill fields, click
                buttons, or capture &amp; analyze screenshots in real remote Chromium.
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isApproval = msg.message_type === 'approval_request';
            const isErr = msg.message_type === 'error';

            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? 'bg-blue-600/20 border border-blue-500/30 text-[#F4F4F5]'
                      : isApproval
                        ? 'bg-amber-950/30 border border-amber-500/40 text-amber-100'
                        : isErr
                          ? 'bg-red-950/35 border border-red-500/30 text-red-200'
                          : 'bg-[#0B0C10] border border-white/[0.08] text-[#E5E7EB]'
                  }`}
                >
                  {isApproval && (
                    <div className="flex items-center gap-1.5 text-amber-300 font-medium mb-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Approval Required</span>
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            );
          })
        )}

        {/* Latest Executed Steps Trace */}
        {latestSteps.length > 0 && (
          <div className="rounded-xl bg-[#0B0C10] border border-white/[0.06] p-3 space-y-1.5">
            <p className="text-[11px] font-medium text-[#9CA3AF]">
              Latest execution steps ({latestSteps.length})
            </p>
            <div className="space-y-1">
              {latestSteps.map((step) => (
                <div
                  key={`${step.step}-${step.toolName}`}
                  className="flex items-start gap-2 text-[11px] text-[#D1D5DB]"
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      step.status === 'succeeded' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="font-mono text-[#F4F4F5]">{step.toolName}</span>
                    <span className="text-[#9CA3AF]"> — {step.summary}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF] px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
            <span>{STATUS_LABELS[runStatus]}</span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={onSubmitInstruction} className="p-3 border-t border-white/[0.08] flex items-end gap-2">
        <textarea
          rows={2}
          value={instruction}
          disabled={sending}
          onChange={(e) => onInstructionChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (instruction.trim() && !sending) {
                onSubmitInstruction(e);
              }
            }
          }}
          placeholder="e.g. Open news.ycombinator.com and summarize the top 3 stories..."
          aria-label="Browser instruction"
          className="flex-1 min-w-0 resize-none rounded-xl bg-[#090A0D] border border-white/[0.08] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !instruction.trim()}
          aria-label="Send instruction"
          className="h-11 w-11 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
    </section>
  );
}
