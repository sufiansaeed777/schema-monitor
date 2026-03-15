"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";

interface SiteData {
  id: string;
  domain: string;
  crawlFrequency: string;
  slackWebhook: string | null;
  alertEmail: string | null;
  alertSeverity: string;
  status: string;
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const [sites, setSites] = useState<SiteData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/sites")
      .then((r) => r.json())
      .then((data) => {
        setSites(data.sites || []);
        setLoading(false);
      });
  }, []);

  async function updateSite(siteId: string, updates: Partial<SiteData>) {
    setSaving(siteId);
    setMessage("");
    try {
      const res = await fetch(`/api/sites/${siteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const data = await res.json();
        setSites((prev) =>
          prev.map((s) => (s.id === siteId ? { ...s, ...data.site } : s))
        );
        setMessage("Settings saved!");
      }
    } catch {
      setMessage("Failed to save");
    } finally {
      setSaving(null);
    }
  }

  async function handleUpgrade(plan: string) {
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      alert("Failed to start checkout");
    }
  }

  if (loading) {
    return (
      <div className="text-gray-400 py-20 text-center">Loading settings...</div>
    );
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-white mb-6">Settings</h1>

      {message && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-emerald-400 text-sm mb-6">
          {message}
        </div>
      )}

      {/* Account */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">Account</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-400">Email</p>
              <p className="text-white">{session?.user?.email}</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-400">Plan</p>
              <p className="text-white capitalize">Free</p>
            </div>
            <button
              onClick={() => handleUpgrade("pro")}
              className="bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-lg text-sm font-medium text-white transition"
            >
              Upgrade to Pro
            </button>
          </div>
        </div>
      </div>

      {/* Per-Site Settings */}
      {sites.map((site) => (
        <SiteSettings
          key={site.id}
          site={site}
          saving={saving === site.id}
          onSave={(updates) => updateSite(site.id, updates)}
        />
      ))}

      {sites.length === 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center">
          <p className="text-gray-400">No sites to configure. Add a site first.</p>
        </div>
      )}
    </div>
  );
}

function SiteSettings({
  site,
  saving,
  onSave,
}: {
  site: SiteData;
  saving: boolean;
  onSave: (updates: Partial<SiteData>) => void;
}) {
  const [frequency, setFrequency] = useState(site.crawlFrequency);
  const [slack, setSlack] = useState(site.slackWebhook || "");
  const [email, setEmail] = useState(site.alertEmail || "");
  const [severity, setSeverity] = useState(site.alertSeverity);

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
      <h2 className="text-lg font-semibold text-white mb-4">{site.domain}</h2>

      <div className="space-y-4">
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

        <div>
          <label className="block text-sm text-gray-400 mb-1">Alert Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alerts@yourteam.com"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-1">Slack Webhook URL</label>
          <input
            type="url"
            value={slack}
            onChange={(e) => setSlack(e.target.value)}
            placeholder="https://hooks.slack.com/services/..."
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-emerald-500 transition"
          />
          <p className="text-gray-600 text-xs mt-1">
            Create an incoming webhook at api.slack.com/apps
          </p>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-1">Alert Severity</label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition"
          >
            <option value="errors">Errors only</option>
            <option value="warnings">Errors + Warnings</option>
            <option value="all">All changes</option>
          </select>
        </div>

        <button
          onClick={() =>
            onSave({
              crawlFrequency: frequency,
              slackWebhook: slack || null,
              alertEmail: email || null,
              alertSeverity: severity,
            })
          }
          disabled={saving}
          className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 px-6 py-2 rounded-lg text-sm font-medium text-white transition"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
