import { Router } from 'express';
import { getServerConfig, isSupabasePublicConfigured } from '../config/env.js';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'browsr',
    stage: 1,
    timestamp: new Date().toISOString(),
  });
});

publicRouter.get('/public-config', (_req, res) => {
  const cfg = getServerConfig();
  res.json({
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
});
