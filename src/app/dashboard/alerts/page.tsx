import { prisma } from "@/lib/db";
import { getCurrentTeam } from "@/lib/session";

export default async function AlertsPage() {
  const team = await getCurrentTeam();

  const alerts = team
    ? await prisma.alert.findMany({
        where: { teamId: team.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      })
    : [];

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Alerts</h1>

      {alerts.length === 0 ? (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-12 text-center">
          <p className="text-gray-400 text-lg mb-2">No alerts yet</p>
          <p className="text-gray-600 text-sm">
            Alerts will appear here when schema issues are detected during crawls.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const borderColor =
              alert.severity === "critical"
                ? "border-red-500/20"
                : alert.severity === "warning"
                ? "border-yellow-500/20"
                : "border-gray-800";

            const iconColor =
              alert.severity === "critical"
                ? "bg-red-500"
                : alert.severity === "warning"
                ? "bg-yellow-500"
                : "bg-blue-500";

            return (
              <div
                key={alert.id}
                className={`bg-gray-900 border ${borderColor} rounded-xl p-5`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-2 ${iconColor}`} />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-white text-sm">{alert.title}</h3>
                      <span className="text-gray-600 text-xs">
                        {new Date(alert.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {alert.pageUrl && (
                      <p className="text-gray-500 text-xs font-mono mt-1">{alert.pageUrl}</p>
                    )}
                    <p className="text-gray-400 text-sm mt-2 whitespace-pre-line line-clamp-3">
                      {alert.message}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      {alert.sentEmail && (
                        <span className="text-gray-600 text-xs">Email sent</span>
                      )}
                      {alert.sentSlack && (
                        <span className="text-gray-600 text-xs">Slack sent</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
