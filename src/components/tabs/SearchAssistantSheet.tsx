'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Loader2, Send, X } from 'lucide-react';
import type { SearchAssistantMessage, SearchResultItem } from '@/types/browsr';

interface SearchAssistantSheetProps {
  open: boolean;
  accessToken: string | null;
  searchQuery: string;
  results: SearchResultItem[];
  activeUrl: string | null;
  activeTitle: string | null;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Summarize these results',
  'Compare the top options',
  'Highlight key differences',
];

export function SearchAssistantSheet({
  open,
  accessToken,
  searchQuery,
  results,
  activeUrl,
  activeTitle,
  onClose,
}: SearchAssistantSheetProps) {
  const [messages, setMessages] = useState<SearchAssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open]);

  if (!open) return null;

  const askQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || loading) return;

    if (!accessToken) {
      setError('Sign in to use the Tabs AI search assistant.');
      return;
    }

    setError(null);
    const nextHistory: SearchAssistantMessage[] = [
      ...messages,
      { role: 'user', content: clean },
    ];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/search/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          question: clean,
          searchQuery,
          results: results.slice(0, 8),
          activeUrl,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Assistant request failed.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          inspectedUrl: data.inspectedUrl,
        },
      ]);
    } catch {
      setError('Network error reaching search assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(input);
  };

  const chatHandoffParams = new URLSearchParams();
  if (activeUrl) chatHandoffParams.set('url', activeUrl);
  if (searchQuery) chatHandoffParams.set('q', searchQuery);
  const chatHref = `/chat${chatHandoffParams.toString() ? `?${chatHandoffParams.toString()}` : ''}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl h-[85dvh] sm:h-[600px] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111318] border border-white/[0.1] overflow-hidden">
        <div className="pt-2 sm:hidden">
          <div className="w-10 h-1 bg-white/15 rounded-full mx-auto" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 id="assistant-sheet-title" className="text-sm font-semibold text-[#F4F4F5]">
              Search Assistant
            </h3>
            <p className="text-xs text-[#9CA3AF] truncate">
              {activeTitle || activeUrl
                ? `Page: ${activeTitle || activeUrl}`
                : searchQuery
                  ? `Query: "${searchQuery}" · ${results.length} results`
                  : 'Ask about your search results or an opened page'}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href={chatHref}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-blue-400 transition-colors whitespace-nowrap"
            >
              <span>Open in Chat</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search assistant"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4 py-4">
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Ask questions grounded in your current search results
                {activeUrl ? ' and opened website text' : ''}. For multi-step browser actions, use{' '}
                <span className="text-[#D1D5DB]">Open in Chat</span>.
              </p>

              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void askQuestion(prompt)}
                    className="h-9 px-3 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-[#D1D5DB] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#171A21] border border-white/[0.08] text-[#E5E7EB]'
                }`}
              >
                {msg.content}
              </div>
              {msg.inspectedUrl && (
                <span className="text-[11px] font-mono text-[#9CA3AF] mt-1 px-1 truncate max-w-full">
                  Read: {msg.inspectedUrl}
                </span>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Analyzing retrieved context...</span>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-white/[0.08] flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about these results..."
            aria-label="Ask search assistant"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send question"
            className="h-11 w-11 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
