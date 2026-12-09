import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { assertSafePublicUrl } from '@/server/security/urlGuard';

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
  const pages = context.pages();
  if (pages.length === 0) {
    return await context.newPage();
  }
  if (tabReference !== undefined) {
    const idx = Number(tabReference);
    if (Number.isInteger(idx) && idx >= 0 && idx < pages.length) {
      return pages[idx];
    }
  }
  return pages[0];
}

async function verifyLandedUrlOrReset(page: Page): Promise<string> {
  const landedUrl = page.url();
  if (landedUrl && landedUrl !== 'about:blank') {
    try {
      await assertSafePublicUrl(landedUrl);
    } catch (err) {
      await page.goto('about:blank').catch(() => {});
      throw err;
    }
  }
  return landedUrl || 'about:blank';
}

export type BrowserOperation =
  | { type: 'snapshot'; tabReference?: string }
  | { type: 'navigate'; url: string; tabReference?: string }
  | { type: 'back'; tabReference?: string }
  | { type: 'forward'; tabReference?: string }
  | { type: 'refresh'; tabReference?: string }
  | { type: 'new_tab'; url?: string }
  | { type: 'switch_tab'; tabReference: string }
  | { type: 'close_tab'; tabReference: string }
  | { type: 'click_at'; xRatio: number; yRatio: number; tabReference?: string }
  | { type: 'scroll'; direction: 'up' | 'down'; amount?: number; tabReference?: string };

export async function runPlaywrightSessionOperation(params: {
  connectUrl: string;
  operation: BrowserOperation;
}): Promise<BrowserOperationResult> {
  if (params.operation.type === 'navigate') {
    await assertSafePublicUrl(params.operation.url);
  } else if (params.operation.type === 'new_tab' && params.operation.url) {
    await assertSafePublicUrl(params.operation.url);
  }

  let browser: Browser | null = null;
  try {
    browser = await chromium.connectOverCDP(params.connectUrl, {
      timeout: 15000,
    });

    const contexts = browser.contexts();
    const context = contexts[0] ?? (await browser.newContext());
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
          timeout: 15000,
        });
        const landedUrl = await verifyLandedUrlOrReset(page);
        summary = `Navigated to ${landedUrl}`;
        break;
      }

      case 'back': {
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => null);
        const landedUrl = await verifyLandedUrlOrReset(page);
        summary = `Navigated back to ${landedUrl}`;
        break;
      }

      case 'forward': {
        await page.goForward({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => null);
        const landedUrl = await verifyLandedUrlOrReset(page);
        summary = `Navigated forward to ${landedUrl}`;
        break;
      }

      case 'refresh': {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
        const landedUrl = await verifyLandedUrlOrReset(page);
        summary = `Refreshed ${landedUrl}`;
        break;
      }

      case 'new_tab': {
        const newPage = await context.newPage();
        if (params.operation.url) {
          const safeTarget = await assertSafePublicUrl(params.operation.url);
          await newPage.goto(safeTarget.toString(), {
            waitUntil: 'domcontentloaded',
            timeout: 15000,
          });
          await verifyLandedUrlOrReset(newPage);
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

      case 'click_at': {
        const vp = page.viewportSize() ?? { width: 1280, height: 800 };
        const clampedX = Math.max(0, Math.min(1, params.operation.xRatio));
        const clampedY = Math.max(0, Math.min(1, params.operation.yRatio));
        const px = Math.round(clampedX * vp.width);
        const py = Math.round(clampedY * vp.height);

        await page.mouse.click(px, py);
        await page.waitForLoadState('domcontentloaded', { timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(350);

        const pagesAfter = context.pages();
        if (pagesAfter.length > 0 && pagesAfter[pagesAfter.length - 1] !== page) {
          const newest = pagesAfter[pagesAfter.length - 1];
          if (newest.url() && newest.url() !== 'about:blank') {
            page = newest;
            await page.bringToFront();
          }
        }

        const landedUrl = await verifyLandedUrlOrReset(page);
        summary = `Clicked at (${px}, ${py}) -> ${landedUrl}`;
        break;
      }

      case 'scroll': {
        const dist = params.operation.amount ?? 560;
        const delta = params.operation.direction === 'up' ? -dist : dist;
        await page.evaluate((y) => window.scrollBy(0, y), delta);
        await page.waitForTimeout(200);
        summary = `Scrolled ${params.operation.direction}`;
        break;
      }
    }

    const currentUrl = page.url() || 'about:blank';
    const title = (await page.title().catch(() => '')) || 'Untitled';
    const screenshotBuffer = await page.screenshot({
      type: 'png',
      fullPage: false,
      timeout: 10000,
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
