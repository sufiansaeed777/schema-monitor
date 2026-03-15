import type { JsonLdBlock } from "@/types/schema";

/**
 * Extract JSON-LD blocks from HTML content.
 * Works with both raw HTML strings and Playwright page objects.
 */
export function extractJsonLdFromHtml(html: string): JsonLdBlock[] {
  const blocks: JsonLdBlock[] = [];
  const regex = /<script\s+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) {
        blocks.push(...parsed);
      } else {
        blocks.push(parsed);
      }
    } catch {
      // Invalid JSON-LD block — record as-is for error reporting
      blocks.push({ "@type": "__PARSE_ERROR__", _raw: match[1].trim() });
    }
  }

  return blocks;
}

/**
 * Extract all @type values from JSON-LD blocks (including nested).
 */
export function extractSchemaTypes(blocks: JsonLdBlock[]): string[] {
  const types = new Set<string>();

  function walk(obj: unknown) {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
      obj.forEach(walk);
      return;
    }
    const record = obj as Record<string, unknown>;
    if (record["@type"]) {
      const t = record["@type"];
      if (typeof t === "string") types.add(t);
      if (Array.isArray(t)) t.forEach((v) => typeof v === "string" && types.add(v));
    }
    Object.values(record).forEach(walk);
  }

  blocks.forEach(walk);
  return Array.from(types);
}
