import type {
  BrowserProviderAdapter,
  CreateRemoteSessionOptions,
  RemoteSessionInfo,
} from '../types';
import type { BrowserSessionStatus } from '@/types/browsr';

interface BrowserbaseSessionPayload {
  id: string;
  status?: string;
  connectUrl?: string;
  expiresAt?: string;
}

function mapBrowserbaseStatus(status?: string): BrowserSessionStatus {
  const s = (status || '').toUpperCase();
  if (s === 'RUNNING') return 'active';
  if (s === 'TIMED_OUT') return 'expired';
  if (s === 'REQUEST_RELEASE' || s === 'COMPLETED') return 'closed';
  if (s === 'ERROR') return 'error';
  return 'disconnected';
}

export class BrowserbaseProvider implements BrowserProviderAdapter {
  readonly name = 'browserbase';
  readonly supportsPersistentProfiles = true;

  private readonly apiKey: string;
  private readonly projectId: string;
  private readonly baseUrl: string;

  constructor(params: { apiKey: string; projectId: string; endpoint?: string }) {
    this.apiKey = params.apiKey;
    this.projectId = params.projectId;
    this.baseUrl = (params.endpoint || 'https://api.browserbase.com').replace(/\/+$/, '');
  }

  async createProfile(_label: string): Promise<{ providerProfileId: string }> {
    const res = await fetch(`${this.baseUrl}/v1/contexts`, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        'x-bb-api-key': this.apiKey,
      },
      body: JSON.stringify({
        projectId: this.projectId,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Browserbase createProfile failed (${res.status}): ${text.slice(0, 180)}`);
    }

    const data = (await res.json()) as { id: string };
    return { providerProfileId: data.id };
  }

  async createSession(options?: CreateRemoteSessionOptions): Promise<RemoteSessionInfo> {
    const browserSettings: Record<string, unknown> = {};
    if (options?.viewport) {
      browserSettings.viewport = {
        width: options.viewport.width,
        height: options.viewport.height,
      };
    }
    if (options?.providerProfileId) {
      browserSettings.context = {
        id: options.providerProfileId,
        persist: true,
      };
    }

    const sendCreate = async (includeKeepAlive: boolean) => {
      const body: Record<string, unknown> = {
        projectId: this.projectId,
      };
      if (includeKeepAlive) {
        body.keepAlive = true;
      }
      if (options?.timeoutSeconds) {
        body.timeout = options.timeoutSeconds;
      }
      if (Object.keys(browserSettings).length > 0) {
        body.browserSettings = browserSettings;
      }

      return fetch(`${this.baseUrl}/v1/sessions`, {
        method: 'POST',
        signal: AbortSignal.timeout(20000),
        headers: {
          'Content-Type': 'application/json',
          'x-bb-api-key': this.apiKey,
        },
        body: JSON.stringify(body),
      });
    };

    let res = await sendCreate(true);
    if ((res.status === 402 || res.status === 403) && res.statusText !== 'Unauthorized') {
      const firstErr = await res.text().catch(() => '');
      if (firstErr.toLowerCase().includes('keepalive') || firstErr.toLowerCase().includes('plan')) {
        res = await sendCreate(false);
      } else {
        throw new Error(`Browserbase createSession failed (${res.status}): ${firstErr.slice(0, 180)}`);
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Browserbase createSession failed (${res.status}): ${text.slice(0, 180)}`);
    }

    const data = (await res.json()) as BrowserbaseSessionPayload;
    const status = mapBrowserbaseStatus(data.status || 'RUNNING');
    const liveViewUrl = status === 'active' ? await this.getLiveViewUrl(data.id).catch(() => null) : null;

    return {
      provider: this.name,
      providerSessionId: data.id,
      connectUrl:
        data.connectUrl ||
        `wss://connect.browserbase.com?apiKey=${encodeURIComponent(this.apiKey)}&sessionId=${encodeURIComponent(data.id)}`,
      liveViewUrl,
      status,
      expiresAt: data.expiresAt ?? null,
    };
  }

  async getLiveViewUrl(providerSessionId: string): Promise<string | null> {
    const res = await fetch(
      `${this.baseUrl}/v1/sessions/${encodeURIComponent(providerSessionId)}/debug`,
      {
        method: 'GET',
        signal: AbortSignal.timeout(10000),
        headers: {
          'x-bb-api-key': this.apiKey,
        },
      },
    );

    if (!res.ok) return null;
    const debug = (await res.json()) as {
      debuggerFullscreenUrl?: string;
      debuggerUrl?: string;
    };
    const raw = debug.debuggerFullscreenUrl || debug.debuggerUrl;
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      parsed.searchParams.set('navbar', 'false');
      return parsed.toString();
    } catch {
      return raw;
    }
  }

  async getSession(providerSessionId: string): Promise<RemoteSessionInfo> {
    const res = await fetch(
      `${this.baseUrl}/v1/sessions/${encodeURIComponent(providerSessionId)}`,
      {
        method: 'GET',
        signal: AbortSignal.timeout(15000),
        headers: {
          'x-bb-api-key': this.apiKey,
        },
      },
    );

    if (res.status === 404) {
      return {
        provider: this.name,
        providerSessionId,
        connectUrl: null,
        liveViewUrl: null,
        status: 'expired',
        expiresAt: null,
      };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Browserbase getSession failed (${res.status}): ${text.slice(0, 180)}`);
    }

    const data = (await res.json()) as BrowserbaseSessionPayload;
    const status = mapBrowserbaseStatus(data.status);
    const liveViewUrl = status === 'active' ? await this.getLiveViewUrl(data.id).catch(() => null) : null;

    return {
      provider: this.name,
      providerSessionId: data.id,
      connectUrl:
        status === 'active'
          ? data.connectUrl ||
            `wss://connect.browserbase.com?apiKey=${encodeURIComponent(this.apiKey)}&sessionId=${encodeURIComponent(data.id)}`
          : null,
      liveViewUrl,
      status,
      expiresAt: data.expiresAt ?? null,
    };
  }

  async releaseSession(providerSessionId: string): Promise<void> {
    const res = await fetch(
      `${this.baseUrl}/v1/sessions/${encodeURIComponent(providerSessionId)}`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          'x-bb-api-key': this.apiKey,
        },
        body: JSON.stringify({
          projectId: this.projectId,
          status: 'REQUEST_RELEASE',
        }),
      },
    );

    if (!res.ok && res.status !== 404) {
      const text = await res.text().catch(() => '');
      throw new Error(`Browserbase releaseSession failed (${res.status}): ${text.slice(0, 180)}`);
    }
  }
}
