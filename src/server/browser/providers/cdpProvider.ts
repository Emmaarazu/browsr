import crypto from 'node:crypto';
import type {
  BrowserProviderAdapter,
  CreateRemoteSessionOptions,
  RemoteSessionInfo,
} from '../types';

export class CdpProvider implements BrowserProviderAdapter {
  readonly name = 'cdp';
  readonly supportsPersistentProfiles = false;

  private readonly endpoint: string;

  constructor(params: { endpoint: string }) {
    this.endpoint = params.endpoint;
  }

  async createSession(_options?: CreateRemoteSessionOptions): Promise<RemoteSessionInfo> {
    return {
      provider: this.name,
      providerSessionId: `cdp-${crypto.randomUUID()}`,
      connectUrl: this.endpoint,
      status: 'active',
      expiresAt: null,
    };
  }

  async getSession(providerSessionId: string): Promise<RemoteSessionInfo> {
    return {
      provider: this.name,
      providerSessionId,
      connectUrl: this.endpoint,
      status: 'active',
      expiresAt: null,
    };
  }

  async releaseSession(_providerSessionId: string): Promise<void> {
    // Persistent worker endpoint stays available; session record marked closed in DB.
  }
}
