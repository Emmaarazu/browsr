import { assertSafePublicUrl, safeFetch } from '../security/urlGuard';

export interface SiteMetadata {
  url: string;
  title: string;
  faviconUrl: string | null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitleFromHtml(html: string): string | null {
  const ogTitle = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i,
  );
  if (ogTitle?.[1]) return decodeHtmlEntities(ogTitle[1]);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) return decodeHtmlEntities(titleMatch[1]);

  return null;
}

function extractFaviconFromHtml(html: string, baseUrl: string): string | null {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const relMatch = tag.match(/\brel=["']([^"']+)["']/i);
    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!relMatch || !hrefMatch) continue;
    const rel = relMatch[1].toLowerCase();
    if (rel.includes('icon')) {
      try {
        const resolved = new URL(hrefMatch[1], baseUrl);
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          return resolved.toString();
        }
      } catch {
        continue;
      }
    }
  }
  return null;
}

export async function extractSiteMetadata(rawUrl: string): Promise<SiteMetadata> {
  const validated = await assertSafePublicUrl(rawUrl);
  const fallbackTitle = validated.hostname.replace(/^www\./i, '');
  const fallbackFavicon = `${validated.origin}/favicon.ico`;

  try {
    const { response, finalUrl, text } = await safeFetch(validated.toString(), {
      timeoutMs: 5000,
      maxBytes: 256 * 1024,
    });

    if (!response.ok) {
      return {
        url: validated.toString(),
        title: fallbackTitle,
        faviconUrl: fallbackFavicon,
      };
    }

    const parsedFinal = new URL(finalUrl);
    const extractedTitle = extractTitleFromHtml(text);
    const extractedFavicon = extractFaviconFromHtml(text, finalUrl);

    return {
      url: finalUrl,
      title: (extractedTitle || fallbackTitle).slice(0, 120),
      faviconUrl: extractedFavicon ?? `${parsedFinal.origin}/favicon.ico`,
    };
  } catch {
    return {
      url: validated.toString(),
      title: fallbackTitle.slice(0, 120),
      faviconUrl: fallbackFavicon,
    };
  }
}

export function extractReadableTextFromHtml(html: string, maxLength = 4000): string {
  const withoutScripts = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ');

  const stripped = withoutScripts.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped).slice(0, maxLength);
}
