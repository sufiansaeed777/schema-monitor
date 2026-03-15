import { NextRequest, NextResponse } from "next/server";
import { resolve } from "dns/promises";

// ─── SSRF Protection ────────────────────────────────────────────
const BLOCKED_HOSTS = [
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "169.254.169.254", // AWS metadata
  "metadata.google.internal", // GCP metadata
  "10.",
  "172.16.",
  "172.17.",
  "172.18.",
  "172.19.",
  "172.20.",
  "172.21.",
  "172.22.",
  "172.23.",
  "172.24.",
  "172.25.",
  "172.26.",
  "172.27.",
  "172.28.",
  "172.29.",
  "172.30.",
  "172.31.",
  "192.168.",
];

function isPrivateIp(ip: string): boolean {
  // IPv4 private/reserved ranges
  if (
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("127.") ||
    ip.startsWith("0.") ||
    ip === "0.0.0.0" ||
    ip.startsWith("169.254.")
  ) {
    return true;
  }
  // 172.16.0.0 - 172.31.255.255
  if (ip.startsWith("172.")) {
    const second = parseInt(ip.split(".")[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  // IPv6 loopback and private
  if (ip === "::1" || ip.startsWith("fe80:") || ip.startsWith("fc00:") || ip.startsWith("fd")) {
    return true;
  }
  return false;
}

export function isUrlSafe(url: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(url);

    // Must be http or https
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { safe: false, reason: "Only http and https URLs are allowed" };
    }

    // Block internal/private IPs
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, ""); // strip IPv6 brackets
    for (const blocked of BLOCKED_HOSTS) {
      if (hostname === blocked || hostname.startsWith(blocked)) {
        return { safe: false, reason: "Internal/private URLs are not allowed" };
      }
    }

    // Block common internal hostnames
    if (
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".corp") ||
      hostname === "host.docker.internal"
    ) {
      return { safe: false, reason: "Internal hostnames are not allowed" };
    }

    // Must have a valid TLD (at least one dot)
    if (!hostname.includes(".") && hostname !== "localhost") {
      return { safe: false, reason: "URL must have a valid domain" };
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: "Invalid URL format" };
  }
}

/**
 * DNS rebinding protection: resolve hostname and check resolved IPs.
 * Call this before making any outbound HTTP request.
 */
export async function isUrlSafeWithDns(url: string): Promise<{ safe: boolean; reason?: string }> {
  const basicCheck = isUrlSafe(url);
  if (!basicCheck.safe) return basicCheck;

  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "");

    // If hostname is already an IP, check it directly
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":")) {
      if (isPrivateIp(hostname)) {
        return { safe: false, reason: "Internal/private URLs are not allowed" };
      }
      return { safe: true };
    }

    // Resolve DNS and check all returned IPs
    const addresses = await resolve(hostname).catch(() => [] as string[]);
    for (const ip of addresses) {
      if (isPrivateIp(ip)) {
        return { safe: false, reason: "URL resolves to a private/internal IP address" };
      }
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: "Could not verify URL safety" };
  }
}

export function isValidSlackWebhook(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "hooks.slack.com" || parsed.hostname.endsWith(".hooks.slack.com"))
    );
  } catch {
    return false;
  }
}

// ─── Rate Limiting ──────────────────────────────────────────────
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(
  identifier: string,
  maxRequests: number = 20,
  windowMs: number = 60000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(identifier);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count };
}

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore) {
    if (now > entry.resetAt) {
      rateLimitStore.delete(key);
    }
  }
}, 300000);

// ─── Request helpers ────────────────────────────────────────────
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export function rateLimitResponse() {
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429 }
  );
}

// ─── Input Validation ───────────────────────────────────────────
export function sanitizeUrl(url: string): string {
  return url.trim().replace(/[<>"'`;]/g, "");
}

export function sanitizeDomain(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/[^a-z0-9.-]/g, "");
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function isStrongPassword(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: "Password must be at least 8 characters" };
  }
  if (password.length > 128) {
    return { valid: false, reason: "Password must be less than 128 characters" };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: "Password must contain a lowercase letter" };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: "Password must contain an uppercase letter" };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, reason: "Password must contain a number" };
  }
  return { valid: true };
}
