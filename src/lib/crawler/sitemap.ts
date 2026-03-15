import { parseStringPromise } from "xml2js";

/**
 * Discover URLs from a domain's sitemap.
 * Checks /sitemap.xml and /sitemap_index.xml.
 */
export async function discoverUrlsFromSitemap(
  domain: string,
  maxUrls: number = 500
): Promise<string[]> {
  const urls: string[] = [];
  const baseUrl = domain.startsWith("http") ? domain : `https://${domain}`;

  // Try common sitemap locations
  const sitemapUrls = [
    `${baseUrl}/sitemap.xml`,
    `${baseUrl}/sitemap_index.xml`,
    `${baseUrl}/sitemap-index.xml`,
  ];

  for (const sitemapUrl of sitemapUrls) {
    try {
      const response = await fetch(sitemapUrl, {
        headers: { "User-Agent": "SchemaMonitor/1.0" },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const xml = await response.text();
      const parsed = await parseStringPromise(xml);

      // Check if it's a sitemap index
      if (parsed.sitemapindex?.sitemap) {
        for (const sitemap of parsed.sitemapindex.sitemap) {
          const childUrl = sitemap.loc?.[0];
          if (childUrl && urls.length < maxUrls) {
            const childUrls = await parseSingleSitemap(childUrl, maxUrls - urls.length);
            urls.push(...childUrls);
          }
        }
      }

      // Check if it's a regular sitemap
      if (parsed.urlset?.url) {
        for (const entry of parsed.urlset.url) {
          if (urls.length >= maxUrls) break;
          const loc = entry.loc?.[0];
          if (loc) urls.push(loc);
        }
      }

      if (urls.length > 0) break; // Found URLs, stop trying other locations
    } catch {
      continue;
    }
  }

  return urls.slice(0, maxUrls);
}

async function parseSingleSitemap(url: string, maxUrls: number): Promise<string[]> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "SchemaMonitor/1.0" },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) return [];

    const xml = await response.text();
    const parsed = await parseStringPromise(xml);
    const urls: string[] = [];

    if (parsed.urlset?.url) {
      for (const entry of parsed.urlset.url) {
        if (urls.length >= maxUrls) break;
        const loc = entry.loc?.[0];
        if (loc) urls.push(loc);
      }
    }

    return urls;
  } catch {
    return [];
  }
}
