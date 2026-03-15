import { describe, it, expect } from "vitest";
import { classifyError } from "../lib/crawler/errors";

describe("classifyError", () => {
  // ─── Timeout errors ───────────────────────────────────────
  it("classifies timeout errors", () => {
    const result = classifyError(new Error("The operation was aborted due to timeout"));
    expect(result.type).toBe("timeout");
    expect(result.retryable).toBe(true);
  });

  it("classifies AbortError as timeout", () => {
    const result = classifyError(new Error("AbortError: signal timed out"));
    expect(result.type).toBe("timeout");
  });

  // ─── DNS errors ───────────────────────────────────────────
  it("classifies DNS resolution failure", () => {
    const result = classifyError(new Error("getaddrinfo ENOTFOUND example.invalid"));
    expect(result.type).toBe("dns");
    expect(result.retryable).toBe(false);
  });

  it("classifies ENOTFOUND", () => {
    const result = classifyError(new Error("ENOTFOUND"));
    expect(result.type).toBe("dns");
  });

  // ─── SSL errors ───────────────────────────────────────────
  it("classifies SSL certificate errors", () => {
    const result = classifyError(new Error("SSL certificate problem: self signed certificate"));
    expect(result.type).toBe("ssl");
    expect(result.retryable).toBe(false);
  });

  // ─── Bot blocked ──────────────────────────────────────────
  it("classifies 403 as blocked", () => {
    const result = classifyError(new Error("Request failed"), 403);
    expect(result.type).toBe("blocked");
    expect(result.retryable).toBe(true);
  });

  it("classifies Cloudflare blocking", () => {
    const result = classifyError(new Error("Cloudflare blocked the request"));
    expect(result.type).toBe("blocked");
  });

  // ─── Network errors ──────────────────────────────────────
  it("classifies connection refused", () => {
    const result = classifyError(new Error("connect ECONNREFUSED 127.0.0.1:443"));
    expect(result.type).toBe("network");
    expect(result.retryable).toBe(true);
  });

  it("classifies connection reset", () => {
    const result = classifyError(new Error("ECONNRESET"));
    expect(result.type).toBe("network");
  });

  it("classifies socket errors", () => {
    const result = classifyError(new Error("socket hang up"));
    expect(result.type).toBe("network");
  });

  // ─── HTTP status based ────────────────────────────────────
  it("classifies 404", () => {
    const result = classifyError(new Error("Not Found"), 404);
    expect(result.type).toBe("not_found");
    expect(result.retryable).toBe(false);
  });

  it("classifies 429 rate limit", () => {
    const result = classifyError(new Error("Too Many Requests"), 429);
    expect(result.type).toBe("blocked");
    expect(result.retryable).toBe(true);
  });

  it("classifies 500 server error", () => {
    const result = classifyError(new Error("Internal Server Error"), 500);
    expect(result.type).toBe("server_error");
    expect(result.retryable).toBe(true);
  });

  it("classifies 502 server error", () => {
    const result = classifyError(new Error("Bad Gateway"), 502);
    expect(result.type).toBe("server_error");
  });

  it("classifies 503 server error", () => {
    const result = classifyError(new Error("Service Unavailable"), 503);
    expect(result.type).toBe("server_error");
  });

  it("classifies 301 redirect", () => {
    const result = classifyError(new Error("Moved"), 301);
    expect(result.type).toBe("redirect_loop");
    expect(result.retryable).toBe(false);
  });

  // ─── Unknown errors ──────────────────────────────────────
  it("classifies unknown errors", () => {
    const result = classifyError(new Error("Something completely unexpected"));
    expect(result.type).toBe("unknown");
    expect(result.retryable).toBe(true);
  });

  // ─── All results have required fields ─────────────────────
  it("always returns message and suggestion", () => {
    const errors = [
      new Error("timeout"),
      new Error("ENOTFOUND"),
      new Error("SSL cert"),
      new Error("403"),
      new Error("ECONNREFUSED"),
      new Error("random error"),
    ];
    for (const err of errors) {
      const result = classifyError(err);
      expect(result.message).toBeTruthy();
      expect(result.suggestion).toBeTruthy();
      expect(typeof result.retryable).toBe("boolean");
    }
  });
});
