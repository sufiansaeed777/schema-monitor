import { extractJsonLdFromHtml, extractSchemaTypes } from "./extract";
import type { CrawlPageResult } from "@/types/schema";
import { validate } from "../validator/rules";
import { classifyError } from "./errors";
import { isUrlSafeWithDns } from "../security";

/**
 * Lightweight HTTP fetch — try this first before using Playwright.
 * Falls back to Playwright only if no JSON-LD found (likely JS-rendered).
 */
export async function fetchPage(url: string): Promise<CrawlPageResult> {
  const start = Date.now();

  // Validate URL format
  try {
    new URL(url);
  } catch {
    return makeErrorResult(url, start, "Invalid URL format. Must include protocol (https://).");
  }

  // DNS rebinding protection — verify resolved IPs before fetching
  const dnsCheck = await isUrlSafeWithDns(url);
  if (!dnsCheck.safe) {
    return makeErrorResult(url, start, dnsCheck.reason || "URL blocked by security check");
  }

  try {
    // Try lightweight fetch first
    const response = await fetch(url, {
      headers: {
        "User-Agent": "SchemaMonitor/1.0 (+https://schemamonitor.io/bot)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });

    // Handle HTTP errors
    if (response.status === 404) {
      return makeErrorResult(url, start, "Page not found (404). Remove from monitoring or update URL.", response.status);
    }
    if (response.status === 403) {
      return makeErrorResult(url, start, "Access forbidden (403). The site may be blocking our crawler.", response.status);
    }
    if (response.status === 429) {
      return makeErrorResult(url, start, "Rate limited (429). Will retry with backoff.", response.status);
    }
    if (response.status >= 500) {
      return makeErrorResult(url, start, `Server error (${response.status}). Usually temporary.`, response.status);
    }

    // Check content type
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("html") && !contentType.includes("xml")) {
      return makeErrorResult(url, start, `Not an HTML page (content-type: ${contentType})`, response.status);
    }

    const html = await response.text();

    // Check for soft blocks (Cloudflare challenge, CAPTCHA)
    if (isSoftBlocked(html)) {
      return makeErrorResult(url, start, "Page returned a bot challenge (Cloudflare/CAPTCHA). Consider allowlisting our IP.", response.status);
    }

    let jsonLdBlocks = extractJsonLdFromHtml(html);

    // If no JSON-LD found via HTTP, try Playwright for JS-rendered pages
    if (jsonLdBlocks.length === 0) {
      jsonLdBlocks = await fetchWithPlaywright(url);
    }

    const schemaTypes = extractSchemaTypes(jsonLdBlocks);
    const { errors, warnings, info } = validate(jsonLdBlocks);

    return {
      url,
      httpStatus: response.status,
      jsonLdBlocks,
      schemaTypes,
      errors,
      warnings,
      info,
      duration: Date.now() - start,
    };
  } catch (error) {
    const classified = classifyError(
      error instanceof Error ? error : new Error(String(error))
    );

    return {
      url,
      httpStatus: 0,
      jsonLdBlocks: [],
      schemaTypes: [],
      errors: [
        {
          type: "error",
          schemaType: "N/A",
          message: `${classified.message}. ${classified.suggestion}`,
          rule: `fetch-${classified.type}`,
        },
      ],
      warnings: [],
      info: [],
      duration: Date.now() - start,
    };
  }
}

/**
 * Playwright-based fetch for JS-rendered pages.
 */
async function fetchWithPlaywright(url: string) {
  try {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const context = await browser.newContext({
      userAgent: "SchemaMonitor/1.0 (+https://schemamonitor.io/bot)",
    });
    const page = await context.newPage();

    // Block unnecessary resources to speed up
    await page.route("**/*.{png,jpg,jpeg,gif,svg,css,woff,woff2}", (route) =>
      route.abort()
    );

    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    const html = await page.content();

    await context.close();
    await browser.close();

    return extractJsonLdFromHtml(html);
  } catch {
    return [];
  }
}

function makeErrorResult(
  url: string,
  start: number,
  message: string,
  httpStatus: number = 0
): CrawlPageResult {
  return {
    url,
    httpStatus,
    jsonLdBlocks: [],
    schemaTypes: [],
    errors: [{ type: "error", schemaType: "N/A", message, rule: "fetch" }],
    warnings: [],
    info: [],
    duration: Date.now() - start,
  };
}

function isSoftBlocked(html: string): boolean {
  const lower = html.toLowerCase();
  return (
    (lower.includes("cf-browser-verification") ||
      lower.includes("challenge-platform") ||
      lower.includes("captcha-delivery")) &&
    !lower.includes("application/ld+json")
  );
}
