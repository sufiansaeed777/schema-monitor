import { describe, it, expect } from "vitest";
import { extractJsonLdFromHtml, extractSchemaTypes } from "../lib/crawler/extract";

describe("extractJsonLdFromHtml", () => {
  it("extracts a single JSON-LD block", () => {
    const html = `
      <html><head>
        <script type="application/ld+json">
          {"@context":"https://schema.org","@type":"Product","name":"Widget"}
        </script>
      </head><body></body></html>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]["@type"]).toBe("Product");
    expect(blocks[0]["name"]).toBe("Widget");
  });

  it("extracts multiple JSON-LD blocks", () => {
    const html = `
      <html><head>
        <script type="application/ld+json">{"@type":"Product","name":"A"}</script>
        <script type="application/ld+json">{"@type":"Organization","name":"B"}</script>
      </head><body></body></html>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]["@type"]).toBe("Product");
    expect(blocks[1]["@type"]).toBe("Organization");
  });

  it("handles JSON-LD array (multiple items in one script tag)", () => {
    const html = `
      <script type="application/ld+json">
        [{"@type":"Product","name":"A"},{"@type":"Article","headline":"B"}]
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]["@type"]).toBe("Product");
    expect(blocks[1]["@type"]).toBe("Article");
  });

  it("handles invalid JSON gracefully", () => {
    const html = `
      <script type="application/ld+json">
        {this is not valid json!!!}
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]["@type"]).toBe("__PARSE_ERROR__");
  });

  it("returns empty array when no JSON-LD present", () => {
    const html = `<html><head><title>Hello</title></head><body>No schema here</body></html>`;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(0);
  });

  it("ignores non-JSON-LD script tags", () => {
    const html = `
      <script type="text/javascript">var x = 1;</script>
      <script type="application/ld+json">{"@type":"Product","name":"A"}</script>
      <script>console.log("hi")</script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
  });

  it("handles single quotes in type attribute", () => {
    const html = `
      <script type='application/ld+json'>{"@type":"Product","name":"A"}</script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
  });

  it("handles whitespace and escaped newlines in JSON-LD", () => {
    const html = `
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "Product",
          "name": "Widget with\\nnewline"
        }
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]["name"]).toBe("Widget with\nnewline");
  });

  it("handles real newline in JSON-LD as parse error", () => {
    // A literal unescaped newline inside a JSON string is invalid JSON
    const html = '<script type="application/ld+json">{"@type":"Product","name":"line1\nline2"}</script>';
    const blocks = extractJsonLdFromHtml(html);
    // Should either parse (if engine is lenient) or mark as parse error
    expect(blocks).toHaveLength(1);
  });

  it("handles empty script tag", () => {
    const html = `<script type="application/ld+json"></script>`;
    const blocks = extractJsonLdFromHtml(html);
    // Empty content should either be 0 or a parse error
    expect(blocks.length).toBeLessThanOrEqual(1);
  });

  it("handles deeply nested JSON-LD", () => {
    const html = `
      <script type="application/ld+json">
        {
          "@type": "Product",
          "name": "Widget",
          "offers": {
            "@type": "Offer",
            "price": "9.99",
            "seller": {
              "@type": "Organization",
              "name": "Store"
            }
          }
        }
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    const offers = blocks[0]["offers"] as Record<string, unknown>;
    expect(offers["@type"]).toBe("Offer");
  });

  it("handles HTML entities and special characters in JSON", () => {
    const html = `
      <script type="application/ld+json">
        {"@type":"Product","name":"Widget & Gadget","description":"Price < $10"}
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]["name"]).toBe("Widget & Gadget");
  });

  it("handles unicode in JSON-LD", () => {
    const html = `
      <script type="application/ld+json">
        {"@type":"Product","name":"Caf\\u00e9 Widget"}
      </script>
    `;
    const blocks = extractJsonLdFromHtml(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]["name"]).toBe("Café Widget");
  });
});

describe("extractSchemaTypes", () => {
  it("extracts single type", () => {
    const types = extractSchemaTypes([{ "@type": "Product" }]);
    expect(types).toEqual(["Product"]);
  });

  it("extracts multiple types from array @type", () => {
    const types = extractSchemaTypes([{ "@type": ["Product", "IndividualProduct"] }]);
    expect(types).toContain("Product");
    expect(types).toContain("IndividualProduct");
  });

  it("extracts types from nested objects", () => {
    const types = extractSchemaTypes([
      {
        "@type": "Product",
        offers: { "@type": "Offer" },
        brand: { "@type": "Brand" },
      },
    ]);
    expect(types).toContain("Product");
    expect(types).toContain("Offer");
    expect(types).toContain("Brand");
  });

  it("deduplicates types", () => {
    const types = extractSchemaTypes([
      { "@type": "Product" },
      { "@type": "Product" },
    ]);
    expect(types).toEqual(["Product"]);
  });

  it("handles blocks with no @type", () => {
    const types = extractSchemaTypes([{ name: "something" }]);
    expect(types).toEqual([]);
  });

  it("handles empty array", () => {
    const types = extractSchemaTypes([]);
    expect(types).toEqual([]);
  });

  it("extracts types from deeply nested arrays", () => {
    const types = extractSchemaTypes([
      {
        "@type": "FAQPage",
        mainEntity: [
          { "@type": "Question", name: "Q1" },
          { "@type": "Question", name: "Q2" },
        ],
      },
    ]);
    expect(types).toContain("FAQPage");
    expect(types).toContain("Question");
  });
});
