import { NextRequest, NextResponse } from "next/server";
import { discoverUrlsFromSitemap } from "@/lib/crawler/sitemap";
import { requireAuth } from "@/lib/session";
import {
  sanitizeDomain,
  isUrlSafe,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security";

// POST /api/sites/discover — discover URLs from sitemap
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();

    // Rate limit: 10 discoveries per minute per user
    const limit = rateLimit(`discover:${user.id}`, 10, 60000);
    if (!limit.allowed) return rateLimitResponse();

    const { domain } = await req.json();

    if (!domain) {
      return NextResponse.json({ error: "Domain is required" }, { status: 400 });
    }

    // Sanitize and validate domain
    const cleanDomain = sanitizeDomain(domain);
    if (!cleanDomain || cleanDomain.length < 3) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
    }

    // SSRF check — make sure the domain doesn't resolve to internal
    const sitemapUrl = `https://${cleanDomain}/sitemap.xml`;
    const check = isUrlSafe(sitemapUrl);
    if (!check.safe) {
      return NextResponse.json({ error: check.reason }, { status: 400 });
    }

    const urls = await discoverUrlsFromSitemap(cleanDomain, 500);

    return NextResponse.json({
      domain: cleanDomain,
      urls,
      count: urls.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Discovery failed" }, { status: 500 });
  }
}
