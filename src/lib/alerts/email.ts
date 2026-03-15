import { Resend } from "resend";

function getResend() {
  return new Resend(process.env.RESEND_API_KEY || "re_placeholder");
}

interface AlertEmailParams {
  to: string;
  siteDomain: string;
  errorCount: number;
  warningCount: number;
  pageUrl: string;
  errors: { message: string }[];
}

export async function sendAlertEmail({
  to,
  siteDomain,
  errorCount,
  warningCount,
  pageUrl,
  errors,
}: AlertEmailParams) {
  if (!process.env.RESEND_API_KEY) {
    console.log("[Alert Email] Skipping — no RESEND_API_KEY configured");
    return;
  }

  const errorList = errors
    .slice(0, 10)
    .map((e) => `• ${e.message}`)
    .join("\n");

  await getResend().emails.send({
    from: "Schema Monitor <alerts@schemamonitor.io>",
    to,
    subject: `⚠️ ${errorCount} schema error${errorCount !== 1 ? "s" : ""} detected on ${siteDomain}`,
    text: `Schema Monitor detected issues on ${siteDomain}

Page: ${pageUrl}
Errors: ${errorCount}
Warnings: ${warningCount}

Top issues:
${errorList}

View details: ${process.env.NEXTAUTH_URL}/dashboard/sites

---
Schema Monitor — Always-on schema markup monitoring
`,
  });
}

interface DigestEmailParams {
  to: string;
  sites: {
    domain: string;
    status: "green" | "yellow" | "red";
    errorCount: number;
    warningCount: number;
    pagesMonitored: number;
  }[];
}

export async function sendWeeklyDigest({ to, sites }: DigestEmailParams) {
  if (!process.env.RESEND_API_KEY) return;

  const statusEmoji = { green: "🟢", yellow: "🟡", red: "🔴" };
  const siteLines = sites
    .map((s) => `${statusEmoji[s.status]} ${s.domain} — ${s.errorCount} errors, ${s.warningCount} warnings (${s.pagesMonitored} pages)`)
    .join("\n");

  await getResend().emails.send({
    from: "Schema Monitor <digest@schemamonitor.io>",
    to,
    subject: `📊 Weekly Schema Health Report`,
    text: `Weekly Schema Health Report

${siteLines}

View dashboard: ${process.env.NEXTAUTH_URL}/dashboard

---
Schema Monitor — Always-on schema markup monitoring
`,
  });
}
