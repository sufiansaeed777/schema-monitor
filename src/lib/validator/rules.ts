import type { JsonLdBlock, ValidationError } from "@/types/schema";
import { getRuleForType, getDeprecatedTypes } from "./schema-rules";

/**
 * Validate an array of JSON-LD blocks against Google's rich result requirements.
 */
export function validate(blocks: JsonLdBlock[]): {
  errors: ValidationError[];
  warnings: ValidationError[];
  info: ValidationError[];
} {
  const errors: ValidationError[] = [];
  const warnings: ValidationError[] = [];
  const info: ValidationError[] = [];

  for (const block of blocks) {
    // Handle parse errors
    if (block["@type"] === "__PARSE_ERROR__") {
      errors.push({
        type: "error",
        schemaType: "Unknown",
        message: "Invalid JSON-LD: failed to parse JSON",
        rule: "json-parse",
      });
      continue;
    }

    // Check @context
    if (!block["@context"]) {
      warnings.push({
        type: "warning",
        schemaType: getTypeString(block),
        message: "Missing @context — should be \"https://schema.org\"",
        rule: "context-missing",
      });
    } else {
      const ctx = String(block["@context"]);
      if (!ctx.includes("schema.org")) {
        warnings.push({
          type: "warning",
          schemaType: getTypeString(block),
          message: `Unexpected @context: "${ctx}" — expected "https://schema.org"`,
          rule: "context-invalid",
        });
      }
      if (ctx.startsWith("http://") && !ctx.startsWith("https://")) {
        info.push({
          type: "info",
          schemaType: getTypeString(block),
          message: "Using http:// for @context — recommended to use https://schema.org",
          rule: "context-http",
        });
      }
    }

    // Check @type
    if (!block["@type"]) {
      errors.push({
        type: "error",
        schemaType: "Unknown",
        message: "Missing @type property — every JSON-LD block must declare a type",
        rule: "type-missing",
      });
      continue;
    }

    const types = Array.isArray(block["@type"]) ? block["@type"] : [block["@type"]];

    for (const type of types) {
      if (typeof type !== "string") continue;

      // Check deprecation
      const deprecated = getDeprecatedTypes().find((d) => d.type === type);
      if (deprecated) {
        errors.push({
          type: "error",
          schemaType: type,
          message: `Schema type "${type}" was deprecated by Google on ${deprecated.deprecatedDate}. Rich results will no longer be generated.`,
          rule: "type-deprecated",
        });
      }

      // Check required & recommended properties
      const rule = getRuleForType(type);
      if (rule) {
        for (const prop of rule.requiredProperties) {
          if (!hasProperty(block, prop)) {
            errors.push({
              type: "error",
              schemaType: type,
              property: prop,
              message: `Missing required property "${prop}" for ${type}. This will block rich results.`,
              rule: "required-property-missing",
            });
          }
        }
        for (const prop of rule.recommendedProperties) {
          if (!hasProperty(block, prop)) {
            warnings.push({
              type: "warning",
              schemaType: type,
              property: prop,
              message: `Missing recommended property "${prop}" for ${type}. Adding this improves rich result quality.`,
              rule: "recommended-property-missing",
            });
          }
        }
      } else {
        info.push({
          type: "info",
          schemaType: type,
          message: `Schema type "${type}" is not tracked for Google rich results. Validation skipped.`,
          rule: "type-untracked",
        });
      }
    }

    // Validate nested entities
    validateNested(block, errors, warnings, info);
  }

  return { errors, warnings, info };
}

/**
 * Recursively validate nested schema objects.
 */
function validateNested(
  obj: Record<string, unknown>,
  errors: ValidationError[],
  warnings: ValidationError[],
  info: ValidationError[]
) {
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith("@")) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = value as JsonLdBlock;
      if (nested["@type"]) {
        const nestedTypes = Array.isArray(nested["@type"]) ? nested["@type"] : [nested["@type"]];
        for (const type of nestedTypes) {
          if (typeof type !== "string") continue;
          const rule = getRuleForType(type);
          if (rule) {
            for (const prop of rule.requiredProperties) {
              if (!hasProperty(nested, prop)) {
                errors.push({
                  type: "error",
                  schemaType: type,
                  property: prop,
                  message: `Nested ${type}: missing required property "${prop}"`,
                  rule: "nested-required-missing",
                });
              }
            }
          }
        }
      }
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === "object") {
          validateNested(item as Record<string, unknown>, errors, warnings, info);
        }
      }
    }
  }
}

function hasProperty(obj: Record<string, unknown>, prop: string): boolean {
  return obj[prop] !== undefined && obj[prop] !== null && obj[prop] !== "";
}

function getTypeString(block: JsonLdBlock): string {
  if (!block["@type"]) return "Unknown";
  if (Array.isArray(block["@type"])) return block["@type"].join(", ");
  return String(block["@type"]);
}
