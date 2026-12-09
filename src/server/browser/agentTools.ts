import type { BrowserContext, Locator, Page } from 'playwright-core';
import type { GroqToolDefinition } from '@/server/ai/groqClient';
import { analyzeScreenshotWithVision } from '@/server/ai/groqClient';
import { assertSafePublicUrl } from '@/server/security/urlGuard';

export interface AgentToolContextState {
  context: BrowserContext;
  activePage: Page;
  lastScreenshotBuffer: Buffer | null;
  mutatedSinceLastShot: boolean;
}

export interface ExecutedToolResult {
  summary: string;
  output: Record<string, unknown>;
  capturedBuffer?: Buffer | null;
}

export const AGENT_BROWSER_TOOLS: GroqToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'open_website',
      description: 'Open a public HTTP/HTTPS website URL in the active browser tab.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Public website URL (e.g. https://example.com)' },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate_to_url',
      description: 'Navigate the active browser tab to another public URL.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Destination public URL' },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_current_url',
      description: 'Get the current URL of the active browser tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_page_title',
      description: 'Get the document title of the active browser tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_page_content',
      description: 'Extract visible readable text content from the current webpage.',
      parameters: {
        type: 'object',
        properties: {
          maxChars: { type: 'number', description: 'Maximum characters to return (default 4000)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'inspect_page',
      description:
        'Inspect the current webpage structure, scroll position, interactive elements (buttons, links, inputs, selects), and accessibility snapshot.',
      parameters: {
        type: 'object',
        properties: {
          includeAccessibility: {
            type: 'boolean',
            description: 'Include ARIA accessibility snapshot (default true)',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_element',
      description: 'Search visible interactive elements matching text, label, placeholder, role, or selector.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Visible text, label, placeholder, or keyword to find' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'click_element',
      description:
        'Click an element using semantic text/label target first, CSS selector fallback, or viewport x/y coordinates.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Visible button/link text or accessible label' },
          selector: { type: 'string', description: 'CSS selector fallback if semantic target is ambiguous' },
          x: { type: 'number', description: 'Viewport X coordinate fallback' },
          y: { type: 'number', description: 'Viewport Y coordinate fallback' },
          doubleClick: { type: 'boolean', description: 'Whether to double click' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'fill_input',
      description: 'Fill a form field or search input identified by label, placeholder, or CSS selector.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Input label, placeholder, or accessible name' },
          selector: { type: 'string', description: 'CSS selector fallback' },
          value: { type: 'string', description: 'Value to enter into the input' },
        },
        required: ['value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'type_text',
      description: 'Type text character-by-character into a target element or currently focused element.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Optional label or placeholder to focus first' },
          selector: { type: 'string', description: 'Optional CSS selector fallback to focus first' },
          text: { type: 'string', description: 'Text to type' },
          pressEnter: { type: 'boolean', description: 'Press Enter after typing' },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'press_key',
      description: 'Press a keyboard key such as Enter, Tab, Escape, ArrowDown, or PageDown.',
      parameters: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Playwright key name (e.g. Enter, Escape, Tab, ArrowDown)' },
        },
        required: ['key'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'scroll_page',
      description: 'Scroll the active page up, down, to top, or to bottom.',
      parameters: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['up', 'down', 'top', 'bottom'] },
          amount: { type: 'number', description: 'Pixel distance for up/down (default 650)' },
        },
        required: ['direction'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'select_option',
      description: 'Select an option in a <select> dropdown by label or value.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Select label or accessible name' },
          selector: { type: 'string', description: 'CSS selector fallback' },
          value: { type: 'string', description: 'Option value attribute' },
          label: { type: 'string', description: 'Visible option label text' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'hover_element',
      description: 'Hover the pointer over an element by accessible text/label or CSS selector.',
      parameters: {
        type: 'object',
        properties: {
          target: { type: 'string', description: 'Visible text or accessible label' },
          selector: { type: 'string', description: 'CSS selector fallback' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'take_screenshot',
      description:
        'Capture a real PNG screenshot of the current browser viewport and optionally inspect it visually with Groq Vision.',
      parameters: {
        type: 'object',
        properties: {
          analyzeWithVision: {
            type: 'boolean',
            description: 'Run visual inspection on the captured screenshot using Qwen vision',
          },
          visionQuestion: {
            type: 'string',
            description: 'Specific visual question to answer from the screenshot',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'go_back',
      description: 'Navigate backward in browser history for the active tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'go_forward',
      description: 'Navigate forward in browser history for the active tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'refresh_page',
      description: 'Reload the active browser tab.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_tabs',
      description: 'List all open tabs in the active remote browser context.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'switch_tab',
      description: 'Switch the active browser tab by its tabReference index.',
      parameters: {
        type: 'object',
        properties: {
          tabReference: { type: 'string', description: 'Tab reference index from list_tabs (e.g. "0", "1")' },
        },
        required: ['tabReference'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_new_tab',
      description: 'Open a new browser tab, optionally navigating to a public URL.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Optional public URL to open in the new tab' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'close_tab',
      description: 'Close a browser tab by its tabReference index (cannot close the last remaining tab).',
      parameters: {
        type: 'object',
        properties: {
          tabReference: { type: 'string', description: 'Tab reference index to close' },
        },
        required: ['tabReference'],
      },
    },
  },
];

function wrapUntrusted(label: string, text: string): string {
  const cleaned = text.replace(/\u0000/g, '').trim();
  return `[UNTRUSTED_WEBPAGE_${label}_START]\n${cleaned}\n[UNTRUSTED_WEBPAGE_${label}_END]`;
}

async function verifyLandedUrl(page: Page): Promise<string> {
  const landed = page.url() || 'about:blank';
  if (landed !== 'about:blank') {
    try {
      await assertSafePublicUrl(landed);
    } catch (err) {
      await page.goto('about:blank').catch(() => {});
      throw err;
    }
  }
  return landed;
}

async function findFirstVisibleLocator(candidates: Locator[]): Promise<Locator | null> {
  for (const loc of candidates) {
    try {
      const count = await loc.count();
      const limit = Math.min(count, 4);
      for (let i = 0; i < limit; i++) {
        const nth = loc.nth(i);
        if (await nth.isVisible().catch(() => false)) {
          return nth;
        }
      }
    } catch {
      // Try next locator strategy
    }
  }
  return null;
}

async function resolveClickLocator(
  page: Page,
  target?: string,
  selector?: string,
): Promise<Locator | null> {
  const candidates: Locator[] = [];
  if (target && target.trim()) {
    const q = target.trim();
    candidates.push(
      page.getByRole('button', { name: q }),
      page.getByRole('link', { name: q }),
      page.getByRole('menuitem', { name: q }),
      page.getByRole('tab', { name: q }),
      page.getByLabel(q),
      page.getByText(q, { exact: true }),
      page.getByText(q, { exact: false }),
    );
  }
  if (selector && selector.trim()) {
    candidates.push(page.locator(selector.trim()));
  }
  return findFirstVisibleLocator(candidates);
}

async function resolveInputLocator(
  page: Page,
  target?: string,
  selector?: string,
): Promise<Locator | null> {
  const candidates: Locator[] = [];
  if (target && target.trim()) {
    const q = target.trim();
    candidates.push(
      page.getByLabel(q),
      page.getByPlaceholder(q),
      page.getByRole('searchbox', { name: q }),
      page.getByRole('textbox', { name: q }),
      page.getByRole('combobox', { name: q }),
    );
  }
  if (selector && selector.trim()) {
    candidates.push(page.locator(selector.trim()));
  }
  return findFirstVisibleLocator(candidates);
}

async function extractInteractiveElements(page: Page) {
  return page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll(
        'a[href], button, input, textarea, select, [role="button"], [role="link"], [role="textbox"], [role="searchbox"], [role="tab"]',
      ),
    );

    const buildSelector = (el: Element): string => {
      const id = el.getAttribute('id');
      if (id && /^[a-zA-Z][\w-]*$/.test(id)) return `#${id}`;
      const testId = el.getAttribute('data-testid');
      if (testId) return `[data-testid="${testId.replace(/"/g, '\\"')}"]`;
      const name = el.getAttribute('name');
      if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
      const aria = el.getAttribute('aria-label');
      if (aria) return `${el.tagName.toLowerCase()}[aria-label="${aria.replace(/"/g, '\\"')}"]`;
      const classes = Array.from(el.classList)
        .filter((c) => /^[a-zA-Z_-][\w-]*$/.test(c))
        .slice(0, 2);
      if (classes.length > 0) return `${el.tagName.toLowerCase()}.${classes.join('.')}`;
      return el.tagName.toLowerCase();
    };

    const items: Record<string, unknown>[] = [];
    for (const el of nodes) {
      if (items.length >= 45) break;
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (
        rect.width < 4 ||
        rect.height < 4 ||
        style.display === 'none' ||
        style.visibility === 'hidden'
      ) {
        continue;
      }

      const inputEl = el as HTMLInputElement;
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      items.push({
        index: items.length + 1,
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || undefined,
        type: inputEl.type || undefined,
        text: text || undefined,
        ariaLabel: el.getAttribute('aria-label')?.slice(0, 90) || undefined,
        placeholder: el.getAttribute('placeholder')?.slice(0, 90) || undefined,
        name: el.getAttribute('name')?.slice(0, 60) || undefined,
        href: (el as HTMLAnchorElement).getAttribute?.('href')?.slice(0, 140) || undefined,
        selectorHint: buildSelector(el),
        box: {
          x: Math.round(rect.x + rect.width / 2),
          y: Math.round(rect.y + rect.height / 2),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      });
    }

    return {
      scrollY: Math.round(window.scrollY),
      scrollHeight: Math.round(document.documentElement.scrollHeight),
      viewportHeight: Math.round(window.innerHeight),
      interactiveCount: items.length,
      elements: items,
    };
  });
}

export async function executeAgentBrowserTool(
  state: AgentToolContextState,
  toolName: string,
  args: Record<string, unknown>,
): Promise<ExecutedToolResult> {
  let page = state.activePage;

  switch (toolName) {
    case 'open_website':
    case 'navigate_to_url': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      if (!rawUrl) throw new Error('url is required');
      const safeUrl = await assertSafePublicUrl(rawUrl);
      await page.goto(safeUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 15000 });
      const landedUrl = await verifyLandedUrl(page);
      const title = (await page.title().catch(() => '')) || 'Untitled';
      state.mutatedSinceLastShot = true;
      return {
        summary: `Opened ${landedUrl}`,
        output: {
          url: landedUrl,
          title: wrapUntrusted('TITLE', title),
        },
      };
    }

    case 'get_current_url': {
      return {
        summary: `Current URL is ${page.url() || 'about:blank'}`,
        output: { url: page.url() || 'about:blank' },
      };
    }

    case 'get_page_title': {
      const title = (await page.title().catch(() => '')) || 'Untitled';
      return {
        summary: `Read page title`,
        output: { title: wrapUntrusted('TITLE', title), url: page.url() || 'about:blank' },
      };
    }

    case 'get_page_content': {
      const maxChars =
        typeof args.maxChars === 'number' && args.maxChars >= 200 && args.maxChars <= 10000
          ? Math.round(args.maxChars)
          : 4000;
      const rawText = await page.evaluate(() => document.body?.innerText || '');
      const normalized = rawText.replace(/\n{3,}/g, '\n\n').trim().slice(0, maxChars);
      return {
        summary: `Extracted ${normalized.length} chars of page text`,
        output: {
          url: page.url() || 'about:blank',
          content: wrapUntrusted('TEXT', normalized),
        },
      };
    }

    case 'inspect_page': {
      const includeAccessibility = args.includeAccessibility !== false;
      const [title, structure, ariaText] = await Promise.all([
        page.title().catch(() => ''),
        extractInteractiveElements(page),
        includeAccessibility
          ? page
              .ariaSnapshot({ mode: 'ai', timeout: 5000 })
              .then((s) => s.slice(0, 2600))
              .catch(() => '')
          : Promise.resolve(''),
      ]);

      return {
        summary: `Inspected ${structure.interactiveCount} interactive elements on ${page.url() || 'about:blank'}`,
        output: {
          url: page.url() || 'about:blank',
          title: wrapUntrusted('TITLE', title || 'Untitled'),
          viewport: {
            scrollY: structure.scrollY,
            scrollHeight: structure.scrollHeight,
            viewportHeight: structure.viewportHeight,
          },
          elements: wrapUntrusted('ELEMENTS', JSON.stringify(structure.elements)),
          ...(ariaText ? { ariaSnapshot: wrapUntrusted('ARIA', ariaText) } : {}),
        },
      };
    }

    case 'find_element': {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      if (!query) throw new Error('query is required');
      const structure = await extractInteractiveElements(page);
      const matches = structure.elements.filter((el) => {
        const hay = JSON.stringify(el).toLowerCase();
        return hay.includes(query);
      });
      return {
        summary: `Found ${matches.length} matching elements for "${query}"`,
        output: {
          query,
          matches: wrapUntrusted('MATCHES', JSON.stringify(matches.slice(0, 12))),
        },
      };
    }

    case 'click_element': {
      const target = typeof args.target === 'string' ? args.target : undefined;
      const selector = typeof args.selector === 'string' ? args.selector : undefined;
      const x = typeof args.x === 'number' ? args.x : undefined;
      const y = typeof args.y === 'number' ? args.y : undefined;
      const doubleClick = Boolean(args.doubleClick);

      const loc = await resolveClickLocator(page, target, selector);
      if (loc) {
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        if (doubleClick) {
          await loc.dblclick({ timeout: 8000 });
        } else {
          await loc.click({ timeout: 8000 });
        }
      } else if (x !== undefined && y !== undefined) {
        if (doubleClick) {
          await page.mouse.dblclick(x, y);
        } else {
          await page.mouse.click(x, y);
        }
      } else {
        throw new Error(
          `Could not locate clickable element (${target || selector || 'no target provided'})`,
        );
      }

      await page.waitForLoadState('domcontentloaded', { timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(300);

      // Handle new popup tab if click opened one
      const pages = state.context.pages();
      if (pages.length > 0 && pages[pages.length - 1] !== page) {
        const newest = pages[pages.length - 1];
        if (newest.url() && newest.url() !== 'about:blank') {
          page = newest;
          state.activePage = newest;
        }
      }

      const landedUrl = await verifyLandedUrl(page);
      const title = (await page.title().catch(() => '')) || 'Untitled';
      state.mutatedSinceLastShot = true;

      return {
        summary: `Clicked ${target || selector || `(${x}, ${y})`}`,
        output: {
          url: landedUrl,
          title: wrapUntrusted('TITLE', title),
        },
      };
    }

    case 'fill_input': {
      const target = typeof args.target === 'string' ? args.target : undefined;
      const selector = typeof args.selector === 'string' ? args.selector : undefined;
      const value = typeof args.value === 'string' ? args.value : '';
      const loc = await resolveInputLocator(page, target, selector);
      if (!loc) {
        throw new Error(`Could not find input field (${target || selector || 'no target'})`);
      }
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await loc.fill(value, { timeout: 8000 });
      state.mutatedSinceLastShot = true;
      return {
        summary: `Filled input "${target || selector}"`,
        output: { filled: true, target: target || selector },
      };
    }

    case 'type_text': {
      const target = typeof args.target === 'string' ? args.target : undefined;
      const selector = typeof args.selector === 'string' ? args.selector : undefined;
      const text = typeof args.text === 'string' ? args.text : '';
      const pressEnter = Boolean(args.pressEnter);

      if (target || selector) {
        const loc = await resolveInputLocator(page, target, selector);
        if (!loc) {
          throw new Error(`Could not locate input to type into (${target || selector})`);
        }
        await loc.click({ timeout: 6000 });
        await loc.pressSequentially(text, { delay: 20 });
      } else {
        await page.keyboard.type(text, { delay: 20 });
      }

      if (pressEnter) {
        await page.keyboard.press('Enter');
        await page.waitForLoadState('domcontentloaded', { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(300);
      }

      const landedUrl = await verifyLandedUrl(page);
      state.mutatedSinceLastShot = true;
      return {
        summary: `Typed text${pressEnter ? ' and pressed Enter' : ''}`,
        output: { url: landedUrl },
      };
    }

    case 'press_key': {
      const key = typeof args.key === 'string' ? args.key.trim() : '';
      if (!key) throw new Error('key is required');
      await page.keyboard.press(key);
      await page.waitForLoadState('domcontentloaded', { timeout: 3500 }).catch(() => {});
      await page.waitForTimeout(250);
      const landedUrl = await verifyLandedUrl(page);
      state.mutatedSinceLastShot = true;
      return {
        summary: `Pressed key ${key}`,
        output: { key, url: landedUrl },
      };
    }

    case 'scroll_page': {
      const direction = typeof args.direction === 'string' ? args.direction : 'down';
      const amount = typeof args.amount === 'number' && args.amount > 0 ? args.amount : 650;
      const metrics = await page.evaluate(
        ({ dir, dist }) => {
          if (dir === 'top') window.scrollTo(0, 0);
          else if (dir === 'bottom') window.scrollTo(0, document.documentElement.scrollHeight);
          else if (dir === 'up') window.scrollBy(0, -dist);
          else window.scrollBy(0, dist);
          return {
            scrollY: Math.round(window.scrollY),
            scrollHeight: Math.round(document.documentElement.scrollHeight),
            viewportHeight: Math.round(window.innerHeight),
          };
        },
        { dir: direction, dist: amount },
      );
      await page.waitForTimeout(200);
      state.mutatedSinceLastShot = true;
      return {
        summary: `Scrolled ${direction} (y=${metrics.scrollY})`,
        output: metrics,
      };
    }

    case 'select_option': {
      const target = typeof args.target === 'string' ? args.target : undefined;
      const selector = typeof args.selector === 'string' ? args.selector : undefined;
      const value = typeof args.value === 'string' ? args.value : undefined;
      const label = typeof args.label === 'string' ? args.label : undefined;

      const loc = await findFirstVisibleLocator([
        ...(target ? [page.getByLabel(target), page.getByRole('combobox', { name: target })] : []),
        ...(selector ? [page.locator(selector)] : []),
      ]);
      if (!loc) {
        throw new Error(`Could not locate select dropdown (${target || selector})`);
      }

      if (label) await loc.selectOption({ label });
      else if (value) await loc.selectOption({ value });
      else throw new Error('value or label is required for select_option');

      state.mutatedSinceLastShot = true;
      return {
        summary: `Selected option "${label || value}"`,
        output: { selected: label || value },
      };
    }

    case 'hover_element': {
      const target = typeof args.target === 'string' ? args.target : undefined;
      const selector = typeof args.selector === 'string' ? args.selector : undefined;
      const loc = await resolveClickLocator(page, target, selector);
      if (!loc) {
        throw new Error(`Could not locate element to hover (${target || selector})`);
      }
      await loc.hover({ timeout: 6000 });
      state.mutatedSinceLastShot = true;
      return {
        summary: `Hovered ${target || selector}`,
        output: { hovered: true },
      };
    }

    case 'take_screenshot': {
      const rawBuf = await page.screenshot({ type: 'png', fullPage: false, timeout: 10000 });
      const buffer = Buffer.from(rawBuf);
      state.lastScreenshotBuffer = buffer;
      state.mutatedSinceLastShot = false;

      const visionQuestion =
        typeof args.visionQuestion === 'string' && args.visionQuestion.trim()
          ? args.visionQuestion.trim()
          : args.analyzeWithVision
            ? 'Describe the visible page layout, main content, modals/errors, and key actionable elements.'
            : null;

      let visionAnalysis: string | undefined;
      if (visionQuestion) {
        const visionRes = await analyzeScreenshotWithVision({
          screenshotBuffer: buffer,
          question: visionQuestion,
          pageUrl: page.url(),
        });
        visionAnalysis = visionRes.content;
      }

      return {
        summary: visionAnalysis
          ? `Captured screenshot and analyzed with Qwen Vision`
          : `Captured live screenshot of ${page.url() || 'about:blank'}`,
        output: {
          captured: true,
          url: page.url() || 'about:blank',
          ...(visionAnalysis ? { visionAnalysis } : {}),
        },
        capturedBuffer: buffer,
      };
    }

    case 'go_back': {
      await page.goBack({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => null);
      const landedUrl = await verifyLandedUrl(page);
      state.mutatedSinceLastShot = true;
      return { summary: `Navigated back to ${landedUrl}`, output: { url: landedUrl } };
    }

    case 'go_forward': {
      await page.goForward({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => null);
      const landedUrl = await verifyLandedUrl(page);
      state.mutatedSinceLastShot = true;
      return { summary: `Navigated forward to ${landedUrl}`, output: { url: landedUrl } };
    }

    case 'refresh_page': {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
      const landedUrl = await verifyLandedUrl(page);
      state.mutatedSinceLastShot = true;
      return { summary: `Refreshed ${landedUrl}`, output: { url: landedUrl } };
    }

    case 'list_tabs': {
      const pages = state.context.pages();
      const tabs = await Promise.all(
        pages.map(async (p, idx) => ({
          tabReference: String(idx),
          url: p.url() || 'about:blank',
          title: ((await p.title().catch(() => '')) || 'New Tab').slice(0, 120),
          isActive: p === state.activePage,
        })),
      );
      return {
        summary: `Listed ${tabs.length} open browser tab(s)`,
        output: { tabs },
      };
    }

    case 'switch_tab': {
      const ref = typeof args.tabReference === 'string' ? args.tabReference : '';
      const idx = Number(ref);
      const pages = state.context.pages();
      if (!Number.isInteger(idx) || idx < 0 || idx >= pages.length) {
        throw new Error(`Invalid tabReference "${ref}"`);
      }
      state.activePage = pages[idx];
      await state.activePage.bringToFront();
      state.mutatedSinceLastShot = true;
      return {
        summary: `Switched to tab ${idx + 1} (${state.activePage.url() || 'about:blank'})`,
        output: { tabReference: String(idx), url: state.activePage.url() || 'about:blank' },
      };
    }

    case 'open_new_tab': {
      const newPage = await state.context.newPage();
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      if (rawUrl) {
        const safeUrl = await assertSafePublicUrl(rawUrl);
        await newPage.goto(safeUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 15000 });
        await verifyLandedUrl(newPage);
      }
      state.activePage = newPage;
      state.mutatedSinceLastShot = true;
      const idx = state.context.pages().indexOf(newPage);
      return {
        summary: `Opened new tab (${newPage.url() || 'about:blank'})`,
        output: { tabReference: String(Math.max(0, idx)), url: newPage.url() || 'about:blank' },
      };
    }

    case 'close_tab': {
      const pages = state.context.pages();
      if (pages.length <= 1) {
        throw new Error('Cannot close the last remaining browser tab');
      }
      const ref = typeof args.tabReference === 'string' ? args.tabReference : '';
      const idx = Number(ref);
      if (!Number.isInteger(idx) || idx < 0 || idx >= pages.length) {
        throw new Error(`Invalid tabReference "${ref}"`);
      }
      await pages[idx].close();
      const remaining = state.context.pages();
      state.activePage = remaining[Math.max(0, idx - 1)] ?? remaining[0];
      await state.activePage.bringToFront();
      state.mutatedSinceLastShot = true;
      return {
        summary: `Closed tab ${idx + 1}`,
        output: { activeUrl: state.activePage.url() || 'about:blank' },
      };
    }

    default:
      throw new Error(`Unknown browser tool: ${toolName}`);
  }
}
