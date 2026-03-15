import type { DiffChange, SchemaDiffResult, JsonLdBlock } from "@/types/schema";

/**
 * Compare two sets of JSON-LD blocks and generate a diff.
 */
export function diffCrawlResults(
  previous: JsonLdBlock[] | null,
  current: JsonLdBlock[] | null
): SchemaDiffResult {
  const changes: DiffChange[] = [];

  if (!previous || previous.length === 0) {
    if (current && current.length > 0) {
      changes.push({
        type: "added",
        path: "@root",
        newValue: `${current.length} JSON-LD block(s) found`,
      });
    }
    return { changes, severity: "info", summary: "Initial crawl" };
  }

  if (!current || current.length === 0) {
    changes.push({
      type: "removed",
      path: "@root",
      oldValue: `${previous.length} JSON-LD block(s) removed`,
    });
    return {
      changes,
      severity: "error",
      summary: "All JSON-LD markup was removed from this page",
    };
  }

  // Compare block counts
  if (previous.length !== current.length) {
    changes.push({
      type: "changed",
      path: "@blockCount",
      oldValue: previous.length,
      newValue: current.length,
    });
  }

  // Match blocks by @type and compare
  const prevByType = groupByType(previous);
  const currByType = groupByType(current);

  const allTypes = new Set([...Object.keys(prevByType), ...Object.keys(currByType)]);

  for (const type of allTypes) {
    const prevBlocks = prevByType[type] || [];
    const currBlocks = currByType[type] || [];

    if (prevBlocks.length === 0) {
      changes.push({
        type: "added",
        path: `@type`,
        schemaType: type,
        newValue: `Schema type "${type}" added`,
      });
      continue;
    }

    if (currBlocks.length === 0) {
      changes.push({
        type: "removed",
        path: `@type`,
        schemaType: type,
        oldValue: `Schema type "${type}" removed`,
      });
      continue;
    }

    // Compare properties of first block of each type
    const prevBlock = prevBlocks[0];
    const currBlock = currBlocks[0];
    diffObjects(prevBlock, currBlock, type, "", changes);
  }

  // Determine severity
  let severity: "info" | "warning" | "error" = "info";
  if (changes.some((c) => c.type === "removed")) severity = "error";
  else if (changes.some((c) => c.type === "changed")) severity = "warning";

  // Generate summary
  const added = changes.filter((c) => c.type === "added").length;
  const removed = changes.filter((c) => c.type === "removed").length;
  const changed = changes.filter((c) => c.type === "changed").length;
  const parts: string[] = [];
  if (added) parts.push(`${added} added`);
  if (removed) parts.push(`${removed} removed`);
  if (changed) parts.push(`${changed} changed`);
  const summary = parts.length > 0 ? parts.join(", ") : "No changes";

  return { changes, severity, summary };
}

function groupByType(blocks: JsonLdBlock[]): Record<string, JsonLdBlock[]> {
  const groups: Record<string, JsonLdBlock[]> = {};
  for (const block of blocks) {
    const type = getType(block);
    if (!groups[type]) groups[type] = [];
    groups[type].push(block);
  }
  return groups;
}

function getType(block: JsonLdBlock): string {
  if (!block["@type"]) return "__unknown__";
  if (Array.isArray(block["@type"])) return block["@type"].join("+");
  return String(block["@type"]);
}

function diffObjects(
  prev: Record<string, unknown>,
  curr: Record<string, unknown>,
  schemaType: string,
  prefix: string,
  changes: DiffChange[]
) {
  const allKeys = new Set([...Object.keys(prev), ...Object.keys(curr)]);

  for (const key of allKeys) {
    if (key.startsWith("@")) continue; // skip JSON-LD keywords
    const path = prefix ? `${prefix}.${key}` : key;

    if (!(key in prev)) {
      changes.push({ type: "added", path, schemaType, newValue: summarizeValue(curr[key]) });
    } else if (!(key in curr)) {
      changes.push({ type: "removed", path, schemaType, oldValue: summarizeValue(prev[key]) });
    } else if (JSON.stringify(prev[key]) !== JSON.stringify(curr[key])) {
      changes.push({
        type: "changed",
        path,
        schemaType,
        oldValue: summarizeValue(prev[key]),
        newValue: summarizeValue(curr[key]),
      });
    }
  }
}

function summarizeValue(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return value.length > 100 ? value.slice(0, 100) + "..." : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `[${value.length} items]`;
  if (typeof value === "object") return "{...}";
  return String(value);
}
