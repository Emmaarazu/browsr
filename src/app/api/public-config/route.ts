import { NextResponse } from 'next/server';
import { getServerConfig, isSupabasePublicConfigured } from '@/server/config/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = getServerConfig();
  return NextResponse.json({
    supabaseConfigured: isSupabasePublicConfigured(),
    supabaseUrl: cfg.supabaseUrl,
    supabaseAnonKey: cfg.supabaseAnonKey,
    providers: {
      ai: {
        provider: 'groq',
        configured: cfg.groqConfigured,
        reasoningModel: cfg.groqModel,
        visionModel: cfg.groqVisionModel,
      },
      browser: {
        provider: cfg.browserProvider || 'unconfigured',
        configured: cfg.browserProviderConfigured,
      },
      search: {
        provider: cfg.searchProvider || 'unconfigured',
        configured: cfg.searchProviderConfigured,
      },
    },
  });
}
