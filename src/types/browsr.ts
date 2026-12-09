export interface ProviderConfigSummary {
  ai: {
    provider: string;
    configured: boolean;
    reasoningModel: string;
    visionModel: string;
  };
  browser: {
    provider: string;
    configured: boolean;
  };
  search: {
    provider: string;
    configured: boolean;
  };
}

export interface PublicConfig {
  supabaseConfigured: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  providers: ProviderConfigSummary;
}

export interface UserProfile {
  id: string;
  email: string;
  created_at: string;
}

export type ExecutionMode = 'assisted' | 'task' | 'autonomous';
