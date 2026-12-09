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

export interface WebsiteWidget {
  id: string;
  user_id: string;
  title: string;
  url: string;
  favicon_url: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  faviconUrl: string | null;
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  provider: string;
  created_at: string;
}

export interface SearchAssistantMessage {
  role: 'user' | 'assistant';
  content: string;
  inspectedUrl?: string;
}
