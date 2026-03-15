import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";

interface ValidationItem {
  type: string;
  schemaType: string;
  property?: string;
  message: string;
  rule: string;
}

export default async function PageDetailPage({
  params,
}: {
  params: Promise<{ siteId: string; pageId: string }>;
}) {
  const { siteId, pageId } = await params;

  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      site: true,
      crawlResults: {
        take: 10,
        orderBy: { crawlDate: "desc" },
      },
      schemaDiffs: {
        take: 5,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!page) notFound();

  const latestCrawl = page.crawlResults[0];
  const jsonLd = latestCrawl?.jsonLdRaw;
  const errors = (latestCrawl?.errors as unknown as ValidationItem[]) || [];
  const warnings = (latestCrawl?.warnings as unknown as ValidationItem[]) || [];
  const info = (latestCrawl?.info as unknown as ValidationItem[]) || [];
  const diffs = page.schemaDiffs;

  return (
    <div>
      <Link
        href={`/dashboard/sites/${siteId}`}
        className="text-gray-500 text-sm hover:text-gray-300 transition"
      >
        &larr; {page.site.domain}
      </Link>
      <h1 className="text-xl font-bold text-white mt-1 mb-1 font-mono break-all">{page.url}</h1>
      <p className="text-gray-500 text-sm mb-6">
        Status: <span className={page.status === "error" ? "text-red-400" : page.status === "warning" ? "text-yellow-400" : "text-emerald-400"}>{page.status}</span>
        {" "}&middot; Last crawl: {latestCrawl ? new Date(latestCrawl.crawlDate).toLocaleString() : "Never"}
        {latestCrawl && ` (${latestCrawl.duration}ms)`}
      </p>

      <div className="grid grid-cols-2 gap-6">
        {/* Left: Errors & Warnings */}
        <div className="space-y-4">
          {/* Errors */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-red-400 mb-3">
              Errors ({errors.length})
            </h2>
            {errors.length === 0 ? (
              <p className="text-gray-500 text-sm">No errors found</p>
            ) : (
              <div className="space-y-2">
                {errors.map((err, i) => (
                  <div key={i} className="bg-red-500/5 border border-red-500/10 rounded-lg p-3">
                    <p className="text-sm text-gray-300">{err.message}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {err.schemaType}{err.property && ` → ${err.property}`} &middot; {err.rule}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Warnings */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-yellow-400 mb-3">
              Warnings ({warnings.length})
            </h2>
            {warnings.length === 0 ? (
              <p className="text-gray-500 text-sm">No warnings</p>
            ) : (
              <div className="space-y-2">
                {warnings.map((warn, i) => (
                  <div key={i} className="bg-yellow-500/5 border border-yellow-500/10 rounded-lg p-3">
                    <p className="text-sm text-gray-300">{warn.message}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {warn.schemaType}{warn.property && ` → ${warn.property}`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          {info.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-blue-400 mb-3">
                Info ({info.length})
              </h2>
              <div className="space-y-2">
                {info.map((item, i) => (
                  <div key={i} className="bg-blue-500/5 border border-blue-500/10 rounded-lg p-3">
                    <p className="text-sm text-gray-300">{item.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Change History */}
          {diffs.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-white mb-3">Change History</h2>
              <div className="space-y-2">
                {diffs.map((diff) => {
                  const changes = diff.changesJson as unknown as {
                    changes: { type: string; path: string; schemaType?: string }[];
                    summary: string;
                  };
                  return (
                    <div key={diff.id} className="border border-gray-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          diff.severity === "error" ? "bg-red-500/10 text-red-400" :
                          diff.severity === "warning" ? "bg-yellow-500/10 text-yellow-400" :
                          "bg-gray-800 text-gray-400"
                        }`}>
                          {diff.severity}
                        </span>
                        <span className="text-gray-600 text-xs">
                          {new Date(diff.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-gray-300 text-sm">{changes.summary}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: JSON-LD Viewer */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">
            JSON-LD ({latestCrawl?.schemaTypes?.length || 0} types)
          </h2>
          <div className="flex flex-wrap gap-2 mb-3">
            {latestCrawl?.schemaTypes?.map((type) => (
              <span
                key={type}
                className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-emerald-400 text-xs"
              >
                {type}
              </span>
            ))}
          </div>
          {jsonLd ? (
            <pre className="bg-gray-950 rounded-lg p-4 overflow-auto max-h-[600px] text-sm font-mono text-gray-300">
              {JSON.stringify(jsonLd, null, 2)}
            </pre>
          ) : (
            <p className="text-gray-500 text-sm">No JSON-LD data yet. Run a crawl first.</p>
          )}
        </div>
      </div>

      {/* Crawl History */}
      <div className="mt-6 bg-gray-900 border border-gray-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-white mb-3">Crawl History</h2>
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-gray-500 text-xs font-medium py-2">Date</th>
              <th className="text-left text-gray-500 text-xs font-medium py-2">HTTP</th>
              <th className="text-left text-gray-500 text-xs font-medium py-2">Types</th>
              <th className="text-left text-gray-500 text-xs font-medium py-2">Errors</th>
              <th className="text-left text-gray-500 text-xs font-medium py-2">Warnings</th>
              <th className="text-left text-gray-500 text-xs font-medium py-2">Duration</th>
            </tr>
          </thead>
          <tbody>
            {page.crawlResults.map((crawl) => (
              <tr key={crawl.id} className="border-b border-gray-800/50">
                <td className="py-2 text-gray-300 text-sm">
                  {new Date(crawl.crawlDate).toLocaleString()}
                </td>
                <td className="py-2 text-sm">
                  <span className={crawl.httpStatus === 200 ? "text-emerald-400" : "text-red-400"}>
                    {crawl.httpStatus}
                  </span>
                </td>
                <td className="py-2 text-gray-400 text-sm">
                  {crawl.schemaTypes.join(", ")}
                </td>
                <td className="py-2 text-sm">
                  <span className={(crawl.errors as unknown as unknown[])?.length > 0 ? "text-red-400" : "text-gray-600"}>
                    {(crawl.errors as unknown as unknown[])?.length || 0}
                  </span>
                </td>
                <td className="py-2 text-sm">
                  <span className={(crawl.warnings as unknown as unknown[])?.length > 0 ? "text-yellow-400" : "text-gray-600"}>
                    {(crawl.warnings as unknown as unknown[])?.length || 0}
                  </span>
                </td>
                <td className="py-2 text-gray-500 text-sm">{crawl.duration}ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
