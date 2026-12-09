import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BrowserActionRecord,
  BrowserScreenshotRecord,
  BrowserSessionRecord,
  BrowserTabRecord,
} from '@/types/browsr';
import { getBrowserProvider } from './providerRegistry';
import type { BrowserOperation, CapturedTabState } from './playwrightWorker';
import { listSignedScreenshots, saveAndSignScreenshot } from './screenshotManager';

// Per-session mutex map preventing conflicting concurrent CDP commands on one session
const sessionLocks = new Map<string, Promise<unknown>>();

export async function withSessionLock<T>(sessionId: string, task: () => Promise<T>): Promise<T> {
  const previous = sessionLocks.get(sessionId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  sessionLocks.set(sessionId, chained);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (sessionLocks.get(sessionId) === chained) {
      sessionLocks.delete(sessionId);
    }
  }
}

export async function syncBrowserTabsToDb(
  supabase: SupabaseClient,
  sessionId: string,
  tabs: CapturedTabState[],
): Promise<BrowserTabRecord[]> {
  await supabase.from('browser_tabs').delete().eq('session_id', sessionId);

  if (tabs.length === 0) return [];

  const rowsToInsert = tabs.map((t) => ({
    session_id: sessionId,
    tab_reference: t.tabReference,
    url: t.url || 'about:blank',
    title: t.title || 'New Tab',
  }));

  const { data, error } = await supabase
    .from('browser_tabs')
    .insert(rowsToInsert)
    .select('id, session_id, tab_reference, url, title');

  if (error || !data) {
    return tabs.map((t, idx) => ({
      id: `tab-${idx}`,
      session_id: sessionId,
      tab_reference: t.tabReference,
      url: t.url,
      title: t.title,
      is_active: t.isActive,
    }));
  }

  const activeSet = new Set(tabs.filter((t) => t.isActive).map((t) => t.tabReference));
  return data.map((row) => ({
    ...row,
    is_active: activeSet.has(row.tab_reference),
  }));
}

export async function getOwnedSession(
  supabase: SupabaseClient,
  userId: string,
  sessionId?: string | null,
): Promise<BrowserSessionRecord | null> {
  let query = supabase
    .from('browser_sessions')
    .select(
      'id, user_id, conversation_id, profile_id, provider, provider_session_id, status, current_url, created_at, updated_at, expires_at',
    )
    .eq('user_id', userId);

  if (sessionId) {
    query = query.eq('id', sessionId);
  } else {
    query = query.eq('status', 'active').order('updated_at', { ascending: false }).limit(1);
  }

  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  return data as BrowserSessionRecord;
}

export async function ensureLiveConnectUrl(
  supabase: SupabaseClient,
  session: BrowserSessionRecord,
): Promise<{ connectUrl: string; liveViewUrl: string | null; session: BrowserSessionRecord }> {
  if (session.status !== 'active' && session.status !== 'creating') {
    const err = new Error(`Browser session is ${session.status}. Start a new session to continue.`);
    (err as Error & { code?: string }).code =
      session.status === 'expired' ? 'SESSION_EXPIRED' : 'SESSION_INACTIVE';
    throw err;
  }

  const provider = getBrowserProvider(session.provider);
  const remote = await provider.getSession(session.provider_session_id);

  if (remote.status !== 'active' || !remote.connectUrl) {
    const nextStatus = remote.status === 'active' ? 'disconnected' : remote.status;
    await supabase
      .from('browser_sessions')
      .update({ status: nextStatus })
      .eq('id', session.id);

    const err = new Error(
      `Remote browser session is ${nextStatus}. Please create a new browser session.`,
    );
    (err as Error & { code?: string }).code =
      nextStatus === 'expired' ? 'SESSION_EXPIRED' : 'SESSION_DISCONNECTED';
    throw err;
  }

  return {
    connectUrl: remote.connectUrl,
    liveViewUrl: remote.liveViewUrl ?? null,
    session,
  };
}

export async function attachSessionToConversation(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  conversationId: string,
): Promise<void> {
  await supabase
    .from('browser_sessions')
    .update({ conversation_id: conversationId })
    .eq('id', sessionId)
    .eq('user_id', userId);
}

