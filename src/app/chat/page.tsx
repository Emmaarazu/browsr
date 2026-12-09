'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Monitor, Send, ShieldCheck } from 'lucide-react';
import type { ExecutionMode } from '@/types/browsr';
import { useAuth } from '@/context/AuthContext';

const EXECUTION_MODES: { id: ExecutionMode; label: string }[] = [
  { id: 'assisted', label: 'Assisted' },
  { id: 'task', label: 'Task' },
  { id: 'autonomous', label: 'Autonomous' },
];

function ChatWorkspaceContent() {
  const { providers } = useAuth();
  const searchParams = useSearchParams();
  const handoffUrl = searchParams?.get('url') ?? null;
  const handoffQuery = searchParams?.get('q') ?? null;

  const [mode, setMode] = useState<ExecutionMode>('assisted');
  const [instruction, setInstruction] = useState('');
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  useEffect(() => {
    if (handoffUrl && !instruction) {
      setInstruction(`Open ${handoffUrl}`);
    } else if (handoffQuery && !instruction) {
      setInstruction(`Research "${handoffQuery}" in the browser`);
    }
  }, [handoffUrl, handoffQuery, instruction]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim()) return;
    setStageNotice(
      'Remote Playwright sessions (Stage 3) and Groq agent orchestration (Stage 4) are not wired yet. Your instruction was not sent.',
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 md:py-6 space-y-5">
      {/* Workspace Header & Execution Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">Chat</h2>
          <p className="text-xs text-[#9CA3AF]">
            Human-supervised browser workspace · No active session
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

      {(handoffUrl || handoffQuery) && (
        <div className="rounded-xl bg-[#111318] border border-white/[0.08] px-4 py-3 text-xs text-[#D1D5DB] flex flex-wrap items-center gap-2">
          <span className="text-[#9CA3AF]">Carried from Tabs:</span>
          {handoffUrl && <span className="font-mono text-[#F4F4F5] truncate">{handoffUrl}</span>}
          {handoffQuery && <span className="text-[#F4F4F5]">&ldquo;{handoffQuery}&rdquo;</span>}
        </div>
      )}

      {/* Responsive Split: Browser Viewport + Conversation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Remote Browser Preview Panel */}
        <section
          aria-label="Browser preview"
          className="lg:col-span-7 rounded-2xl bg-[#111318] border border-white/[0.08] flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-mono text-[#9CA3AF] truncate">
                {handoffUrl || 'about:blank'}
              </p>
            </div>
            <span className="text-xs text-[#9CA3AF] whitespace-nowrap shrink-0">
              {providers?.browser.configured ? providers.browser.provider : 'Browser unconfigured'}
            </span>
          </div>

          <div className="aspect-[16/10] bg-[#0B0C10] flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF]">
              <Monitor className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-medium text-[#F4F4F5]">No active Chromium session</p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                Live remote browser screenshots and Playwright controls are implemented in Stage 3
                and Stage 4. Browsr never renders simulated browser previews.
              </p>
            </div>
          </div>
        </section>

        {/* Agent Conversation Panel */}
        <section
          aria-label="Agent conversation"
          className="lg:col-span-5 rounded-2xl bg-[#111318] border border-white/[0.08] flex flex-col justify-between min-h-[340px]"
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
              <p className="text-sm font-medium text-[#F4F4F5]">Ready for Stage 4 orchestration</p>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                Conversational commands, Playwright tool execution, and screenshot verification will
                appear here once Stage 3 & Stage 4 are complete.
              </p>
            </div>
          </div>

          <div className="p-3 border-t border-white/[0.08] space-y-2.5">
            {stageNotice && (
              <p role="status" className="text-xs text-[#D1D5DB] px-1">
                {stageNotice}
              </p>
            )}
            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <textarea
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Instruct Browsr what to do in the browser..."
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
