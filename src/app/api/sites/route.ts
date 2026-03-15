import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth, getCurrentTeam } from "@/lib/session";
import { canAddSite, canAddPages } from "@/lib/plan-limits";
import { isUrlSafe, sanitizeDomain, sanitizeUrl } from "@/lib/security";

// GET /api/sites — list all sites for current team
export async function GET() {
  try {
    await requireAuth();
    const team = await getCurrentTeam();
    if (!team) return NextResponse.json({ sites: [] });

    const sites = await prisma.site.findMany({
      where: { teamId: team.id },
      include: {
        pages: {
          select: {
            id: true,
            url: true,
            status: true,
            lastCrawl: true,
          },
        },
        _count: { select: { pages: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Calculate health score per site
    const sitesWithHealth = sites.map((site) => {
      const total = site.pages.length;
      const errors = site.pages.filter((p) => p.status === "error").length;
      const warnings = site.pages.filter((p) => p.status === "warning").length;
      const ok = site.pages.filter((p) => p.status === "ok").length;

      let health: "green" | "yellow" | "red" = "green";
      if (errors > 0) health = "red";
      else if (warnings > 0) health = "yellow";

      return {
        ...site,
        health,
        stats: { total, errors, warnings, ok },
      };
    });

    return NextResponse.json({ sites: sitesWithHealth });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

// POST /api/sites — add a new site
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();

    // Check plan limits
    const siteCheck = await canAddSite(user.id);
    if (!siteCheck.allowed) {
      return NextResponse.json({ error: siteCheck.reason }, { status: 403 });
    }

    let team = await getCurrentTeam();

    // Auto-create team if none exists
    if (!team) {
      team = await prisma.team.create({
        data: {
          name: `${user.name || user.email}'s Team`,
          members: {
            create: { userId: user.id, role: "owner" },
          },
        },
      });
    }

    const body = await req.json();
    const { domain, urls, crawlFrequency } = body;

    if (!domain) {
      return NextResponse.json({ error: "Domain is required" }, { status: 400 });
    }

    // Sanitize domain
    const cleanDomain = sanitizeDomain(domain);
    if (!cleanDomain || cleanDomain.length < 3) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
    }

    // Check page limits
    const urlList = urls && Array.isArray(urls) ? urls : [];

    // Validate and sanitize each URL + SSRF check
    const safeUrls: string[] = [];
    for (const rawUrl of urlList) {
      const cleaned = sanitizeUrl(String(rawUrl));
      const check = isUrlSafe(cleaned);
      if (!check.safe) {
        return NextResponse.json({ error: `Blocked URL: ${check.reason}` }, { status: 400 });
      }
      safeUrls.push(cleaned);
    }

    if (safeUrls.length > 0) {
      const pageCheck = await canAddPages(user.id, "", safeUrls.length);
      if (!pageCheck.allowed) {
        return NextResponse.json({ error: pageCheck.reason }, { status: 403 });
      }
    }

    // Create site
    const site = await prisma.site.create({
      data: {
        teamId: team.id,
        domain: cleanDomain,
        crawlFrequency: crawlFrequency || "weekly",
      },
    });

    // Add pages if provided
    if (safeUrls.length > 0) {
      await prisma.page.createMany({
        data: safeUrls.map((url: string) => ({
          siteId: site.id,
          url,
        })),
      });
    }

    return NextResponse.json({ site }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const message = error instanceof Error ? error.message : "";
    const isConflict = message.includes("Unique constraint");
    return NextResponse.json(
      { error: isConflict ? "This domain is already being monitored" : "Failed to add site" },
      { status: isConflict ? 409 : 500 }
    );
  }
}
