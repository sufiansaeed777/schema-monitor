import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth, getCurrentTeam } from "@/lib/session";
import {
  isValidEmail,
  isValidSlackWebhook,
  rateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security";

const VALID_FREQUENCIES = ["daily", "weekly", "monthly"];
const VALID_SEVERITIES = ["all", "critical", "warning"];

// PATCH /api/sites/[siteId] — update site settings
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const user = await requireAuth();
    const team = await getCurrentTeam();
    const { siteId } = await params;

    // Rate limit: 30 updates per minute per user
    const limit = rateLimit(`site-update:${user.id}`, 30, 60000);
    if (!limit.allowed) return rateLimitResponse();

    if (!team) return NextResponse.json({ error: "No team" }, { status: 403 });

    const site = await prisma.site.findFirst({
      where: { id: siteId, teamId: team.id },
    });
    if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });

    const body = await req.json();
    const { crawlFrequency, slackWebhook, alertEmail, alertSeverity, status } = body;

    // Validate Slack webhook URL
    if (slackWebhook !== undefined && slackWebhook !== null && slackWebhook !== "") {
      if (!isValidSlackWebhook(slackWebhook)) {
        return NextResponse.json(
          { error: "Invalid Slack webhook URL. Must be a hooks.slack.com URL." },
          { status: 400 }
        );
      }
    }

    // Validate alert email
    if (alertEmail !== undefined && alertEmail !== null && alertEmail !== "") {
      if (!isValidEmail(alertEmail)) {
        return NextResponse.json({ error: "Invalid alert email address" }, { status: 400 });
      }
    }

    // Validate crawl frequency
    if (crawlFrequency && !VALID_FREQUENCIES.includes(crawlFrequency)) {
      return NextResponse.json({ error: "Invalid crawl frequency" }, { status: 400 });
    }

    // Validate alert severity
    if (alertSeverity && !VALID_SEVERITIES.includes(alertSeverity)) {
      return NextResponse.json({ error: "Invalid alert severity" }, { status: 400 });
    }

    const updated = await prisma.site.update({
      where: { id: siteId },
      data: {
        ...(crawlFrequency && { crawlFrequency }),
        ...(slackWebhook !== undefined && { slackWebhook: slackWebhook || null }),
        ...(alertEmail !== undefined && { alertEmail: alertEmail || null }),
        ...(alertSeverity && { alertSeverity }),
        ...(status && { status }),
      },
    });

    return NextResponse.json({ site: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

// DELETE /api/sites/[siteId] — delete a site
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ siteId: string }> }
) {
  try {
    const user = await requireAuth();
    const team = await getCurrentTeam();
    const { siteId } = await params;

    // Rate limit: 10 deletes per minute per user
    const limit = rateLimit(`site-delete:${user.id}`, 10, 60000);
    if (!limit.allowed) return rateLimitResponse();

    if (!team) return NextResponse.json({ error: "No team" }, { status: 403 });

    const site = await prisma.site.findFirst({
      where: { id: siteId, teamId: team.id },
    });
    if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });

    await prisma.site.delete({ where: { id: siteId } });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
