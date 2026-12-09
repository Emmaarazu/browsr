import 'dotenv/config';

export interface ServerConfig {
  port: number;
  host: string;
  isProduction: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  groqModel: string;
  groqVisionModel: string;
  groqConfigured: boolean;
  browserProvider: string;
  browserProviderConfigured: boolean;
  searchProvider: string;
  searchProviderConfigured: boolean;
}

export function getServerConfig(): ServerConfig {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    '';

  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';

  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  return {
    port: Number(process.env.PORT) || 3000,
    host: '0.0.0.0',
    isProduction: process.env.NODE_ENV === 'production',
    supabaseUrl: supabaseUrl.trim(),
    supabaseAnonKey: supabaseAnonKey.trim(),
    supabaseServiceRoleKey: supabaseServiceRoleKey.trim(),
    groqModel: (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
    groqVisionModel: (process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b').trim(),
    groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    browserProvider: (process.env.BROWSER_PROVIDER || '').trim(),
    browserProviderConfigured: Boolean(
      process.env.BROWSER_PROVIDER?.trim() &&
        (process.env.BROWSER_PROVIDER_API_KEY?.trim() ||
          process.env.BROWSER_PROVIDER_ENDPOINT?.trim()),
    ),
    searchProvider: (process.env.SEARCH_PROVIDER || '').trim(),
    searchProviderConfigured: Boolean(
      process.env.SEARCH_PROVIDER?.trim() && process.env.SEARCH_PROVIDER_API_KEY?.trim(),
    ),
  };
}

export function isSupabasePublicConfigured(): boolean {
  const cfg = getServerConfig();
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}
