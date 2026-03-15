import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { CrawlButton } from "@/components/crawl-button";

export default async function SiteDetailPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;

  const site = await prisma.site.findUnique({
    where: { id: siteId },
    include: {
      pages: {
        include: {
          crawlResults: {
            take: 1,
            orderBy: { crawlDate: "desc" },
            select: {
              schemaTypes: true,
              errors: true,
              warnings: true,
              crawlDate: true,
              duration: true,
            },
          },
        },
        orderBy: { status: "asc" },
      },
    },
  });

  if (!site) notFound();

  const errors = site.pages.filter((p) => p.status === "error").length;
  const warnings = site.pages.filter((p) => p.status === "warning").length;
  const ok = site.pages.filter((p) => p.status === "ok").length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/dashboard" className="text-gray-500 text-sm hover:text-gray-300 transition">
            &larr; Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-white mt-1">{site.domain}</h1>
          <p className="text-gray-500 text-sm">
            {site.pages.length} pages &middot; {site.crawlFrequency} crawl &middot;{" "}
            {site.status}
          </p>
        </div>
        <CrawlButton siteId={site.id} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-gray-500 text-sm">Total Pages</p>
          <p className="text-2xl font-bold text-white">{site.pages.length}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-gray-500 text-sm">Healthy</p>
          <p className="text-2xl font-bold text-emerald-400">{ok}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-gray-500 text-sm">Warnings</p>
          <p className={`text-2xl font-bold ${warnings > 0 ? "text-yellow-400" : "text-gray-600"}`}>
            {warnings}
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-gray-500 text-sm">Errors</p>
          <p className={`text-2xl font-bold ${errors > 0 ? "text-red-400" : "text-gray-600"}`}>
            {errors}
          </p>
        </div>
      </div>

      {/* Pages Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">URL</th>
              <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">Status</th>
              <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">Schema Types</th>
              <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">Errors</th>
              <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">Last Crawl</th>
            </tr>
          </thead>
          <tbody>
            {site.pages.map((page) => {
              const latestCrawl = page.crawlResults[0];
              const errorCount = latestCrawl
                ? (latestCrawl.errors as unknown as unknown[])?.length || 0
                : 0;
              const warningCount = latestCrawl
                ? (latestCrawl.warnings as unknown as unknown[])?.length || 0
                : 0;

              const statusColors = {
                ok: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
                error: "bg-red-500/10 text-red-400 border-red-500/20",
                pending: "bg-gray-500/10 text-gray-400 border-gray-500/20",
              };

              return (
                <tr key={page.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                  <td className="px-5 py-3">
                    <Link
                      href={`/dashboard/sites/${site.id}/${page.id}`}
                      className="text-white hover:text-emerald-400 transition text-sm font-mono"
                    >
                      {page.url.replace(/^https?:\/\//, "").slice(0, 60)}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-xs border ${
                        statusColors[page.status as keyof typeof statusColors] || statusColors.pending
                      }`}
                    >
                      {page.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1">
                      {latestCrawl?.schemaTypes?.slice(0, 3).map((type) => (
                        <span
                          key={type}
                          className="text-xs bg-gray-800 text-gray-300 px-2 py-0.5 rounded"
                        >
                          {type}
                        </span>
                      ))}
                      {(latestCrawl?.schemaTypes?.length || 0) > 3 && (
                        <span className="text-xs text-gray-500">
                          +{latestCrawl!.schemaTypes.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-sm">
                    {errorCount > 0 && (
                      <span className="text-red-400">{errorCount} errors</span>
                    )}
                    {errorCount > 0 && warningCount > 0 && <span className="text-gray-600">, </span>}
                    {warningCount > 0 && (
                      <span className="text-yellow-400">{warningCount} warnings</span>
                    )}
                    {errorCount === 0 && warningCount === 0 && latestCrawl && (
                      <span className="text-emerald-400">Clean</span>
                    )}
                    {!latestCrawl && <span className="text-gray-600">—</span>}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-500">
                    {latestCrawl
                      ? new Date(latestCrawl.crawlDate).toLocaleDateString()
                      : "Never"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {site.pages.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No pages added yet. Add URLs to start monitoring.
          </div>
        )}
      </div>
    </div>
  );
}
