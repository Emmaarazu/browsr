'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Globe, MessageCircle, Plus, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function TabsPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setNotice(
      `Manual web search for "${query.trim()}" will connect to the configured search provider in Stage 2.`,
    );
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
              Personal website shortcuts, web search, and context-aware search assistance.
            </p>
          </div>
          {!user && (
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
              placeholder="Search the web or enter a query..."
              aria-label="Search query"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111318] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
            />
          </div>

          <button
            type="submit"
            className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-w-[44px]"
          >
            Search
          </button>

          <button
            type="button"
            onClick={() =>
              setNotice(
                'The Tabs AI search companion will analyze live search results in Stage 2.',
              )
            }
            aria-label="Open AI search assistant"
            title="AI search assistant"
            className="h-11 w-11 rounded-xl bg-[#111318] hover:bg-[#171A21] border border-white/[0.08] text-[#9CA3AF] hover:text-blue-400 flex items-center justify-center transition-colors shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        </form>

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-[#111318] border border-white/[0.08] text-xs text-[#D1D5DB]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[#9CA3AF] hover:text-[#F4F4F5] font-medium whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Website Widgets Section */}
      <section aria-label="Saved websites" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-medium text-[#D1D5DB]">Saved Websites</h3>
          <button
            type="button"
            onClick={() =>
              setNotice(
                'Adding, editing, and persisting custom website widgets in Supabase will be enabled in Stage 2.',
              )
            }
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-blue-400" />
            <span>Add Website</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-8 md:p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center mx-auto text-[#9CA3AF]">
            <Globe className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <p className="text-sm font-medium text-[#F4F4F5]">No saved website widgets yet</p>
            <p className="text-xs leading-relaxed text-[#9CA3AF]">
              Stage 1 establishes the Tabs shell and Supabase schema. Website widget creation,
              favicon fetching, and search integration arrive in Stage 2.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
