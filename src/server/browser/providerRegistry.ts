import { getServerConfig } from '@/server/config/env';
import type { BrowserProviderAdapter } from './types';
import { BrowserbaseProvider } from './providers/browserbaseProvider';
import { SteelProvider } from './providers/steelProvider';
import { CdpProvider } from './providers/cdpProvider';

export function getBrowserProvider(explicitProvider?: string): BrowserProviderAdapter {
  const cfg = getServerConfig();
  const providerName = (explicitProvider || cfg.browserProvider || '').toLowerCase();
  const apiKey = (process.env.BROWSER_PROVIDER_API_KEY || '').trim();

  if (!providerName) {
    const err = new Error(
      'Remote browser provider is not configured. Set BROWSER_PROVIDER (browserbase, steel, or cdp) and credentials.',
    );
    (err as Error & { code?: string }).code = 'BROWSER_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  if (providerName === 'browserbase') {
    if (!apiKey || !cfg.browserbaseProjectId) {
      const err = new Error(
        'Browserbase requires BROWSER_PROVIDER_API_KEY and BROWSERBASE_PROJECT_ID.',
      );
      (err as Error & { code?: string }).code = 'BROWSER_PROVIDER_NOT_CONFIGURED';
      throw err;
    }
    return new BrowserbaseProvider({
      apiKey,
      projectId: cfg.browserbaseProjectId,
      endpoint: cfg.browserProviderEndpoint || undefined,
    });
  }

  if (providerName === 'steel') {
    if (!apiKey && !cfg.browserProviderEndpoint) {
      const err = new Error(
        'Steel requires BROWSER_PROVIDER_API_KEY (for Steel Cloud) or BROWSER_PROVIDER_ENDPOINT (for self-hosted Steel).',
      );
      (err as Error & { code?: string }).code = 'BROWSER_PROVIDER_NOT_CONFIGURED';
      throw err;
    }
    return new SteelProvider({
      apiKey,
      endpoint: cfg.browserProviderEndpoint || undefined,
    });
  }

  if (providerName === 'cdp') {
    if (!cfg.browserProviderEndpoint) {
      const err = new Error('CDP provider requires BROWSER_PROVIDER_ENDPOINT (ws:// or http://).');
      (err as Error & { code?: string }).code = 'BROWSER_PROVIDER_NOT_CONFIGURED';
      throw err;
    }
    return new CdpProvider({
      endpoint: cfg.browserProviderEndpoint,
    });
  }

  const err = new Error(
    `Unsupported BROWSER_PROVIDER "${providerName}". Supported values: browserbase, steel, cdp.`,
  );
  (err as Error & { code?: string }).code = 'BROWSER_PROVIDER_NOT_CONFIGURED';
  throw err;
}
