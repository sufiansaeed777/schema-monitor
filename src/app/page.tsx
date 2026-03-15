"use client";

import { useState } from "react";
import Link from "next/link";

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResult | null>(null);

  interface SchemaError {
    type: string;
    schemaType: string;
    property?: string;
    message: string;
    rule: string;
  }

  interface AuditResult {
    result: {
      url: string;
      httpStatus: number;
      schemaTypes: string[];
      errors: SchemaError[];
      warnings: SchemaError[];
      info: SchemaError[];
      duration: number;
    };
  }

  async function runAudit() {
    if (!url) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      alert("Audit failed. Please check the URL and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center font-bold text-sm">
            SM
          </div>
          <span className="font-semibold text-lg">Schema Monitor</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-gray-400 hover:text-white transition">
            Log in
          </Link>
          <Link
            href="/register"
            className="bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-lg font-medium transition"
          >
            Start Free
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-block px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 text-sm mb-6">
          Google deprecated 7 schema types in Jan 2026 — are you affected?
        </div>
        <h1 className="text-5xl md:text-6xl font-bold leading-tight mb-6">
          Catch schema markup errors
          <br />
          <span className="text-emerald-400">before you lose rich results</span>
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
          Always-on monitoring that detects schema errors, deprecations, and drift across all your
          sites. Get alerts via Slack and email before traffic drops.
        </p>

        {/* Free Audit Tool */}
        <div className="max-w-xl mx-auto">
          <div className="flex gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://yoursite.com/product-page"
              className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition"
              onKeyDown={(e) => e.key === "Enter" && runAudit()}
            />
            <button
              onClick={runAudit}
              disabled={loading || !url}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 px-6 py-3 rounded-lg font-medium transition whitespace-nowrap"
            >
              {loading ? "Scanning..." : "Free Audit"}
            </button>
          </div>
          <p className="text-gray-500 text-sm mt-2">
            Paste any page URL to check its JSON-LD schema markup. Try product pages, articles, or recipes.
          </p>
        </div>
      </section>

      {/* Audit Results */}
      {result && result.result && (
        <section className="max-w-4xl mx-auto px-6 pb-16">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Audit Results</h2>
              <span className="text-gray-500 text-sm">{result.result.duration}ms</span>
            </div>

            {/* Schema Types Found */}
            <div className="mb-4">
              <h3 className="text-sm text-gray-400 mb-2">Schema Types Found</h3>
              <div className="flex flex-wrap gap-2">
                {result.result.schemaTypes.length > 0 ? (
                  result.result.schemaTypes.map((type) => (
                    <span
                      key={type}
                      className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 text-sm"
                    >
                      {type}
                    </span>
                  ))
                ) : (
                  <span className="text-gray-500">No schema markup found on this page</span>
                )}
              </div>
            </div>

            {/* Errors */}
            {result.result.errors.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm text-red-400 mb-2">
                  Errors ({result.result.errors.length})
                </h3>
                <div className="space-y-2">
                  {result.result.errors.map((error, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 bg-red-500/5 border border-red-500/10 rounded-lg p-3"
                    >
                      <span className="text-red-500 mt-0.5">&#x2716;</span>
                      <div>
                        <span className="text-sm text-gray-300">{error.message}</span>
                        <div className="text-xs text-gray-500 mt-1">
                          {error.schemaType}
                          {error.property && ` → ${error.property}`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warnings */}
            {result.result.warnings.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm text-yellow-400 mb-2">
                  Warnings ({result.result.warnings.length})
                </h3>
                <div className="space-y-2">
                  {result.result.warnings.map((warning, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 bg-yellow-500/5 border border-yellow-500/10 rounded-lg p-3"
                    >
                      <span className="text-yellow-500 mt-0.5">&#x26A0;</span>
                      <div>
                        <span className="text-sm text-gray-300">{warning.message}</span>
                        <div className="text-xs text-gray-500 mt-1">
                          {warning.schemaType}
                          {warning.property && ` → ${warning.property}`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* CTA */}
            <div className="mt-6 pt-4 border-t border-gray-800 text-center">
              <p className="text-gray-400 mb-3">
                Want to monitor this page automatically? Get alerts when schema breaks.
              </p>
              <Link
                href="/register"
                className="inline-block bg-emerald-500 hover:bg-emerald-600 px-6 py-2 rounded-lg font-medium transition"
              >
                Start Free Monitoring
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">
          Everything you need to protect your rich results
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              title: "Scheduled Crawling",
              desc: "Daily or weekly crawls across all your sites. Playwright-powered to handle JavaScript-rendered JSON-LD.",
              icon: "\uD83D\uDD0D",
            },
            {
              title: "Validation Engine",
              desc: "Validates against Google's rich result requirements. Catches required properties, deprecated types, and syntax errors.",
              icon: "\u2705",
            },
            {
              title: "Schema Drift Detection",
              desc: "Compares each crawl against the previous one. Detects removed properties, changed values, and new errors.",
              icon: "\uD83D\uDCC8",
            },
            {
              title: "Deprecation Tracker",
              desc: "Monitors Google and schema.org changes. Auto-flags your affected pages when types are deprecated.",
              icon: "\u26A0\uFE0F",
            },
            {
              title: "Slack & Email Alerts",
              desc: "Immediate notifications when issues are detected. Per-site channel routing for agencies.",
              icon: "\uD83D\uDD14",
            },
            {
              title: "Multi-Site Dashboard",
              desc: "All your sites in one view with health scores, error counts, and trend tracking. Built for agencies.",
              icon: "\uD83D\uDCCA",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-gray-700 transition"
            >
              <div className="text-2xl mb-3">{feature.icon}</div>
              <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
              <p className="text-gray-400 text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-4xl mx-auto px-6 py-20 border-t border-gray-800">
        <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              step: "1",
              title: "Add your sites",
              desc: "Enter your domain and we auto-discover pages from your sitemap. Or paste URLs manually.",
            },
            {
              step: "2",
              title: "We crawl & validate",
              desc: "Our engine crawls each page, extracts JSON-LD, and validates against Google's requirements.",
            },
            {
              step: "3",
              title: "Get alerted instantly",
              desc: "When schema breaks, you get a Slack or email alert with exactly what changed and how to fix it.",
            },
          ].map((item) => (
            <div key={item.step} className="text-center">
              <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 font-bold mx-auto mb-4">
                {item.step}
              </div>
              <h3 className="font-semibold text-lg text-white mb-2">{item.title}</h3>
              <p className="text-gray-400 text-sm">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Who It's For */}
      <section className="max-w-4xl mx-auto px-6 py-20 border-t border-gray-800">
        <h2 className="text-3xl font-bold text-center mb-4">Built for SEO professionals</h2>
        <p className="text-gray-400 text-center mb-12">
          Anyone who manages schema markup across multiple pages or sites.
        </p>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-2">SEO Agencies</h3>
            <p className="text-gray-400 text-sm mb-3">
              Managing schema across 5-50 client sites? Know the moment something breaks instead of discovering it weeks later in GSC.
            </p>
            <ul className="space-y-1.5 text-sm text-gray-400">
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Multi-site dashboard</li>
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Per-client Slack channels</li>
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Team access</li>
            </ul>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-2">In-House SEO Teams</h3>
            <p className="text-gray-400 text-sm mb-3">
              Content editors change pages but forget to update schema. Catch drift before it costs you traffic.
            </p>
            <ul className="space-y-1.5 text-sm text-gray-400">
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Drift detection on every crawl</li>
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Deprecation alerts</li>
              <li className="flex items-center gap-2"><span className="text-emerald-500">&#10003;</span> Change history per page</li>
            </ul>
          </div>
        </div>
      </section>

      {/* The Problem */}
      <section className="max-w-4xl mx-auto px-6 py-20 border-t border-gray-800">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 md:p-12">
          <h2 className="text-2xl font-bold text-white mb-4">
            Schema markup silently breaks. You find out weeks later.
          </h2>
          <div className="space-y-3 text-gray-400">
            <p>A content editor updates product text but forgets to update JSON-LD. A developer redesigns a page template and removes the schema block. Google deprecates a schema type overnight.</p>
            <p>The result? Star ratings, prices, FAQs, and event dates <span className="text-red-400">silently disappear</span> from Google search. By the time you notice in Search Console — days or weeks later — you&apos;ve already lost traffic.</p>
            <p className="text-white font-medium">Schema Monitor catches these issues in hours, not weeks.</p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-6xl mx-auto px-6 py-20 border-t border-gray-800" id="pricing">
        <h2 className="text-3xl font-bold text-center mb-4">Simple, transparent pricing</h2>
        <p className="text-gray-400 text-center mb-12">Start free. Upgrade when you need more.</p>
        <div className="grid md:grid-cols-4 gap-6">
          {[
            {
              name: "Free",
              price: "$0",
              features: ["1 site", "50 pages", "Monthly crawl", "Email alerts"],
              cta: "Get Started",
              popular: false,
            },
            {
              name: "Starter",
              price: "$29",
              features: ["1 site", "500 pages", "Weekly crawls", "Email alerts"],
              cta: "Start Free Trial",
              popular: false,
            },
            {
              name: "Pro",
              price: "$69",
              features: [
                "5 sites",
                "2,000 pages",
                "Daily crawls",
                "Slack + Email",
                "Deprecation alerts",
              ],
              cta: "Start Free Trial",
              popular: true,
            },
            {
              name: "Agency",
              price: "$149",
              features: [
                "20 sites",
                "10,000 pages",
                "Daily crawls",
                "Team members",
                "Priority support",
              ],
              cta: "Start Free Trial",
              popular: false,
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`bg-gray-900 border rounded-xl p-6 ${
                plan.popular ? "border-emerald-500 ring-1 ring-emerald-500" : "border-gray-800"
              }`}
            >
              {plan.popular && (
                <span className="text-emerald-400 text-xs font-semibold uppercase mb-2 block">
                  Most Popular
                </span>
              )}
              <h3 className="font-semibold text-lg">{plan.name}</h3>
              <div className="mt-2 mb-4">
                <span className="text-3xl font-bold">{plan.price}</span>
                {plan.price !== "$0" && <span className="text-gray-500">/mo</span>}
              </div>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-gray-300">
                    <span className="text-emerald-500">&#10003;</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/register"
                className={`block text-center py-2 rounded-lg font-medium transition ${
                  plan.popular
                    ? "bg-emerald-500 hover:bg-emerald-600"
                    : "bg-gray-800 hover:bg-gray-700"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-8 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-gray-500 text-sm">
          <span>Schema Monitor by SOFTEEFI</span>
          <div className="flex gap-6">
            <Link href="#pricing" className="hover:text-gray-300">
              Pricing
            </Link>
            <Link href="/login" className="hover:text-gray-300">
              Log in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
