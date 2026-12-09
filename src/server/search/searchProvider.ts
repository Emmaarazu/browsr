import type { SearchResultItem } from '@/types/browsr';

export interface SearchProviderResponse {
  provider: string;
  query: string;
  results: SearchResultItem[];
}

function getDomainFromUrl(rawUrl: string): { domain: string; faviconUrl: string | null } {
  try {
    const parsed = new URL(rawUrl);
    return {
      domain: parsed.hostname.replace(/^www\./i, ''),
      faviconUrl: `${parsed.origin}/favicon.ico`,
    };
  } catch {
    return { domain: '', faviconUrl: null };
  }
}

async function searchWithTavily(query: string, apiKey: string): Promise<SearchResultItem[]> {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'basic',
      max_results: 8,
      include_answer: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Tavily search failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    results?: { title?: string; url?: string; content?: string }[];
  };

  return (data.results ?? [])
    .filter((r) => Boolean(r.url))
    .map((r) => {
      const url = r.url!;
      const { domain, faviconUrl } = getDomainFromUrl(url);
      return {
        title: (r.title || domain || url).trim(),
        url,
        snippet: (r.content || '').trim(),
        domain,
        faviconUrl,
      };
    });
}

async function searchWithBrave(query: string, apiKey: string): Promise<SearchResultItem[]> {
  const endpoint = new URL('https://api.search.brave.com/res/v1/web/search');
  endpoint.searchParams.set('q', query);
  endpoint.searchParams.set('count', '8');

  const res = await fetch(endpoint.toString(), {
    method: 'GET',
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Brave search failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    web?: {
      results?: {
        title?: string;
        url?: string;
        description?: string;
        profile?: { img?: string };
      }[];
    };
  };

  return (data.web?.results ?? [])
    .filter((r) => Boolean(r.url))
    .map((r) => {
      const url = r.url!;
      const { domain, faviconUrl } = getDomainFromUrl(url);
      return {
        title: (r.title || domain || url).trim(),
        url,
        snippet: (r.description || '').trim(),
        domain,
        faviconUrl: r.profile?.img || faviconUrl,
      };
    });
}

async function searchWithSerper(query: string, apiKey: string): Promise<SearchResultItem[]> {
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': apiKey,
    },
    body: JSON.stringify({ q: query, num: 8 }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Serper search failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    organic?: { title?: string; link?: string; snippet?: string }[];
  };

  return (data.organic ?? [])
    .filter((r) => Boolean(r.link))
    .map((r) => {
      const url = r.link!;
      const { domain, faviconUrl } = getDomainFromUrl(url);
      return {
        title: (r.title || domain || url).trim(),
        url,
        snippet: (r.snippet || '').trim(),
        domain,
        faviconUrl,
      };
    });
}

export async function performWebSearch(query: string): Promise<SearchProviderResponse> {
  const provider = (process.env.SEARCH_PROVIDER || '').trim().toLowerCase();
  const apiKey = (process.env.SEARCH_PROVIDER_API_KEY || '').trim();

  if (!provider || !apiKey) {
    const err = new Error(
      'Search provider is not configured. Set SEARCH_PROVIDER (tavily, brave, or serper) and SEARCH_PROVIDER_API_KEY.',
    );
    (err as Error & { code?: string }).code = 'SEARCH_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  let results: SearchResultItem[];
  if (provider === 'tavily') {
    results = await searchWithTavily(query, apiKey);
  } else if (provider === 'brave') {
    results = await searchWithBrave(query, apiKey);
  } else if (provider === 'serper') {
    results = await searchWithSerper(query, apiKey);
  } else {
    throw new Error(
      `Unsupported SEARCH_PROVIDER "${provider}". Supported providers: tavily, brave, serper.`,
    );
  }

  return {
    provider,
    query,
    results,
  };
}
