import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { BrowserScreenshotRecord } from '@/types/browsr';

export async function saveAndSignScreenshot(params: {
  supabase: SupabaseClient;
  userId: string;
  sessionId: string;
  pageUrl: string;
  buffer: Buffer;
  conversationId?: string | null;
  messageId?: string | null;
}): Promise<BrowserScreenshotRecord> {
  const storagePath = `${params.userId}/${params.sessionId}/${Date.now()}-${crypto.randomUUID()}.png`;

  const { error: uploadError } = await params.supabase.storage
    .from('screenshots')
    .upload(storagePath, new Uint8Array(params.buffer), {
      contentType: 'image/png',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to store screenshot: ${uploadError.message}`);
  }

  const { data: inserted, error: dbError } = await params.supabase
    .from('screenshots')
    .insert({
      session_id: params.sessionId,
      conversation_id: params.conversationId ?? null,
      message_id: params.messageId ?? null,
      storage_path: storagePath,
      page_url: params.pageUrl || 'about:blank',
    })
    .select('id, session_id, page_url, storage_path, created_at')
    .single();

  if (dbError || !inserted) {
    throw new Error(`Failed to record screenshot metadata: ${dbError?.message || 'unknown error'}`);
  }

  const { data: signed } = await params.supabase.storage
    .from('screenshots')
    .createSignedUrl(storagePath, 3600);

  return {
    id: inserted.id,
    session_id: inserted.session_id,
    page_url: inserted.page_url,
    storage_path: inserted.storage_path,
    signed_url: signed?.signedUrl ?? null,
    created_at: inserted.created_at,
  };
}

export async function listSignedScreenshots(params: {
  supabase: SupabaseClient;
  sessionId: string;
  limit?: number;
}): Promise<BrowserScreenshotRecord[]> {
  const { data, error } = await params.supabase
    .from('screenshots')
    .select('id, session_id, page_url, storage_path, created_at')
    .eq('session_id', params.sessionId)
    .order('created_at', { ascending: false })
    .limit(params.limit ?? 12);

  if (error || !data || data.length === 0) {
    return [];
  }

  const paths = data.map((row) => row.storage_path);
  const { data: signedList } = await params.supabase.storage
    .from('screenshots')
    .createSignedUrls(paths, 3600);

  const signedMap = new Map<string, string | null>();
  for (const item of signedList ?? []) {
    if (item.path) {
      signedMap.set(item.path, item.signedUrl ?? null);
    }
  }

  return data.map((row) => ({
    id: row.id,
    session_id: row.session_id,
    page_url: row.page_url,
    storage_path: row.storage_path,
    signed_url: signedMap.get(row.storage_path) ?? null,
    created_at: row.created_at,
  }));
}
