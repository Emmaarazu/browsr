import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { assertSafePublicUrl, isBlockedIpAddress } from '@/server/security/urlGuard';
import net from 'node:net';

export interface CapturedTabState {
  tabReference: string;
  url: string;
  title: string;
  isActive: boolean;
}

export interface BrowserOperationResult {
  url: string;
  title: string;
  screenshotBuffer: Buffer;
  tabs: CapturedTabState[];
  summary: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
]);

function isSyncBlockedUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'about:' || parsed.protocol === 'data:' || parsed.protocol === 'blob:') {
      return false;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return true;
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      BLOCKED_HOSTNAMES.has(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return true;
    }
    if (net.isIP(host) !== 0 && isBlockedIpAddress(host)) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function collectTabsState(context: BrowserContext, activePage: Page): Promise<CapturedTabState[]> {
  const pages = context.pages();
  const tabs: CapturedTabState[] = [];
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    let title = 'New Tab';
    try {
      title = (await p.title()) || 'Untitled';
    } catch {
      title = 'Untitled';
    }
    tabs.push({
      tabReference: String(i),
      url: p.url() || 'about:blank',
      title: title.slice(0, 120),
      isActive: p === activePage,
    });
  }
  return tabs;
}

async function resolveActivePage(context: BrowserContext, tabReference?: string): Promise<Page> {
  let pages = context.pages();
  if (pages.length === 0) {
    const created = await context.newPage();
    return created;
  }
  if (tabReference !== undefined) {
    const idx = Number(tabReference);
    if (Number.isInteger(idx) && idx >= 0 && idx < pages.length) {
      return pages[idx];
    }
  }
  return pages[0];
}

export async function runPlaywrightSessionOperation(params: {
  connectUrl: string;
  operation:
    | { type: 'snapshot'; tabReference?: string }
    | { type: 'navigate'; url: string; tabReference?: string }
    | { type: 'back'; tabReference?: string }
    | { type: 'forward'; tabReference?: string }
    | { type: 'refresh'; tabReference?: string }
    | { type: 'new_tab'; url?: string }
    | { type: 'switch_tab'; tabReference: string }
    | { type: 'close_tab'; tabReference: string };
}): Promise<BrowserOperationResult> {
  if (params.operation.type === 'navigate') {
    await assertSafePublicUrl(params.operation.url);
  } else if (params.operation.type === 'new_tab' && params.operation.url) {
    await assertSafePublicUrl(params.operation.url);
  }

  let browser: Browser | null = null;
  try {
    browser = await chromium.connectOverCDP(params.connectUrl, {
      timeout: 20000,
    });

    const contexts = browser.contexts();
    const context = contexts[0] ?? (await browser.newContext());

    // Enforce synchronous SSRF guard on requests initiated inside the page
    await context.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      if (isSyncBlockedUrl(reqUrl)) {
        await route.abort('blockedbyclient');
        return;
      }
      await route.continue();
    });

    let page = await resolveActivePage(
      context,
      'tabReference' in params.operation ? params.operation.tabReference : undefined,
    );

    let summary = 'Captured current browser state';

    switch (params.operation.type) {
      case 'snapshot': {
        summary = `Captured screenshot of ${page.url() || 'about:blank'}`;
        break;
      }

      case 'navigate': {
        const safeTarget = await assertSafePublicUrl(params.operation.url);
        await page.goto(safeTarget.toString(), {
          waitUntil: 'domcontentloaded',
          timeout: 25000,
        });
        await page.waitForTimeout(400);
        const landedUrl = page.url();
        if (landedUrl && landedUrl !== 'about:blank') {
          await assertSafePublicUrl(landedUrl);
        }
        summary = `Navigated to ${landedUrl}`;
        break;
      }

      case 'back': {
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null);
        await page.waitForTimeout(300);
        summary = `Navigated back to ${page.url()}`;
        break;
      }

      case 'forward': {
        await page.goForward({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null);
        await page.waitForTimeout(300);
        summary = `Navigated forward to ${page.url()}`;
        break;
      }

      case 'refresh': {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(300);
        summary = `Refreshed ${page.url()}`;
        break;
      }

      case 'new_tab': {
        const newPage = await context.newPage();
        if (params.operation.url) {
          const safeTarget = await assertSafePublicUrl(params.operation.url);
          await newPage.goto(safeTarget.toString(), {
            waitUntil: 'domcontentloaded',
            timeout: 25000,
          });
          await newPage.waitForTimeout(300);
        }
        page = newPage;
        summary = `Opened new tab (${page.url() || 'about:blank'})`;
        break;
      }

      case 'switch_tab': {
        const pages = context.pages();
        const idx = Number(params.operation.tabReference);
        if (!Number.isInteger(idx) || idx < 0 || idx >= pages.length) {
          throw new Error('Requested tab does not exist');
        }
        page = pages[idx];
        await page.bringToFront();
        summary = `Switched to tab ${idx + 1} (${page.url() || 'about:blank'})`;
        break;
      }

      case 'close_tab': {
        const pages = context.pages();
        if (pages.length <= 1) {
          throw new Error('Cannot close the last remaining browser tab');
        }
        const idx = Number(params.operation.tabReference);
        if (!Number.isInteger(idx) || idx < 0 || idx >= pages.length) {
          throw new Error('Requested tab does not exist');
        }
        await pages[idx].close();
        const remaining = context.pages();
        page = remaining[Math.max(0, idx - 1)] ?? remaining[0];
        await page.bringToFront();
        summary = `Closed tab ${idx + 1}`;
        break;
      }
    }

    const currentUrl = page.url() || 'about:blank';
    const title = (await page.title().catch(() => '')) || 'Untitled';
    const screenshotBuffer = await page.screenshot({
      type: 'png',
      fullPage: false,
      timeout: 15000,
    });
    const tabs = await collectTabsState(context, page);

    return {
      url: currentUrl,
      title: title.slice(0, 120),
      screenshotBuffer: Buffer.from(screenshotBuffer),
      tabs,
      summary,
    };
  } finally {
    if (browser) {
      // Closing CDP handle detaches without terminating keepAlive remote session
      await browser.close().catch(() => {});
    }
  }
}
