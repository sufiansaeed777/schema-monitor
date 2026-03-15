import { describe, it, expect } from "vitest";
import { SCHEMA_RULES, getRuleForType, getDeprecatedTypes } from "../lib/validator/schema-rules";

describe("SCHEMA_RULES", () => {
  it("has rules for all major Google-supported types", () => {
    const expectedTypes = [
      "Product", "Article", "NewsArticle", "LocalBusiness",
      "Organization", "Person", "FAQPage", "HowTo", "Recipe",
      "Event", "JobPosting", "Course", "Review", "BreadcrumbList",
      "VideoObject", "WebSite", "SoftwareApplication",
    ];
    for (const type of expectedTypes) {
      expect(getRuleForType(type)).toBeDefined();
    }
  });

  it("all rules have required arrays (even if empty)", () => {
    for (const rule of SCHEMA_RULES) {
      expect(Array.isArray(rule.requiredProperties)).toBe(true);
      expect(Array.isArray(rule.recommendedProperties)).toBe(true);
    }
  });

  it("all rules have a type string", () => {
    for (const rule of SCHEMA_RULES) {
      expect(typeof rule.type).toBe("string");
      expect(rule.type.length).toBeGreaterThan(0);
    }
  });

  it("no duplicate types", () => {
    const types = SCHEMA_RULES.map((r) => r.type);
    const unique = new Set(types);
    expect(unique.size).toBe(types.length);
  });

  it("deprecated types have deprecatedDate", () => {
    const deprecated = getDeprecatedTypes();
    for (const rule of deprecated) {
      expect(rule.deprecated).toBe(true);
      expect(rule.deprecatedDate).toBeTruthy();
    }
  });

  it("deprecated types are not Google-supported", () => {
    const deprecated = getDeprecatedTypes();
    for (const rule of deprecated) {
      expect(rule.googleSupported).toBe(false);
    }
  });

  it("getRuleForType returns undefined for unknown types", () => {
    expect(getRuleForType("NonExistentType")).toBeUndefined();
    expect(getRuleForType("")).toBeUndefined();
  });

  it("Product has name as required", () => {
    const rule = getRuleForType("Product");
    expect(rule?.requiredProperties).toContain("name");
  });

  it("Article has headline, author, datePublished as required", () => {
    const rule = getRuleForType("Article");
    expect(rule?.requiredProperties).toContain("headline");
    expect(rule?.requiredProperties).toContain("author");
    expect(rule?.requiredProperties).toContain("datePublished");
  });

  it("Event has name, startDate, location as required", () => {
    const rule = getRuleForType("Event");
    expect(rule?.requiredProperties).toContain("name");
    expect(rule?.requiredProperties).toContain("startDate");
    expect(rule?.requiredProperties).toContain("location");
  });

  it("getDeprecatedTypes returns QAPage and Dataset", () => {
    const deprecated = getDeprecatedTypes();
    const types = deprecated.map((d) => d.type);
    expect(types).toContain("QAPage");
    expect(types).toContain("Dataset");
  });
});
