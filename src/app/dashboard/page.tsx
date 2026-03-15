import { prisma } from "@/lib/db";
import { getCurrentTeam } from "@/lib/session";
import Link from "next/link";

export default async function DashboardPage() {
  const team = await getCurrentTeam();

  if (!team) {
    return (
      <div className="text-center py-20">
        <h1 className="text-2xl font-bold text-white mb-4">Welcome to Schema Monitor</h1>
        <p className="text-gray-400 mb-6">Add your first site to start monitoring schema markup.</p>
        <Link
          href="/dashboard/sites"
          className="bg-emerald-500 hover:bg-emerald-600 px-6 py-2.5 rounded-lg font-medium text-white transition"
        >
          Add Your First Site
        </Link>
      </div>
    );
  }

  const sites = await prisma.site.findMany({
    where: { teamId: team.id },
    include: {
      pages: { select: { status: true, lastCrawl: true } },
      _count: { select: { pages: true } },
    },
  });

  const totalPages = sites.reduce((acc, s) => acc + s._count.pages, 0);
  const totalErrors = sites.reduce(
    (acc, s) => acc + s.pages.filter((p) => p.status === "error").length,
    0
  );
  const totalWarnings = sites.reduce(
    (acc, s) => acc + s.pages.filter((p) => p.status === "warning").length,
    0
  );

  const recentAlerts = await prisma.alert.findMany({
    where: { teamId: team.id },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: "Sites", value: sites.length, color: "text-white" },
          { label: "Pages Monitored", value: totalPages, color: "text-white" },
          { label: "Errors", value: totalErrors, color: totalErrors > 0 ? "text-red-400" : "text-emerald-400" },
          { label: "Warnings", value: totalWarnings, color: totalWarnings > 0 ? "text-yellow-400" : "text-emerald-400" },
        ].map((stat) => (
          <div key={stat.label} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <p className="text-gray-500 text-sm">{stat.label}</p>
            <p className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Sites List */}
      <div className="grid grid-cols-1 gap-4 mb-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Sites</h2>
          <Link
            href="/dashboard/sites"
            className="bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-lg text-sm font-medium text-white transition"
          >
            + Add Site
          </Link>
        </div>

        {sites.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center">
            <p className="text-gray-400">No sites yet. Add your first site to start monitoring.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sites.map((site) => {
              const errors = site.pages.filter((p) => p.status === "error").length;
              const warnings = site.pages.filter((p) => p.status === "warning").length;
              const ok = site.pages.filter((p) => p.status === "ok").length;
              const health = errors > 0 ? "red" : warnings > 0 ? "yellow" : "green";
              const healthColors = {
                green: "bg-emerald-500",
                yellow: "bg-yellow-500",
                red: "bg-red-500",
              };
              const lastCrawl = site.pages
                .map((p) => p.lastCrawl)
                .filter(Boolean)
                .sort()
                .pop();

              return (
                <Link
                  key={site.id}
                  href={`/dashboard/sites/${site.id}`}
                  className="flex items-center justify-between bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${healthColors[health]}`} />
                    <div>
                      <p className="font-medium text-white">{site.domain}</p>
                      <p className="text-gray-500 text-sm">
                        {site._count.pages} pages &middot; {site.crawlFrequency} crawl
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-sm">
                    <span className="text-emerald-400">{ok} ok</span>
                    <span className={warnings > 0 ? "text-yellow-400" : "text-gray-600"}>
                      {warnings} warnings
                    </span>
                    <span className={errors > 0 ? "text-red-400" : "text-gray-600"}>
                      {errors} errors
                    </span>
                    <span className="text-gray-600">
                      {lastCrawl ? new Date(lastCrawl).toLocaleDateString() : "Never crawled"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Alerts */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-3">Recent Alerts</h2>
        {recentAlerts.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center">
            <p className="text-gray-400">No alerts yet. Alerts will appear here when issues are detected.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`bg-gray-900 border rounded-xl p-4 ${
                  alert.severity === "critical"
                    ? "border-red-500/20"
                    : alert.severity === "warning"
                    ? "border-yellow-500/20"
                    : "border-gray-800"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-white text-sm font-medium">{alert.title}</p>
                  <span className="text-gray-500 text-xs">
                    {new Date(alert.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-gray-400 text-sm mt-1 line-clamp-1">{alert.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
