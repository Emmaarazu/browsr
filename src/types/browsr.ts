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

export type BrowserSessionStatus =
  | 'creating'
  | 'active'
  | 'disconnected'
  | 'expired'
  | 'closed'
  | 'error';

export interface BrowserSessionRecord {
  id: string;
  user_id: string;
  conversation_id: string | null;
  profile_id: string | null;
  provider: string;
  provider_session_id: string;
  status: BrowserSessionStatus;
  current_url: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
}

export interface BrowserTabRecord {
  id: string;
  session_id: string;
  tab_reference: string;
  url: string;
  title: string;
  is_active?: boolean;
}

export interface BrowserScreenshotRecord {
  id: string;
  session_id: string;
  page_url: string;
  storage_path: string;
  signed_url: string | null;
  created_at: string;
}

export interface BrowserActionRecord {
  id: string;
  session_id: string;
  conversation_id?: string | null;
  message_id?: string | null;
  action_name: string;
  action_arguments: Record<string, unknown>;
  execution_status: 'pending' | 'awaiting_approval' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  result_summary: string | null;
  error_message: string | null;
  created_at: string;
}

export type AgentRunStatus =
  | 'idle'
  | 'interpreting'
  | 'planning'
  | 'executing'
  | 'verifying'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'paused';

export interface ConversationRecord {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';

export type MessageType =
  | 'text'
  | 'status'
  | 'action_summary'
  | 'screenshot'
  | 'clarification'
  | 'approval_request'
  | 'error';

export interface MessageRecord {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  message_type: MessageType;
  created_at: string;
}

export interface AgentStepSummary {
  step: number;
  toolName: string;
  args: Record<string, unknown>;
  status: 'succeeded' | 'failed' | 'awaiting_approval';
  summary: string;
  url?: string;
}

