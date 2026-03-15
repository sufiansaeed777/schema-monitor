import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Link from "next/link";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Top Nav */}
      <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-7 h-7 bg-emerald-500 rounded-md flex items-center justify-center font-bold text-xs text-white">
                SM
              </div>
              <span className="font-semibold text-white">Schema Monitor</span>
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <Link
                href="/dashboard"
                className="text-gray-400 hover:text-white transition"
              >
                Overview
              </Link>
              <Link
                href="/dashboard/sites"
                className="text-gray-400 hover:text-white transition"
              >
                Sites
              </Link>
              <Link
                href="/dashboard/deprecations"
                className="text-gray-400 hover:text-white transition"
              >
                Deprecations
              </Link>
              <Link
                href="/dashboard/alerts"
                className="text-gray-400 hover:text-white transition"
              >
                Alerts
              </Link>
              <Link
                href="/dashboard/settings"
                className="text-gray-400 hover:text-white transition"
              >
                Settings
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-gray-500 text-sm">{session.user?.email}</span>
            <Link
              href="/api/auth/signout"
              className="text-gray-400 hover:text-white text-sm transition"
            >
              Sign out
            </Link>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
