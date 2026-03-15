import { describe, it, expect } from "vitest";
import { validate } from "../lib/validator/rules";

describe("validate", () => {
  // ─── Parse Errors ───────────────────────────────────────────
  it("flags parse errors", () => {
    const result = validate([{ "@type": "__PARSE_ERROR__", _raw: "{bad json" }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rule).toBe("json-parse");
  });

  // ─── @context validation ────────────────────────────────────
  it("warns when @context is missing", () => {
    const result = validate([{ "@type": "Product", name: "Widget" }]);
    expect(result.warnings.some((w) => w.rule === "context-missing")).toBe(true);
  });

  it("warns when @context is not schema.org", () => {
    const result = validate([
      { "@context": "https://example.com", "@type": "Product", name: "Widget" },
    ]);
    expect(result.warnings.some((w) => w.rule === "context-invalid")).toBe(true);
  });

  it("suggests https when using http schema.org", () => {
    const result = validate([
      { "@context": "http://schema.org", "@type": "Product", name: "Widget" },
    ]);
    expect(result.info.some((i) => i.rule === "context-http")).toBe(true);
  });

  it("accepts valid https://schema.org context", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product", name: "Widget" },
    ]);
    expect(result.warnings.filter((w) => w.rule === "context-missing")).toHaveLength(0);
    expect(result.warnings.filter((w) => w.rule === "context-invalid")).toHaveLength(0);
  });

  // ─── @type validation ──────────────────────────────────────
  it("errors when @type is missing", () => {
    const result = validate([{ "@context": "https://schema.org", name: "Test" }]);
    expect(result.errors.some((e) => e.rule === "type-missing")).toBe(true);
  });

  // ─── Required properties ──────────────────────────────────
  it("errors on missing required properties for Product", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product" },
    ]);
    expect(result.errors.some((e) => e.property === "name" && e.rule === "required-property-missing")).toBe(true);
  });

  it("passes when all required properties present for Product", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product", name: "Widget" },
    ]);
    const requiredErrors = result.errors.filter((e) => e.rule === "required-property-missing");
    expect(requiredErrors).toHaveLength(0);
  });

  it("errors on missing required properties for Article", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Article" },
    ]);
    expect(result.errors.some((e) => e.property === "headline")).toBe(true);
    expect(result.errors.some((e) => e.property === "author")).toBe(true);
    expect(result.errors.some((e) => e.property === "datePublished")).toBe(true);
  });

  it("errors on missing required properties for Event", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Event" },
    ]);
    expect(result.errors.some((e) => e.property === "name")).toBe(true);
    expect(result.errors.some((e) => e.property === "startDate")).toBe(true);
    expect(result.errors.some((e) => e.property === "location")).toBe(true);
  });

  it("errors on missing required properties for Recipe", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Recipe" },
    ]);
    expect(result.errors.some((e) => e.property === "name")).toBe(true);
    expect(result.errors.some((e) => e.property === "image")).toBe(true);
  });

  it("errors on missing required properties for JobPosting", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "JobPosting" },
    ]);
    expect(result.errors.some((e) => e.property === "title")).toBe(true);
    expect(result.errors.some((e) => e.property === "description")).toBe(true);
    expect(result.errors.some((e) => e.property === "datePosted")).toBe(true);
    expect(result.errors.some((e) => e.property === "hiringOrganization")).toBe(true);
  });

  // ─── Recommended properties ────────────────────────────────
  it("warns on missing recommended properties for Product", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product", name: "Widget" },
    ]);
    expect(result.warnings.some((w) => w.property === "image")).toBe(true);
    expect(result.warnings.some((w) => w.property === "description")).toBe(true);
  });

  it("no warnings when all recommended properties present", () => {
    const result = validate([
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Widget",
        image: "https://example.com/img.jpg",
        description: "A great widget",
        sku: "SKU123",
        brand: { "@type": "Brand", name: "Acme" },
        offers: { "@type": "Offer", price: "9.99" },
        review: { "@type": "Review", author: { "@type": "Person", name: "Joe" } },
        aggregateRating: { "@type": "AggregateRating", ratingValue: "4.5", ratingCount: "100" },
      },
    ]);
    const recWarnings = result.warnings.filter((w) => w.rule === "recommended-property-missing" && w.schemaType === "Product");
    expect(recWarnings).toHaveLength(0);
  });

  // ─── Deprecated types ──────────────────────────────────────
  it("flags deprecated QAPage type", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "QAPage", mainEntity: {} },
    ]);
    expect(result.errors.some((e) => e.rule === "type-deprecated")).toBe(true);
    expect(result.errors.some((e) => e.message.includes("deprecated"))).toBe(true);
  });

  it("flags deprecated Dataset type", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Dataset", name: "Test", description: "Test" },
    ]);
    expect(result.errors.some((e) => e.rule === "type-deprecated")).toBe(true);
  });

  // ─── Unknown types ────────────────────────────────────────
  it("returns info for untracked schema types", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "SomeCustomType" },
    ]);
    expect(result.info.some((i) => i.rule === "type-untracked")).toBe(true);
  });

  // ─── Multiple @type array ─────────────────────────────────
  it("validates multiple types in @type array", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": ["Product", "IndividualProduct"] },
    ]);
    // Product should be validated, IndividualProduct is untracked
    expect(result.errors.some((e) => e.schemaType === "Product" && e.property === "name")).toBe(true);
    expect(result.info.some((i) => i.schemaType === "IndividualProduct")).toBe(true);
  });

  // ─── Nested entity validation ─────────────────────────────
  it("validates nested entities", () => {
    const result = validate([
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Widget",
        offers: {
          "@type": "AggregateRating",
          // Missing ratingValue and ratingCount
        },
      },
    ]);
    expect(result.errors.some((e) => e.schemaType === "AggregateRating" && e.property === "ratingValue")).toBe(true);
  });

  // ─── Empty values ─────────────────────────────────────────
  it("treats empty string as missing property", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product", name: "" },
    ]);
    expect(result.errors.some((e) => e.property === "name")).toBe(true);
  });

  it("treats null as missing property", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product", name: null },
    ]);
    expect(result.errors.some((e) => e.property === "name")).toBe(true);
  });

  // ─── Multiple blocks ──────────────────────────────────────
  it("validates all blocks independently", () => {
    const result = validate([
      { "@context": "https://schema.org", "@type": "Product" },
      { "@context": "https://schema.org", "@type": "Article" },
    ]);
    expect(result.errors.some((e) => e.schemaType === "Product" && e.property === "name")).toBe(true);
    expect(result.errors.some((e) => e.schemaType === "Article" && e.property === "headline")).toBe(true);
  });

  // ─── Edge: empty input ────────────────────────────────────
  it("handles empty array input", () => {
    const result = validate([]);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
    expect(result.info).toHaveLength(0);
  });

  // ─── Full valid Product ───────────────────────────────────
  it("returns no errors for fully valid Product schema", () => {
    const result = validate([
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Acme Widget",
        image: "https://example.com/widget.jpg",
        description: "The best widget",
        sku: "WIDGET-001",
        brand: { "@type": "Brand", name: "Acme" },
        offers: {
          "@type": "Offer",
          price: "19.99",
          priceCurrency: "USD",
        },
      },
    ]);
    expect(result.errors).toHaveLength(0);
  });

  // ─── Full valid Article ───────────────────────────────────
  it("returns no errors for fully valid Article schema", () => {
    const result = validate([
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: "Test Article",
        author: { "@type": "Person", name: "John" },
        datePublished: "2026-01-01",
        image: "https://example.com/img.jpg",
        publisher: { "@type": "Organization", name: "News Corp", url: "https://news.com" },
      },
    ]);
    expect(result.errors).toHaveLength(0);
  });
});
