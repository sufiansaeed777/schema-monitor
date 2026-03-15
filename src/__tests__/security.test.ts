import { describe, it, expect } from "vitest";
import {
  isUrlSafe,
  sanitizeUrl,
  sanitizeDomain,
  isValidEmail,
  isStrongPassword,
  rateLimit,
  isValidSlackWebhook,
} from "../lib/security";

describe("isUrlSafe (SSRF protection)", () => {
  it("allows normal https URLs", () => {
    expect(isUrlSafe("https://example.com")).toEqual({ safe: true });
    expect(isUrlSafe("https://www.google.com/search")).toEqual({ safe: true });
    expect(isUrlSafe("http://example.com")).toEqual({ safe: true });
  });

  it("blocks localhost", () => {
    expect(isUrlSafe("http://localhost:3000").safe).toBe(false);
    expect(isUrlSafe("http://localhost/api/secret").safe).toBe(false);
  });

  it("blocks 127.0.0.1", () => {
    expect(isUrlSafe("http://127.0.0.1:8080").safe).toBe(false);
    expect(isUrlSafe("http://127.0.0.1").safe).toBe(false);
  });

  it("blocks private IP ranges", () => {
    expect(isUrlSafe("http://10.0.0.1").safe).toBe(false);
    expect(isUrlSafe("http://172.16.0.1").safe).toBe(false);
    expect(isUrlSafe("http://192.168.1.1").safe).toBe(false);
  });

  it("blocks AWS metadata endpoint", () => {
    expect(isUrlSafe("http://169.254.169.254/latest/meta-data/").safe).toBe(false);
  });

  it("blocks GCP metadata endpoint", () => {
    expect(isUrlSafe("http://metadata.google.internal/computeMetadata/v1/").safe).toBe(false);
  });

  it("blocks .local and .internal domains", () => {
    expect(isUrlSafe("http://myapp.local").safe).toBe(false);
    expect(isUrlSafe("http://db.internal").safe).toBe(false);
    expect(isUrlSafe("http://redis.corp").safe).toBe(false);
  });

  it("blocks non-http protocols", () => {
    expect(isUrlSafe("ftp://example.com").safe).toBe(false);
    expect(isUrlSafe("file:///etc/passwd").safe).toBe(false);
    expect(isUrlSafe("javascript:alert(1)").safe).toBe(false);
  });

  it("blocks docker internal", () => {
    expect(isUrlSafe("http://host.docker.internal:3000").safe).toBe(false);
  });

  it("handles invalid URLs", () => {
    expect(isUrlSafe("not-a-url").safe).toBe(false);
    expect(isUrlSafe("").safe).toBe(false);
  });

  it("blocks 0.0.0.0", () => {
    expect(isUrlSafe("http://0.0.0.0:8080").safe).toBe(false);
  });

  it("blocks IPv6 loopback", () => {
    expect(isUrlSafe("http://[::1]:3000").safe).toBe(false);
  });
});

describe("sanitizeUrl", () => {
  it("trims whitespace", () => {
    expect(sanitizeUrl("  https://example.com  ")).toBe("https://example.com");
  });

  it("removes dangerous characters", () => {
    expect(sanitizeUrl('https://example.com/<script>"')).toBe("https://example.com/script");
  });

  it("passes clean URLs through", () => {
    expect(sanitizeUrl("https://example.com/path?q=1&b=2")).toBe(
      "https://example.com/path?q=1&b=2"
    );
  });
});

describe("sanitizeDomain", () => {
  it("strips protocol", () => {
    expect(sanitizeDomain("https://example.com")).toBe("example.com");
    expect(sanitizeDomain("http://example.com")).toBe("example.com");
  });

  it("strips paths", () => {
    expect(sanitizeDomain("example.com/path/to/page")).toBe("example.com");
  });

  it("lowercases", () => {
    expect(sanitizeDomain("EXAMPLE.COM")).toBe("example.com");
  });

  it("removes special characters", () => {
    expect(sanitizeDomain("exam<ple>.com")).toBe("example.com");
  });
});

describe("isValidEmail", () => {
  it("accepts valid emails", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(isValidEmail("test+tag@gmail.com")).toBe(true);
    expect(isValidEmail("name@sub.domain.com")).toBe(true);
  });

  it("rejects invalid emails", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("notanemail")).toBe(false);
    expect(isValidEmail("@example.com")).toBe(false);
    expect(isValidEmail("user@")).toBe(false);
    expect(isValidEmail("user @example.com")).toBe(false);
  });

  it("rejects overly long emails", () => {
    const longEmail = "a".repeat(250) + "@b.com";
    expect(isValidEmail(longEmail)).toBe(false);
  });
});

describe("isStrongPassword", () => {
  it("accepts strong passwords", () => {
    expect(isStrongPassword("MyPass123").valid).toBe(true);
    expect(isStrongPassword("C0mplexP@ss").valid).toBe(true);
  });

  it("rejects short passwords", () => {
    expect(isStrongPassword("Ab1").valid).toBe(false);
  });

  it("rejects very long passwords", () => {
    expect(isStrongPassword("A1" + "a".repeat(200)).valid).toBe(false);
  });

  it("rejects no lowercase", () => {
    expect(isStrongPassword("MYPASS123").valid).toBe(false);
  });

  it("rejects no uppercase", () => {
    expect(isStrongPassword("mypass123").valid).toBe(false);
  });

  it("rejects no number", () => {
    expect(isStrongPassword("MyPassword").valid).toBe(false);
  });

  it("returns reason for each failure", () => {
    expect(isStrongPassword("short").reason).toBeTruthy();
    expect(isStrongPassword("NOLOW123").reason).toContain("lowercase");
    expect(isStrongPassword("noup1234").reason).toContain("uppercase");
    expect(isStrongPassword("NoNumber").reason).toContain("number");
  });
});

describe("isValidSlackWebhook", () => {
  it("accepts valid Slack webhook URLs", () => {
    expect(isValidSlackWebhook("https://hooks.slack.com/services/T00/B00/xxx")).toBe(true);
  });

  it("rejects non-Slack URLs", () => {
    expect(isValidSlackWebhook("https://evil.com/services/T00/B00/xxx")).toBe(false);
    expect(isValidSlackWebhook("https://hooks.slack.com.evil.com/services/T00")).toBe(false);
  });

  it("rejects non-https", () => {
    expect(isValidSlackWebhook("http://hooks.slack.com/services/T00/B00/xxx")).toBe(false);
  });

  it("rejects invalid URLs", () => {
    expect(isValidSlackWebhook("not-a-url")).toBe(false);
    expect(isValidSlackWebhook("")).toBe(false);
  });
});

describe("rateLimit", () => {
  it("allows requests within limit", () => {
    const result = rateLimit("test-allow", 5, 60000);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("blocks requests over limit", () => {
    const key = "test-block-" + Date.now();
    for (let i = 0; i < 3; i++) {
      rateLimit(key, 3, 60000);
    }
    const result = rateLimit(key, 3, 60000);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("tracks remaining correctly", () => {
    const key = "test-remaining-" + Date.now();
    expect(rateLimit(key, 5, 60000).remaining).toBe(4);
    expect(rateLimit(key, 5, 60000).remaining).toBe(3);
    expect(rateLimit(key, 5, 60000).remaining).toBe(2);
  });

  it("different keys are independent", () => {
    const key1 = "test-independent-a-" + Date.now();
    const key2 = "test-independent-b-" + Date.now();
    rateLimit(key1, 1, 60000);
    const result = rateLimit(key2, 1, 60000);
    expect(result.allowed).toBe(true);
  });
});
