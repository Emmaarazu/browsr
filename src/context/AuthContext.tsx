'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { ProviderConfigSummary, PublicConfig, UserProfile } from '@/types/browsr';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  accessToken: string | null;
  loading: boolean;
  configLoading: boolean;
  supabaseConfigured: boolean;
  providers: ProviderConfigSummary | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshConfig: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const res = await fetch('/api/public-config');
      if (!res.ok) {
        throw new Error('Failed to load application configuration');
      }
      const data: PublicConfig = await res.json();
      setConfig(data);

      if (data.supabaseConfigured && data.supabaseUrl && data.supabaseAnonKey) {
        const client = createClient(data.supabaseUrl, data.supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        setSupabase(client);
      } else {
        setSupabase(null);
        setLoading(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach Browsr API');
      setLoading(false);
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const fetchServerProfile = useCallback(async (accessToken: string) => {
    try {
      const res = await fetch('/api/profile', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (res.ok) {
        const json = await res.json();
        setProfile(json.profile ?? null);
      }
    } catch {
      // Non-fatal during initial session hydration
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    setLoading(true);

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(error.message);
        }
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
        if (data.session?.access_token) {
          void fetchServerProfile(data.session.access_token);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      if (nextSession?.access_token) {
        void fetchServerProfile(nextSession.access_token);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchServerProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        return { error: 'Supabase authentication is not configured yet.' };
      }
      setAuthError(null);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(error.message);
        return { error: error.message };
      }
      return { error: null };
    },
    [supabase],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      if (!supabase) {
        return { error: 'Supabase authentication is not configured yet.', needsConfirmation: false };
      }
      setAuthError(null);
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setAuthError(error.message);
        return { error: error.message, needsConfirmation: false };
      }
      const needsConfirmation = Boolean(data.user && !data.session);
      return { error: null, needsConfirmation };
    },
    [supabase],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, [supabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      session,
      accessToken: session?.access_token ?? null,
      loading,
      configLoading,
      supabaseConfigured: Boolean(config?.supabaseConfigured),
      providers: config?.providers ?? null,
      authError,
      signIn,
      signUp,
      signOut,
      refreshConfig: loadConfig,
    }),
    [
      user,
      profile,
      session,
      loading,
      configLoading,
      config,
      authError,
      signIn,
      signUp,
      signOut,
      loadConfig,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
