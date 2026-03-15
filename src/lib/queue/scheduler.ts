import { schedulerQueue } from "./worker";

/**
 * Set up the recurring scheduler job.
 * Runs every hour to check which sites need crawling.
 */
export async function setupScheduler() {
  // Remove any existing repeatable jobs
  const existing = await schedulerQueue.getRepeatableJobs();
  for (const job of existing) {
    await schedulerQueue.removeRepeatableByKey(job.key);
  }

  // Add hourly scheduler check
  await schedulerQueue.add(
    "check-crawl-schedule",
    {},
    {
      repeat: {
        pattern: "0 * * * *", // Every hour at :00
      },
      removeOnComplete: 10,
      removeOnFail: 5,
    }
  );

  console.log("[Scheduler] Recurring job configured: every hour");
}

/**
 * Trigger an immediate crawl for a site (manual crawl button).
 */
export async function triggerImmediateCrawl(siteId: string) {
  const { prisma } = await import("../db");

  const site = await prisma.site.findUnique({
    where: { id: siteId },
    include: { pages: true, team: true },
  });

  if (!site) throw new Error("Site not found");

  const { crawlQueue } = await import("./worker");

  for (const page of site.pages) {
    await crawlQueue.add(
      `manual-crawl-${page.id}`,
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
        priority: 1, // Higher priority than scheduled crawls
        attempts: 3,
        backoff: { type: "exponential", delay: 30000 },
        removeOnComplete: 50,
      }
    );
  }

  return { queued: site.pages.length };
}
