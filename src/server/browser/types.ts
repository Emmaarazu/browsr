import type { BrowserSessionStatus } from '@/types/browsr';

export interface RemoteSessionInfo {
  provider: string;
  providerSessionId: string;
  connectUrl: string | null;
  liveViewUrl?: string | null;
  status: BrowserSessionStatus;
  expiresAt: string | null;
}

export interface CreateRemoteSessionOptions {
  viewport?: { width: number; height: number };
  providerProfileId?: string | null;
  timeoutSeconds?: number;
}

export interface BrowserProviderAdapter {
  readonly name: string;
  readonly supportsPersistentProfiles: boolean;
  createSession(options?: CreateRemoteSessionOptions): Promise<RemoteSessionInfo>;
  getSession(providerSessionId: string): Promise<RemoteSessionInfo>;
  releaseSession(providerSessionId: string): Promise<void>;
  getLiveViewUrl?(providerSessionId: string): Promise<string | null>;
  createProfile?(label: string): Promise<{ providerProfileId: string }>;
}
