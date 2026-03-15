import { Worker, Queue, type ConnectionOptions } from "bullmq";
import { prisma } from "../db";
import { fetchPage } from "../crawler/fetcher";
import { diffCrawlResults } from "../diff/differ";
import { sendAlertEmail } from "../alerts/email";
import { sendSlackAlert } from "../alerts/slack";
import type { JsonLdBlock } from "@/types/schema";

const connection: ConnectionOptions = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
};

// ─── Queues ─────────────────────────────────────────────────────
export const crawlQueue = new Queue("crawl", { connection });
export const schedulerQueue = new Queue("scheduler", { connection });

// ─── Crawl Worker ───────────────────────────────────────────────
// Processes individual page crawl jobs
export const crawlWorker = new Worker(
  "crawl",
  async (job) => {
    const { pageId, url, siteId, domain, slackWebhook, alertEmail, alertSeverity, teamId } =
      job.data;

    console.log(`[Crawl] Processing ${url}`);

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
    const status =
      result.errors.length > 0 ? "error" : result.warnings.length > 0 ? "warning" : "ok";
    await prisma.page.update({
      where: { id: pageId },
      data: { status, lastCrawl: new Date() },
    });

    // Send alerts for new errors
    const shouldAlert =
      alertSeverity === "all" ||
      (alertSeverity === "warnings" && (result.errors.length > 0 || result.warnings.length > 0)) ||
      (alertSeverity === "errors" && result.errors.length > 0);

    if (shouldAlert && result.errors.length > 0) {
      await prisma.alert.create({
        data: {
          teamId,
          type: "error",
          severity: "critical",
          title: `${result.errors.length} schema error(s) on ${domain}`,
          message: result.errors.map((e) => e.message).join("\n"),
          pageUrl: url,
          siteId,
        },
      });

      if (alertEmail) {
        await sendAlertEmail({
          to: alertEmail,
          siteDomain: domain,
          errorCount: result.errors.length,
          warningCount: result.warnings.length,
          pageUrl: url,
          errors: result.errors,
        }).catch(console.error);
      }

      if (slackWebhook) {
        await sendSlackAlert({
          webhookUrl: slackWebhook,
          siteDomain: domain,
          pageUrl: url,
          errorCount: result.errors.length,
          warningCount: result.warnings.length,
          errors: result.errors,
        }).catch(console.error);
      }
    }

    return { url, status, errors: result.errors.length, warnings: result.warnings.length };
  },
  {
    connection,
    concurrency: 2, // Max 2 concurrent crawls
    limiter: {
      max: 1,
      duration: 5000, // 1 job per 5 seconds per queue
    },
  }
);

// ─── Scheduler Worker ───────────────────────────────────────────
// Checks which sites are due for crawling and enqueues their pages
export const schedulerWorker = new Worker(
  "scheduler",
  async () => {
    console.log("[Scheduler] Checking for sites due for crawling...");

    const now = new Date();
    const sites = await prisma.site.findMany({
      where: { status: "active" },
      include: {
        pages: true,
        team: true,
      },
    });

    for (const site of sites) {
      const isDue = isCrawlDue(site.crawlFrequency, site.pages, now);
      if (!isDue) continue;

      console.log(`[Scheduler] Queuing ${site.pages.length} pages for ${site.domain}`);

      for (const page of site.pages) {
        await crawlQueue.add(
          `crawl-${page.id}`,
          {
            pageId: page.id,
            url: page.url,
            siteId: site.id,
            domain: site.domain,
            slackWebhook: site.slackWebhook,
            alertEmail: site.alertEmail,
            alertSeverity: site.alertSeverity,
            teamId: site.teamId,
          },
          {
            attempts: 3,
            backoff: { type: "exponential", delay: 60000 },
            removeOnComplete: 100,
            removeOnFail: 50,
          }
        );
      }
    }
  },
  { connection }
);

function isCrawlDue(
  frequency: string,
  pages: { lastCrawl: Date | null }[],
  now: Date
): boolean {
  // Find the most recent crawl across all pages
  const lastCrawl = pages
    .map((p) => p.lastCrawl)
    .filter(Boolean)
    .sort((a, b) => b!.getTime() - a!.getTime())[0];

  if (!lastCrawl) return true; // Never crawled

  const hoursSinceLastCrawl = (now.getTime() - lastCrawl.getTime()) / (1000 * 60 * 60);

  switch (frequency) {
    case "daily":
      return hoursSinceLastCrawl >= 24;
    case "weekly":
      return hoursSinceLastCrawl >= 168; // 7 * 24
    case "monthly":
      return hoursSinceLastCrawl >= 720; // 30 * 24
    default:
      return hoursSinceLastCrawl >= 168;
  }
}

// ─── Error Handlers ─────────────────────────────────────────────
crawlWorker.on("failed", (job, err) => {
  console.error(`[Crawl] Job ${job?.id} failed:`, err.message);
});

schedulerWorker.on("failed", (job, err) => {
  console.error(`[Scheduler] Job ${job?.id} failed:`, err.message);
});

crawlWorker.on("completed", (job) => {
  console.log(`[Crawl] Job ${job.id} completed`);
});
