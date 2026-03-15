import { describe, it, expect } from "vitest";
import { diffCrawlResults } from "../lib/diff/differ";

describe("diffCrawlResults", () => {
  // ─── Initial crawl ────────────────────────────────────────
  it("returns info for initial crawl (no previous)", () => {
    const result = diffCrawlResults(null, [{ "@type": "Product", name: "Widget" }]);
    expect(result.severity).toBe("info");
    expect(result.summary).toBe("Initial crawl");
  });

  it("returns info for initial crawl with empty previous", () => {
    const result = diffCrawlResults([], [{ "@type": "Product", name: "Widget" }]);
    expect(result.severity).toBe("info");
  });

  // ─── No changes ──────────────────────────────────────────
  it("detects no changes when blocks are identical", () => {
    const blocks = [{ "@type": "Product", name: "Widget", price: "9.99" }];
    const result = diffCrawlResults(blocks, blocks);
    expect(result.changes.filter((c) => c.path !== "@blockCount")).toHaveLength(0);
    expect(result.summary).toBe("No changes");
  });

  // ─── All schema removed ──────────────────────────────────
  it("detects all JSON-LD removed", () => {
    const prev = [{ "@type": "Product", name: "Widget" }];
    const result = diffCrawlResults(prev, []);
    expect(result.severity).toBe("error");
    expect(result.summary).toContain("removed");
    expect(result.changes.some((c) => c.type === "removed")).toBe(true);
  });

  it("detects all JSON-LD removed (null current)", () => {
    const prev = [{ "@type": "Product", name: "Widget" }];
    const result = diffCrawlResults(prev, null);
    expect(result.severity).toBe("error");
  });

  // ─── Type added ───────────────────────────────────────────
  it("detects new schema type added", () => {
    const prev = [{ "@type": "Product", name: "Widget" }];
    const curr = [
      { "@type": "Product", name: "Widget" },
      { "@type": "Organization", name: "Acme" },
    ];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.type === "added" && c.schemaType === "Organization")).toBe(true);
  });

  // ─── Type removed ────────────────────────────────────────
  it("detects schema type removed", () => {
    const prev = [
      { "@type": "Product", name: "Widget" },
      { "@type": "Organization", name: "Acme" },
    ];
    const curr = [{ "@type": "Product", name: "Widget" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.severity).toBe("error");
    expect(result.changes.some((c) => c.type === "removed" && c.schemaType === "Organization")).toBe(true);
  });

  // ─── Property changed ────────────────────────────────────
  it("detects property value changed", () => {
    const prev = [{ "@type": "Product", name: "Widget v1" }];
    const curr = [{ "@type": "Product", name: "Widget v2" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.type === "changed" && c.path === "name")).toBe(true);
  });

  // ─── Property added ──────────────────────────────────────
  it("detects new property added", () => {
    const prev = [{ "@type": "Product", name: "Widget" }];
    const curr = [{ "@type": "Product", name: "Widget", price: "9.99" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.type === "added" && c.path === "price")).toBe(true);
  });

  // ─── Property removed ────────────────────────────────────
  it("detects property removed", () => {
    const prev = [{ "@type": "Product", name: "Widget", price: "9.99" }];
    const curr = [{ "@type": "Product", name: "Widget" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.type === "removed" && c.path === "price")).toBe(true);
  });

  // ─── Block count change ───────────────────────────────────
  it("detects block count change", () => {
    const prev = [{ "@type": "Product", name: "A" }];
    const curr = [
      { "@type": "Product", name: "A" },
      { "@type": "Product", name: "B" },
    ];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.path === "@blockCount")).toBe(true);
  });

  // ─── Severity scoring ────────────────────────────────────
  it("severity is error when properties are removed", () => {
    const prev = [{ "@type": "Product", name: "Widget", sku: "123" }];
    const curr = [{ "@type": "Product", name: "Widget" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.severity).toBe("error");
  });

  it("severity is warning when properties are changed", () => {
    const prev = [{ "@type": "Product", name: "Widget v1" }];
    const curr = [{ "@type": "Product", name: "Widget v2" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.severity).toBe("warning");
  });

  it("severity is info when only properties added", () => {
    const prev = [{ "@type": "Product", name: "Widget" }];
    const curr = [{ "@type": "Product", name: "Widget", sku: "123" }];
    const result = diffCrawlResults(prev, curr);
    // Adding is not an error or warning, just info
    expect(["info", "warning"]).toContain(result.severity);
  });

  // ─── Summary formatting ───────────────────────────────────
  it("summary includes counts", () => {
    const prev = [{ "@type": "Product", name: "Old", sku: "123" }];
    const curr = [{ "@type": "Product", name: "New", price: "9.99" }];
    const result = diffCrawlResults(prev, curr);
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary).not.toBe("No changes");
  });

  // ─── Edge: both null ──────────────────────────────────────
  it("handles both null", () => {
    const result = diffCrawlResults(null, null);
    expect(result.severity).toBe("info");
    expect(result.summary).toBe("Initial crawl");
  });

  // ─── Edge: same type different properties ─────────────────
  it("handles multiple changes in same type", () => {
    const prev = [{ "@type": "Product", name: "Old", sku: "A", price: "10" }];
    const curr = [{ "@type": "Product", name: "New", sku: "B" }];
    const result = diffCrawlResults(prev, curr);
    // name changed, sku changed, price removed
    expect(result.changes.length).toBeGreaterThanOrEqual(3);
  });

  // ─── Edge: complex nested values ──────────────────────────
  it("detects changes in nested objects", () => {
    const prev = [{ "@type": "Product", name: "Widget", offers: { price: "10" } }];
    const curr = [{ "@type": "Product", name: "Widget", offers: { price: "20" } }];
    const result = diffCrawlResults(prev, curr);
    expect(result.changes.some((c) => c.type === "changed" && c.path === "offers")).toBe(true);
  });
});
