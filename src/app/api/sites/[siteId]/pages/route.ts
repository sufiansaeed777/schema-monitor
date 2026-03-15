import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth, getCurrentTeam } from "@/lib/session";
import { isUrlSafe, sanitizeUrl, rateLimit, rateLimitResponse } from "@/lib/security";

// POST /api/sites/[siteId]/pages — add pages to a site
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const user = await requireAuth();
    const team = await getCurrentTeam();
    const { siteId } = await params;

    // Rate limit: 20 page-add requests per minute per user
    const limit = rateLimit(`pages-add:${user.id}`, 20, 60000);
    if (!limit.allowed) return rateLimitResponse();

    if (!team) return NextResponse.json({ error: "No team" }, { status: 403 });

    const site = await prisma.site.findFirst({
      where: { id: siteId, teamId: team.id },
    });
    if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });

    const { urls } = await req.json();
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json({ error: "urls array is required" }, { status: 400 });
    }

    // Validate and sanitize each URL + SSRF check
    const safeUrls: string[] = [];
    for (const rawUrl of urls) {
      const cleaned = sanitizeUrl(String(rawUrl));
      const check = isUrlSafe(cleaned);
      if (!check.safe) {
        return NextResponse.json({ error: `Blocked URL: ${check.reason}` }, { status: 400 });
      }
      safeUrls.push(cleaned);
    }

    // Filter out duplicates
    const existingPages = await prisma.page.findMany({
      where: { siteId },
      select: { url: true },
    });
    const existingUrls = new Set(existingPages.map((p) => p.url));
    const newUrls = safeUrls.filter((u) => !existingUrls.has(u));

    if (newUrls.length > 0) {
      await prisma.page.createMany({
        data: newUrls.map((url: string) => ({
          siteId,
          url,
        })),
      });
    }

    return NextResponse.json({
      added: newUrls.length,
      skipped: safeUrls.length - newUrls.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to add pages" }, { status: 500 });
  }
}
