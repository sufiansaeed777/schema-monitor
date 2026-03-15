export interface JsonLdBlock {
  "@context"?: string;
  "@type"?: string | string[];
  [key: string]: unknown;
}

export interface ValidationError {
  type: "error" | "warning" | "info";
  schemaType: string;
  property?: string;
  message: string;
  rule: string;
}

export interface CrawlPageResult {
  url: string;
  httpStatus: number;
  jsonLdBlocks: JsonLdBlock[];
  schemaTypes: string[];
  errors: ValidationError[];
  warnings: ValidationError[];
  info: ValidationError[];
  duration: number;
}

export interface DiffChange {
  type: "added" | "removed" | "changed";
  path: string;
  schemaType?: string;
  oldValue?: unknown;
  newValue?: unknown;
}

export interface SchemaDiffResult {
  changes: DiffChange[];
  severity: "info" | "warning" | "error";
  summary: string;
}

export interface SchemaTypeRule {
  type: string;
  requiredProperties: string[];
  recommendedProperties: string[];
  deprecated?: boolean;
  deprecatedDate?: string;
  googleSupported: boolean;
}
