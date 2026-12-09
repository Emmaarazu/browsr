'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AuthPage() {
  const { user, supabaseConfigured, configLoading, signIn, signUp } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      router.replace('/tabs');
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await signIn(email.trim(), password);
        if (error) {
          setErrorMsg(error);
        } else {
          router.replace('/tabs');
        }
      } else {
        const { error, needsConfirmation } = await signUp(email.trim(), password);
        if (error) {
          setErrorMsg(error);
        } else if (needsConfirmation) {
          setStatusMsg('Account created. Check your email to confirm your address before signing in.');
        } else {
          router.replace('/tabs');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 md:py-16">
      <div className="rounded-2xl bg-[#111318] border border-white/[0.08] p-6 md:p-8 space-y-6">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-[#F4F4F5]">
            {mode === 'signin' ? 'Sign in to Browsr' : 'Create a Browsr account'}
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Authenticate with Supabase to isolate your saved websites, conversations, and browser
            sessions.
          </p>
        </div>

        {!configLoading && !supabaseConfigured && (
          <div className="rounded-xl bg-[#171A21] border border-amber-500/30 p-4 space-y-1.5 text-xs text-[#D1D5DB]">
            <p className="font-medium text-amber-300">Supabase is not configured</p>
            <p className="text-[#9CA3AF] leading-relaxed">
              Add <code className="font-mono text-[#F4F4F5]">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
              <code className="font-mono text-[#F4F4F5]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
              <code className="font-mono text-[#F4F4F5]">SUPABASE_SERVICE_ROLE_KEY</code> to your
              environment variables, and run{' '}
              <code className="font-mono text-[#F4F4F5]">supabase/migrations/001_initial_schema.sql</code>.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090A0D] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className={`h-9 rounded-lg text-xs font-medium transition-colors ${
              mode === 'signin' ? 'bg-[#171A21] text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className={`h-9 rounded-lg text-xs font-medium transition-colors ${
              mode === 'signup' ? 'bg-[#171A21] text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#D1D5DB]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#D1D5DB]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-11 px-3.5 rounded-xl bg-[#090A0D] border border-white/[0.08] text-sm text-[#F4F4F5] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500/70 transition-colors"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-red-400">
              {errorMsg}
            </p>
          )}

          {statusMsg && (
            <p role="status" className="text-xs text-blue-300">
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !supabaseConfigured}
            className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
          >
            {submitting
              ? mode === 'signin'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'signin'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
