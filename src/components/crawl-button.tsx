"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CrawlButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleCrawl() {
    setLoading(true);
    try {
      await fetch("/api/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      router.refresh();
    } catch {
      alert("Crawl failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleCrawl}
      disabled={loading}
      className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium text-white transition"
    >
      {loading ? "Crawling..." : "Crawl Now"}
    </button>
  );
}
