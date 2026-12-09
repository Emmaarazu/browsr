'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function SettingsPage() {
  const { user, profile, supabaseConfigured, providers, signOut } = useAuth();
  const [viewportPreset, setViewportPreset] = useState<'desktop' | 'mobile'>('desktop');
  const [signingOut, setSigningOut] = useState(false);

  const userInitial = user?.email ? user.email.charAt(0).toUpperCase() : null;
  const displayName = user?.email ? user.email.split('@')[0] : 'Guest';

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/tabs"
          aria-label="Back to Tabs"
          className="h-10 w-10 rounded-xl bg-[#111318] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF] hover:text-[#F4F4F5] transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            Account &amp; Settings
          </h2>
          <p className="text-xs sm:text-sm text-[#9CA3AF]">
            Profile card, AI models, remote browser configuration, and safety controls.
          </p>
        </div>
      </div>

      {/* Email / Name Card */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full bg-blue-400 flex items-center justify-center text-base font-bold text-[#090A0D] shrink-0">
            {userInitial ?? <UserIcon className="w-5 h-5 text-[#090A0D]" />}
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-semibold text-[#F4F4F5] truncate">{displayName}</p>
            <p className="text-xs text-[#9CA3AF] truncate">
              {user ? user.email : 'Not signed in'}
            </p>
            <p className="text-[11px] text-[#6B7280] font-mono truncate">
              {user
                ? `ID: ${profile?.id ?? user.id}`
                : supabaseConfigured
                  ? 'Sign in to sync tabs, history, and sessions'
                  : 'Supabase environment variables not configured'}
            </p>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="h-10 px-4 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        ) : (
          <Link
            href="/auth"
            className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            Sign in
          </Link>
        )}
      </section>

      {/* AI Configuration */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">AI Configuration</h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Server-side model provider status. API credentials are never exposed to the browser.
          </p>
        </div>
        <div className="px-5 py-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9CA3AF]">Provider</span>
            <span className="text-[#F4F4F5] font-medium">
              Groq · {providers?.ai.configured ? 'Configured' : 'API key missing'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9CA3AF]">Reasoning model</span>
            <span className="text-xs font-mono text-[#F4F4F5]">
              {providers?.ai.reasoningModel ?? 'openai/gpt-oss-120b'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9CA3AF]">Vision model</span>
            <span className="text-xs font-mono text-[#F4F4F5]">
              {providers?.ai.visionModel ?? 'qwen/qwen3.8-27b'}
            </span>
          </div>
        </div>
      </section>

      {/* Browser Configuration */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Browser Configuration</h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Remote Chromium provider and default viewport dimensions.
          </p>
        </div>
        <div className="px-5 py-4 space-y-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9CA3AF]">Provider status</span>
            <span className="text-[#F4F4F5] font-medium">
              {providers?.browser.configured
                ? `${providers.browser.provider} · Configured`
                : 'Not configured (Stage 3)'}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-[#9CA3AF]">Default viewport</span>
            <div className="inline-flex items-center p-1 rounded-xl bg-[#090A0D] border border-white/[0.08] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewportPreset('desktop')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                  viewportPreset === 'desktop'
                    ? 'bg-[#171A21] text-[#F4F4F5]'
                    : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                }`}
              >
                1280 × 800
              </button>
              <button
                type="button"
                onClick={() => setViewportPreset('mobile')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                  viewportPreset === 'mobile'
                    ? 'bg-[#171A21] text-[#F4F4F5]'
                    : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                }`}
              >
                390 × 844
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#9CA3AF]">Search integration</span>
            <span className="text-[#F4F4F5] font-medium">
              {providers?.search.configured
                ? `${providers.search.provider} · Configured`
                : 'Not configured (Stage 2)'}
            </span>
          </div>
        </div>
      </section>

      {/* Privacy and Permissions */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Privacy and Permissions</h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Human-in-the-loop supervision and network destination safeguards.
          </p>
        </div>
        <div className="px-5 py-4 space-y-2.5 text-xs leading-relaxed text-[#9CA3AF]">
          <p>
            Read and navigation operations run automatically in Assisted mode. Consequential
            actions—purchases, sending messages, submitting forms, or account modifications—require
            explicit user approval.
          </p>
          <p>
            Internal network targets, loopback hosts, private IP ranges, and cloud metadata
            endpoints are blocked at the server boundary.
          </p>
        </div>
      </section>

      {/* Storage */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Storage</h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Private screenshot storage and session artifact retention.
          </p>
        </div>
        <div className="px-5 py-4 text-xs leading-relaxed text-[#9CA3AF]">
          <p>
            Browser screenshots are stored in a private Supabase Storage bucket scoped to your user
            account via Row Level Security and served only through authenticated requests.
          </p>
        </div>
      </section>

      {/* About */}
      <section className="rounded-2xl bg-[#111318] border border-white/[0.08] divide-y divide-white/[0.06]">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">About</h3>
        </div>
        <div className="px-5 py-4 space-y-2 text-xs text-[#9CA3AF]">
          <div className="flex items-center justify-between gap-4">
            <span>Version</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">0.1.0 (Stage 1)</span>
          </div>
          <p className="leading-relaxed pt-1">
            The user directs. The AI understands. Playwright operates. The browser executes. The
            user observes.
          </p>
        </div>
      </section>
    </div>
  );
}
