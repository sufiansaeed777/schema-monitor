"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AddSitePage() {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [urls, setUrls] = useState("");
  const [frequency, setFrequency] = useState("weekly");
  const [loading, setLoading] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [error, setError] = useState("");

  async function discoverUrls() {
    if (!domain) return;
    setDiscovering(true);
    setError("");
    try {
      const res = await fetch("/api/sites/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain }),
      });
      const data = await res.json();
      if (data.urls && data.urls.length > 0) {
        setUrls(data.urls.join("\n"));
      } else {
        setError("No URLs found in sitemap. Add URLs manually.");
      }
    } catch {
      setError("Sitemap discovery failed. Add URLs manually.");
    } finally {
      setDiscovering(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const urlList = urls
        .split("\n")
        .map((u) => u.trim())
        .filter((u) => u.length > 0);

      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain,
          urls: urlList,
          crawlFrequency: frequency,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to add site");
        setLoading(false);
        return;
      }

      const data = await res.json();
      router.push(`/dashboard/sites/${data.site.id}`);
    } catch {
      setError("Something went wrong");
      setLoading(false);
    }
  }

  const urlCount = urls
    .split("\n")
    .filter((u) => u.trim().length > 0).length;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-white mb-6">Add a Site</h1>

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-400 mb-1">Domain</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="example.com"
                required
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition"
              />
              <button
                type="button"
                onClick={discoverUrls}
                disabled={discovering || !domain}
                className="bg-gray-800 hover:bg-gray-700 border border-gray-700 disabled:opacity-50 px-4 py-2.5 rounded-lg text-sm text-gray-300 transition whitespace-nowrap"
              >
                {discovering ? "Discovering..." : "Auto-Discover from Sitemap"}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm text-gray-400">
                URLs to Monitor (one per line)
              </label>
              {urlCount > 0 && (
                <span className="text-xs text-gray-500">{urlCount} URLs</span>
              )}
            </div>
            <textarea
              value={urls}
              onChange={(e) => setUrls(e.target.value)}
              placeholder={"https://example.com/\nhttps://example.com/products\nhttps://example.com/about"}
              rows={8}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition font-mono text-sm"
            />
            <p className="text-gray-600 text-xs mt-1">
              You can also add URLs later. Free plan: up to 50 pages.
            </p>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Crawl Frequency</label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || !domain}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 py-2.5 rounded-lg font-medium text-white transition"
          >
            {loading ? "Adding site..." : "Add Site & Start Monitoring"}
          </button>
        </form>
      </div>
    </div>
  );
}