export async function getConversationBrowserSession(
  supabase: SupabaseClient,
  userId: string,
  conversationId: string,
): Promise<BrowserSessionRecord | null> {
  const { data } = await supabase
    .from('browser_sessions')
    .select(
      'id, user_id, conversation_id, profile_id, provider, provider_session_id, status, current_url, created_at, updated_at, expires_at',
    )
    .eq('user_id', userId)
    .eq('conversation_id', conversationId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as BrowserSessionRecord) ?? null;
}

export async function createOrReuseBrowserSession(params: {
  supabase: SupabaseClient;
  userId: string;
  userEmail: string;
  conversationId?: string | null;
  initialUrl?: string;
  viewport?: { width: number; height: number };
  usePersistentProfile?: boolean;
}): Promise<{
  session: BrowserSessionRecord;
  liveViewUrl: string | null;
  tabs: BrowserTabRecord[];
  screenshots: BrowserScreenshotRecord[];
  actions: BrowserActionRecord[];
}> {
  await params.supabase
    .from('profiles')
    .upsert({ id: params.userId, email: params.userEmail }, { onConflict: 'id' });

  const provider = getBrowserProvider();

  let dbProfileId: string | null = null;
  let providerProfileId: string | null = null;

  if (params.usePersistentProfile && provider.supportsPersistentProfiles && provider.createProfile) {
    const { data: existingProfile } = await params.supabase
      .from('browser_profiles')
      .select('id, provider_profile_id')
      .eq('user_id', params.userId)
      .eq('provider', provider.name)
      .limit(1)
      .maybeSingle();

    if (existingProfile) {
      dbProfileId = existingProfile.id;
      providerProfileId = existingProfile.provider_profile_id;
    } else {
      const created = await provider.createProfile(params.userId);
      providerProfileId = created.providerProfileId;
      const { data: insertedProfile } = await params.supabase
        .from('browser_profiles')
        .insert({
          user_id: params.userId,
          provider: provider.name,
          provider_profile_id: providerProfileId,
        })
        .select('id')
        .single();
      dbProfileId = insertedProfile?.id ?? null;
    }
  }

  const remote = await provider.createSession({
    viewport: params.viewport ?? { width: 1280, height: 800 },
    providerProfileId,
  });

  const { data: insertedSession, error: insertError } = await params.supabase
    .from('browser_sessions')
    .insert({
      user_id: params.userId,
      conversation_id: params.conversationId ?? null,
      profile_id: dbProfileId,
      provider: remote.provider,
      provider_session_id: remote.providerSessionId,
      status: remote.status,
      current_url: params.initialUrl || 'about:blank',
      expires_at: remote.expiresAt,
    })
    .select(
      'id, user_id, conversation_id, profile_id, provider, provider_session_id, status, current_url, created_at, updated_at, expires_at',
    )
    .single();

  if (insertError || !insertedSession) {
    await provider.releaseSession(remote.providerSessionId).catch(() => {});
    throw new Error(`Failed to persist browser session: ${insertError?.message || 'unknown'}`);
  }

  const session = insertedSession as BrowserSessionRecord;

  const tabs = await syncBrowserTabsToDb(params.supabase, session.id, [
    {
      tabReference: '0',
      url: 'about:blank',
      title: 'New Tab',
      isActive: true,
    },
  ]);

  const { data: actionRow } = await params.supabase
    .from('browser_actions')
    .insert({
      session_id: session.id,
      action_name: 'create_session',
      action_arguments: {},
      execution_status: 'succeeded',
      result_summary: `Created remote ${remote.provider} session`,
    })
    .select(
      'id, session_id, action_name, action_arguments, execution_status, result_summary, error_message, created_at',
    )
    .single();

  return {
    session,
    liveViewUrl: remote.liveViewUrl ?? null,
    tabs,
    screenshots: [],
    actions: actionRow ? [actionRow as BrowserActionRecord] : [],
  };
}

