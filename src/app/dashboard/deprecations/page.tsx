import { SCHEMA_RULES, getDeprecatedTypes } from "@/lib/validator/schema-rules";
import { prisma } from "@/lib/db";
import { getCurrentTeam } from "@/lib/session";

export default async function DeprecationsPage() {
  const team = await getCurrentTeam();
  const deprecatedTypes = getDeprecatedTypes();

  // Find affected pages
  let affectedPages: { url: string; schemaTypes: string[]; siteId: string; siteDomain: string }[] = [];
  if (team) {
    const sites = await prisma.site.findMany({
      where: { teamId: team.id },
      include: {
        pages: {
          include: {
            crawlResults: {
              take: 1,
              orderBy: { crawlDate: "desc" },
              select: { schemaTypes: true },
            },
          },
        },
      },
    });

    for (const site of sites) {
      for (const page of site.pages) {
        const types = page.crawlResults[0]?.schemaTypes || [];
        const deprecated = types.filter((t) =>
          deprecatedTypes.some((d) => d.type === t)
        );
        if (deprecated.length > 0) {
          affectedPages.push({
            url: page.url,
            schemaTypes: deprecated,
            siteId: site.id,
            siteDomain: site.domain,
          });
        }
      }
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-2">Deprecation Tracker</h1>
      <p className="text-gray-400 mb-8">
        Track deprecated schema types and properties. Pages using deprecated types will lose rich results.
      </p>

      {/* Deprecated Types */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-white mb-4">Deprecated Schema Types</h2>
        <div className="space-y-3">
          {deprecatedTypes.map((type) => (
            <div
              key={type.type}
              className="bg-gray-900 border border-red-500/20 rounded-xl p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-white">{type.type}</h3>
                  <p className="text-gray-400 text-sm mt-1">
                    Deprecated by Google on {type.deprecatedDate}. Rich results will no longer be generated for this type.
                  </p>
                </div>
                <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-3 py-1 rounded-full text-xs">
                  Deprecated
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Affected Pages */}
      {affectedPages.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">
            Your Affected Pages ({affectedPages.length})
          </h2>
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">Site</th>
                  <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">URL</th>
                  <th className="text-left text-gray-500 text-sm font-medium px-5 py-3">
                    Deprecated Types
                  </th>
                </tr>
              </thead>
              <tbody>
                {affectedPages.map((page, i) => (
                  <tr key={i} className="border-b border-gray-800/50">
                    <td className="px-5 py-3 text-gray-300 text-sm">{page.siteDomain}</td>
                    <td className="px-5 py-3 text-white text-sm font-mono">{page.url}</td>
                    <td className="px-5 py-3">
                      {page.schemaTypes.map((t) => (
                        <span
                          key={t}
                          className="inline-block bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-xs mr-1"
                        >
                          {t}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* All Supported Types */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">
          All Monitored Schema Types ({SCHEMA_RULES.length})
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {SCHEMA_RULES.filter((r) => !r.deprecated).map((rule) => (
            <div
              key={rule.type}
              className="bg-gray-900 border border-gray-800 rounded-lg p-4"
            >
              <h3 className="font-medium text-white text-sm">{rule.type}</h3>
              <p className="text-gray-500 text-xs mt-1">
                {rule.requiredProperties.length} required &middot;{" "}
                {rule.recommendedProperties.length} recommended
              </p>
              <span
                className={`inline-block mt-2 text-xs px-2 py-0.5 rounded ${
                  rule.googleSupported
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-gray-800 text-gray-500"
                }`}
              >
                {rule.googleSupported ? "Google Supported" : "Not Tracked"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
