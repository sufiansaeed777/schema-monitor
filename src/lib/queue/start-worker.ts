/**
 * Standalone worker process.
 * Run with: npx tsx src/lib/queue/start-worker.ts
 *
 * This runs separately from the Next.js app on a worker server
 * (e.g., Railway, Render, or a VPS).
 */
import "dotenv/config";
import { crawlWorker, schedulerWorker } from "./worker";
import { setupScheduler } from "./scheduler";

async function main() {
  console.log("=================================");
  console.log("Schema Monitor — Worker Started");
  console.log("=================================");
  console.log(`Redis: ${process.env.REDIS_URL || "redis://localhost:6379"}`);
  console.log(`Database: ${process.env.DATABASE_URL?.split("@")[1] || "configured"}`);
  console.log("");

  // Set up recurring scheduler
  await setupScheduler();

  console.log("[Worker] Crawl worker running (concurrency: 2)");
  console.log("[Worker] Scheduler worker running (hourly check)");
  console.log("[Worker] Waiting for jobs...");

  // Graceful shutdown
  const shutdown = async () => {
    console.log("\n[Worker] Shutting down...");
    await crawlWorker.close();
    await schedulerWorker.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Worker failed to start:", err);
  process.exit(1);
});