export async function executeSessionControl(params: {
  supabase: SupabaseClient;
  userId: string;
  sessionId: string;
  actionName: string;
  actionArgs?: Record<string, unknown>;
  operation: BrowserOperation;
}): Promise<{
  session: BrowserSessionRecord;
  liveViewUrl: string | null;
  tabs: BrowserTabRecord[];
  screenshot: BrowserScreenshotRecord;
  action: BrowserActionRecord | null;
}> {
  return withSessionLock(params.sessionId, async () => {
    const session = await getOwnedSession(params.supabase, params.userId, params.sessionId);
    if (!session) {
      const err = new Error('Browser session not found');
      (err as Error & { code?: string }).code = 'SESSION_NOT_FOUND';
      throw err;
    }

    const { connectUrl, liveViewUrl } = await ensureLiveConnectUrl(params.supabase, session);

    try {
      const { runPlaywrightSessionOperation } = await import('./playwrightWorker');
      const opResult = await runPlaywrightSessionOperation({
        connectUrl,
        operation: params.operation,
      });

      await params.supabase
        .from('browser_sessions')
        .update({ current_url: opResult.url, status: 'active' })
        .eq('id', session.id);

      session.current_url = opResult.url;
      session.status = 'active';

      const tabs = await syncBrowserTabsToDb(params.supabase, session.id, opResult.tabs);
      const screenshot = await saveAndSignScreenshot({
        supabase: params.supabase,
        userId: params.userId,
        sessionId: session.id,
        pageUrl: opResult.url,
        buffer: opResult.screenshotBuffer,
      });

      const { data: actionRow } = await params.supabase
        .from('browser_actions')
        .insert({
          session_id: session.id,
          action_name: params.actionName,
          action_arguments: params.actionArgs ?? {},
          execution_status: 'succeeded',
          result_summary: opResult.summary,
        })
        .select(
          'id, session_id, action_name, action_arguments, execution_status, result_summary, error_message, created_at',
        )
        .single();

      return {
        session,
        liveViewUrl,
        tabs,
        screenshot,
        action: (actionRow as BrowserActionRecord) ?? null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Browser operation failed';
      await params.supabase.from('browser_actions').insert({
        session_id: session.id,
        action_name: params.actionName,
        action_arguments: params.actionArgs ?? {},
        execution_status: 'failed',
        error_message: message,
      });
      throw err;
    }
  });
}

export async function getSessionHydrationState(params: {
  supabase: SupabaseClient;
  userId: string;
  sessionId?: string | null;
}): Promise<{
  session: BrowserSessionRecord | null;
  liveViewUrl: string | null;
  tabs: BrowserTabRecord[];
  screenshots: BrowserScreenshotRecord[];
  actions: BrowserActionRecord[];
}> {
  const session = await getOwnedSession(params.supabase, params.userId, params.sessionId);
  if (!session) {
    return { session: null, liveViewUrl: null, tabs: [], screenshots: [], actions: [] };
  }

  let liveViewUrl: string | null = null;

  if (session.status === 'active') {
    try {
      const provider = getBrowserProvider(session.provider);
      const remote = await provider.getSession(session.provider_session_id);
      if (remote.status !== 'active') {
        const nextStatus = remote.status;
        await params.supabase
          .from('browser_sessions')
          .update({ status: nextStatus })
          .eq('id', session.id);
        session.status = nextStatus;
      } else {
        liveViewUrl = remote.liveViewUrl ?? null;
      }
    } catch {
      // If provider temporarily unreachable, keep DB record status without crashing hydration
    }
  }

  const [{ data: tabsData }, screenshots, { data: actionsData }] = await Promise.all([
    params.supabase
      .from('browser_tabs')
      .select('id, session_id, tab_reference, url, title')
      .eq('session_id', session.id)
      .order('tab_reference', { ascending: true }),
    listSignedScreenshots({ supabase: params.supabase, sessionId: session.id, limit: 12 }),
    params.supabase
      .from('browser_actions')
      .select(
        'id, session_id, action_name, action_arguments, execution_status, result_summary, error_message, created_at',
      )
      .eq('session_id', session.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  return {
    session,
    liveViewUrl,
    tabs: (tabsData as BrowserTabRecord[]) ?? [],
    screenshots,
    actions: (actionsData as BrowserActionRecord[]) ?? [],
  };
}
