import type { SchemaTypeRule } from "@/types/schema";

/**
 * Google Rich Result requirements per schema type.
 * Based on https://developers.google.com/search/docs/appearance/structured-data
 *
 * required = blocks rich results if missing
 * recommended = degrades rich results if missing
 */
export const SCHEMA_RULES: SchemaTypeRule[] = [
  {
    type: "Product",
    requiredProperties: ["name"],
    recommendedProperties: ["image", "description", "sku", "brand", "offers", "review", "aggregateRating"],
    googleSupported: true,
  },
  {
    type: "Article",
    requiredProperties: ["headline", "author", "datePublished"],
    recommendedProperties: ["image", "dateModified", "publisher", "description", "mainEntityOfPage"],
    googleSupported: true,
  },
  {
    type: "NewsArticle",
    requiredProperties: ["headline", "author", "datePublished"],
    recommendedProperties: ["image", "dateModified", "publisher", "description"],
    googleSupported: true,
  },
  {
    type: "LocalBusiness",
    requiredProperties: ["name", "address"],
    recommendedProperties: ["telephone", "openingHoursSpecification", "image", "url", "geo", "priceRange", "review"],
    googleSupported: true,
  },
  {
    type: "Organization",
    requiredProperties: ["name", "url"],
    recommendedProperties: ["logo", "sameAs", "contactPoint", "description", "address"],
    googleSupported: true,
  },
  {
    type: "Person",
    requiredProperties: ["name"],
    recommendedProperties: ["url", "image", "sameAs", "jobTitle"],
    googleSupported: true,
  },
  {
    type: "FAQPage",
    requiredProperties: ["mainEntity"],
    recommendedProperties: [],
    googleSupported: true,
  },
  {
    type: "Question",
    requiredProperties: ["name", "acceptedAnswer"],
    recommendedProperties: [],
    googleSupported: true,
  },
  {
    type: "HowTo",
    requiredProperties: ["name", "step"],
    recommendedProperties: ["image", "totalTime", "estimatedCost", "supply", "tool"],
    googleSupported: true,
  },
  {
    type: "Recipe",
    requiredProperties: ["name", "image"],
    recommendedProperties: [
      "author", "datePublished", "description", "prepTime", "cookTime",
      "totalTime", "recipeYield", "recipeCategory", "recipeCuisine",
      "nutrition", "recipeIngredient", "recipeInstructions", "aggregateRating",
      "review", "video",
    ],
    googleSupported: true,
  },
  {
    type: "Event",
    requiredProperties: ["name", "startDate", "location"],
    recommendedProperties: [
      "endDate", "description", "image", "url", "performer",
      "offers", "organizer", "eventStatus", "eventAttendanceMode",
    ],
    googleSupported: true,
  },
  {
    type: "JobPosting",
    requiredProperties: ["title", "description", "datePosted", "hiringOrganization"],
    recommendedProperties: [
      "validThrough", "employmentType", "jobLocation",
      "baseSalary", "applicantLocationRequirements",
    ],
    googleSupported: true,
  },
  {
    type: "Course",
    requiredProperties: ["name", "description", "provider"],
    recommendedProperties: ["url", "image", "offers", "courseCode", "hasCourseInstance"],
    googleSupported: true,
  },
  {
    type: "Review",
    requiredProperties: ["itemReviewed", "author"],
    recommendedProperties: ["reviewRating", "datePublished", "reviewBody"],
    googleSupported: true,
  },
  {
    type: "AggregateRating",
    requiredProperties: ["ratingValue", "ratingCount"],
    recommendedProperties: ["bestRating", "worstRating", "reviewCount"],
    googleSupported: true,
  },
  {
    type: "BreadcrumbList",
    requiredProperties: ["itemListElement"],
    recommendedProperties: [],
    googleSupported: true,
  },
  {
    type: "VideoObject",
    requiredProperties: ["name", "description", "thumbnailUrl", "uploadDate"],
    recommendedProperties: ["contentUrl", "duration", "embedUrl", "interactionStatistic"],
    googleSupported: true,
  },
  {
    type: "WebSite",
    requiredProperties: ["name", "url"],
    recommendedProperties: ["potentialAction"],
    googleSupported: true,
  },
  {
    type: "WebPage",
    requiredProperties: [],
    recommendedProperties: ["name", "description", "url"],
    googleSupported: true,
  },
  {
    type: "SoftwareApplication",
    requiredProperties: ["name"],
    recommendedProperties: ["operatingSystem", "applicationCategory", "offers", "aggregateRating"],
    googleSupported: true,
  },
  {
    type: "Book",
    requiredProperties: ["name", "author"],
    recommendedProperties: ["isbn", "url", "workExample"],
    googleSupported: true,
  },
  // ─── Deprecated Types (Jan 2026) ───────────────────────────
  {
    type: "QAPage",
    requiredProperties: ["mainEntity"],
    recommendedProperties: [],
    googleSupported: false,
    deprecated: true,
    deprecatedDate: "2026-01-01",
  },
  {
    type: "Dataset",
    requiredProperties: ["name", "description"],
    recommendedProperties: ["url", "creator", "license"],
    googleSupported: false,
    deprecated: true,
    deprecatedDate: "2026-01-01",
  },
];

/**
 * Get rule for a schema type. Returns undefined if type is unknown.
 */
export function getRuleForType(type: string): SchemaTypeRule | undefined {
  return SCHEMA_RULES.find((r) => r.type === type);
}

/**
 * Get all deprecated types.
 */
export function getDeprecatedTypes(): SchemaTypeRule[] {
  return SCHEMA_RULES.filter((r) => r.deprecated);
}
