import type {
  BrowserProviderAdapter,
  CreateRemoteSessionOptions,
  RemoteSessionInfo,
} from '../types';
import type { BrowserSessionStatus } from '@/types/browsr';

interface SteelSessionPayload {
  id: string;
  status?: string;
  websocketUrl?: string;
  debugUrl?: string;
  sessionViewerUrl?: string;
  timeout?: number;
  createdAt?: string;
}

function mapSteelStatus(status?: string): BrowserSessionStatus {
  const s = (status || '').toLowerCase();
  if (s === 'live' || s === 'active' || s === 'running') return 'active';
  if (s === 'released' || s === 'closed') return 'closed';
  if (s === 'timeout' || s === 'expired') return 'expired';
  if (s === 'failed' || s === 'error') return 'error';
  return 'disconnected';
}

export class SteelProvider implements BrowserProviderAdapter {
  readonly name = 'steel';
  readonly supportsPersistentProfiles = false;

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(params: { apiKey: string; endpoint?: string }) {
    this.apiKey = params.apiKey;
    this.baseUrl = (params.endpoint || 'https://api.steel.dev').replace(/\/+$/, '');
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      h['steel-api-key'] = this.apiKey;
    }
    return h;
  }

  private buildLiveViewUrl(payload: SteelSessionPayload): string | null {
    const raw = payload.debugUrl || payload.sessionViewerUrl;
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      parsed.searchParams.set('interactive', 'true');
      parsed.searchParams.set('showControls', 'false');
      return parsed.toString();
    } catch {
      return raw;
    }
  }

  private buildConnectUrl(websocketUrl: string | undefined, sessionId: string): string {
    const raw =
      websocketUrl ||
      `${this.baseUrl.replace(/^http/i, 'ws')}/v1/sessions/${encodeURIComponent(sessionId)}/ws`;

    if (!this.apiKey) return raw;
    if (raw.includes('apiKey=')) return raw;
    return `${raw}${raw.includes('?') ? '&' : '?'}apiKey=${encodeURIComponent(this.apiKey)}`;
  }

  async createSession(options?: CreateRemoteSessionOptions): Promise<RemoteSessionInfo> {
    const timeoutMs = (options?.timeoutSeconds ?? 600) * 1000;
    const body: Record<string, unknown> = {
      timeout: timeoutMs,
    };
    if (options?.viewport) {
      body.dimensions = {
        width: options.viewport.width,
        height: options.viewport.height,
      };
    }

    const res = await fetch(`${this.baseUrl}/v1/sessions`, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: this.headers(),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Steel createSession failed (${res.status}): ${text.slice(0, 180)}`);
    }

    const data = (await res.json()) as SteelSessionPayload;
    const expiresAt = new Date(Date.now() + (data.timeout ?? timeoutMs)).toISOString();

    return {
      provider: this.name,
      providerSessionId: data.id,
      connectUrl: this.buildConnectUrl(data.websocketUrl, data.id),
      liveViewUrl: this.buildLiveViewUrl(data),
      status: mapSteelStatus(data.status || 'live'),
      expiresAt,
    };
  }

  async getLiveViewUrl(providerSessionId: string): Promise<string | null> {
    const info = await this.getSession(providerSessionId);
    return info.liveViewUrl ?? null;
  }

  async getSession(providerSessionId: string): Promise<RemoteSessionInfo> {
    const res = await fetch(
      `${this.baseUrl}/v1/sessions/${encodeURIComponent(providerSessionId)}`,
      {
        method: 'GET',
        signal: AbortSignal.timeout(15000),
        headers: this.headers(),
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
      throw new Error(`Steel getSession failed (${res.status}): ${text.slice(0, 180)}`);
    }

    const data = (await res.json()) as SteelSessionPayload;
    const status = mapSteelStatus(data.status);

    return {
      provider: this.name,
      providerSessionId: data.id,
      connectUrl: status === 'active' ? this.buildConnectUrl(data.websocketUrl, data.id) : null,
      liveViewUrl: status === 'active' ? this.buildLiveViewUrl(data) : null,
      status,
      expiresAt: null,
    };
  }

  async releaseSession(providerSessionId: string): Promise<void> {
    const res = await fetch(
      `${this.baseUrl}/v1/sessions/${encodeURIComponent(providerSessionId)}/release`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: this.headers(),
      },
    );

    if (!res.ok && res.status !== 404) {
      const text = await res.text().catch(() => '');
      throw new Error(`Steel releaseSession failed (${res.status}): ${text.slice(0, 180)}`);
    }
  }
}
