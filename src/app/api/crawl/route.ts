import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { fetchPage } from "@/lib/crawler/fetcher";
import { diffCrawlResults } from "@/lib/diff/differ";
import { sendAlertEmail } from "@/lib/alerts/email";
import { sendSlackAlert } from "@/lib/alerts/slack";
import {
  isUrlSafe,
  sanitizeUrl,
  rateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security";
import { requireAuth, getCurrentTeam } from "@/lib/session";
import type { JsonLdBlock } from "@/types/schema";

// POST /api/crawl — crawl a single page or all pages for a site
export async function POST(req: NextRequest) {
  try {
    // Limit request body size (reject > 10KB)
    const contentLength = req.headers.get("content-length");
    if (contentLength && parseInt(contentLength) > 10240) {
      return NextResponse.json({ error: "Request body too large" }, { status: 413 });
    }

    const body = await req.json();
    const { pageId, siteId, url } = body;

    // Quick single-URL audit (no auth needed — for free audit tool)
    if (url && !pageId && !siteId) {
      // Rate limit: 5 free audits per minute per IP
      const ip = getClientIp(req);
      const limit = rateLimit(`audit:${ip}`, 5, 60000);
      if (!limit.allowed) return rateLimitResponse();

      // SSRF protection
      const cleanUrl = sanitizeUrl(url);
      const urlCheck = isUrlSafe(cleanUrl);
      if (!urlCheck.safe) {
        return NextResponse.json({ error: urlCheck.reason }, { status: 400 });
      }

      const result = await fetchPage(cleanUrl);
      return NextResponse.json({ result });
    }

    // Authenticated routes — require login
    const user = await requireAuth();
    const team = await getCurrentTeam();
    if (!team) {
      return NextResponse.json({ error: "No team found" }, { status: 403 });
    }

    // Rate limit: 30 crawl requests per minute per user
    const userLimit = rateLimit(`crawl:${user.id}`, 30, 60000);
    if (!userLimit.allowed) return rateLimitResponse();

    // Crawl a specific page
    if (pageId) {
      const page = await prisma.page.findUnique({
        where: { id: pageId },
        include: { site: { include: { team: true } } },
      });
      if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });

      // Authorization: ensure page belongs to user's team
      if (page.site.teamId !== team.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }

      const result = await crawlAndStore(page.id, page.url, page.site);
      return NextResponse.json({ result });
    }

    // Crawl all pages for a site
    if (siteId) {
      const site = await prisma.site.findUnique({
        where: { id: siteId },
        include: { pages: true, team: true },
      });
      if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });

      // Authorization: ensure site belongs to user's team
      if (site.teamId !== team.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }

      const results = [];
      for (const page of site.pages) {
        const result = await crawlAndStore(page.id, page.url, site);
        results.push(result);
        // Rate limiting: 5s delay between requests to same domain
        await new Promise((r) => setTimeout(r, 5000));
      }

      return NextResponse.json({ results, crawled: results.length });
    }

    return NextResponse.json({ error: "Provide url, pageId, or siteId" }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Crawl failed" }, { status: 500 });
  }
}

interface SiteWithTeam {
  id: string;
  domain: string;
  teamId: string;
  slackWebhook: string | null;
  alertEmail: string | null;
  alertSeverity: string;
  team: { id: string };
}

async function crawlAndStore(pageId: string, url: string, site: SiteWithTeam) {
  // SSRF check on stored URLs too
  const urlCheck = isUrlSafe(url);
  if (!urlCheck.safe) {
    return { url, status: "error", errors: 1, warnings: 0, schemaTypes: [], duration: 0 };
  }

  const result = await fetchPage(url);

  // Get previous crawl for diff
  const previousCrawl = await prisma.crawlResult.findFirst({
    where: { pageId },
    orderBy: { crawlDate: "desc" },
  });

  // Store crawl result
  const crawlResult = await prisma.crawlResult.create({
    data: {
      pageId,
      httpStatus: result.httpStatus,
      jsonLdRaw: JSON.parse(JSON.stringify(result.jsonLdBlocks)),
      schemaTypes: result.schemaTypes,
      errors: JSON.parse(JSON.stringify(result.errors)),
      warnings: JSON.parse(JSON.stringify(result.warnings)),
      info: JSON.parse(JSON.stringify(result.info)),
      duration: result.duration,
    },
  });

  // Generate diff
  if (previousCrawl) {
    const prevBlocks = (previousCrawl.jsonLdRaw as unknown as JsonLdBlock[]) || [];
    const diff = diffCrawlResults(prevBlocks, result.jsonLdBlocks);

    if (diff.changes.length > 0) {
      await prisma.schemaDiff.create({
        data: {
          pageId,
          crawlAId: previousCrawl.id,
          crawlBId: crawlResult.id,
          changesJson: JSON.parse(JSON.stringify(diff)),
          severity: diff.severity,
        },
      });
    }
  }

  // Update page status
  const status = result.errors.length > 0 ? "error" : result.warnings.length > 0 ? "warning" : "ok";
  await prisma.page.update({
    where: { id: pageId },
    data: { status, lastCrawl: new Date() },
  });

  // Send alerts if new errors detected
  if (result.errors.length > 0) {
    await prisma.alert.create({
      data: {
        teamId: site.team.id,
        type: "error",
        severity: "critical",
        title: `${result.errors.length} schema error(s) on ${site.domain}`,
        message: result.errors.map((e) => e.message).join("\n"),
        pageUrl: url,
        siteId: site.id,
      },
    });

    if (site.alertEmail) {
      await sendAlertEmail({
        to: site.alertEmail,
        siteDomain: site.domain,
        errorCount: result.errors.length,
        warningCount: result.warnings.length,
        pageUrl: url,
        errors: result.errors,
      }).catch(console.error);
    }

    if (site.slackWebhook) {
      await sendSlackAlert({
        webhookUrl: site.slackWebhook,
        siteDomain: site.domain,
        pageUrl: url,
        errorCount: result.errors.length,
        warningCount: result.warnings.length,
        errors: result.errors,
      }).catch(console.error);
    }
  }

  return {
    url,
    status,
    errors: result.errors.length,
    warnings: result.warnings.length,
    schemaTypes: result.schemaTypes,
    duration: result.duration,
  };
}
