interface SlackAlertParams {
  webhookUrl: string;
  siteDomain: string;
  pageUrl: string;
  errorCount: number;
  warningCount: number;
  errors: { message: string }[];
}

export async function sendSlackAlert({
  webhookUrl,
  siteDomain,
  pageUrl,
  errorCount,
  warningCount,
  errors,
}: SlackAlertParams) {
  if (!webhookUrl) return;

  const errorList = errors
    .slice(0, 5)
    .map((e) => `• ${e.message}`)
    .join("\n");

  const color = errorCount > 0 ? "#e74c3c" : warningCount > 0 ? "#f39c12" : "#2ecc71";

  const payload = {
    attachments: [
      {
        color,
        fallback: `Schema Monitor: ${errorCount} errors on ${siteDomain}`,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: `Schema Issues Detected — ${siteDomain}`,
            },
          },
          {
            type: "section",
            fields: [
              { type: "mrkdwn", text: `*Page:*\n<${pageUrl}|${pageUrl}>` },
              { type: "mrkdwn", text: `*Errors:* ${errorCount}\n*Warnings:* ${warningCount}` },
            ],
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Top Issues:*\n${errorList}`,
            },
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "View Details" },
                url: `${process.env.NEXTAUTH_URL || "https://schemamonitor.io"}/dashboard`,
              },
            ],
          },
        ],
      },
    ],
  };

  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
