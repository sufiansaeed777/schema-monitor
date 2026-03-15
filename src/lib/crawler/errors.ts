/**
 * Classify crawl errors into actionable categories.
 */
export type CrawlErrorType =
  | "timeout"
  | "dns"
  | "ssl"
  | "blocked"
  | "not_found"
  | "server_error"
  | "redirect_loop"
  | "network"
  | "parse"
  | "unknown";

export interface CrawlError {
  type: CrawlErrorType;
  message: string;
  retryable: boolean;
  suggestion: string;
}

export function classifyError(error: Error, httpStatus?: number): CrawlError {
  const msg = error.message.toLowerCase();

  // Timeout
  if (msg.includes("timeout") || msg.includes("timed out") || msg.includes("aborterror")) {
    return {
      type: "timeout",
      message: "Page took too long to respond (>30s)",
      retryable: true,
      suggestion: "The page may be slow or have heavy JavaScript. Try again later.",
    };
  }

  // DNS resolution
  if (msg.includes("getaddrinfo") || msg.includes("enotfound") || msg.includes("dns")) {
    return {
      type: "dns",
      message: "Domain could not be resolved",
      retryable: false,
      suggestion: "Check that the domain is correct and DNS is properly configured.",
    };
  }

  // SSL
  if (msg.includes("ssl") || msg.includes("certificate") || msg.includes("cert")) {
    return {
      type: "ssl",
      message: "SSL certificate error",
      retryable: false,
      suggestion: "The site has an invalid or expired SSL certificate.",
    };
  }

  // Bot detection / blocked
  if (
    msg.includes("403") ||
    msg.includes("blocked") ||
    msg.includes("captcha") ||
    msg.includes("cloudflare") ||
    httpStatus === 403
  ) {
    return {
      type: "blocked",
      message: "Access blocked (bot detection or firewall)",
      retryable: true,
      suggestion:
        "The site may be blocking automated requests. Consider adding your server IP to the site's allowlist.",
    };
  }

  // Connection errors
  if (
    msg.includes("econnrefused") ||
    msg.includes("econnreset") ||
    msg.includes("epipe") ||
    msg.includes("socket")
  ) {
    return {
      type: "network",
      message: "Connection failed",
      retryable: true,
      suggestion: "The server refused the connection. It may be down or overloaded.",
    };
  }

  // HTTP status based
  if (httpStatus) {
    if (httpStatus === 404) {
      return {
        type: "not_found",
        message: "Page not found (404)",
        retryable: false,
        suggestion: "This URL no longer exists. Remove it from monitoring or update the URL.",
      };
    }
    if (httpStatus === 429) {
      return {
        type: "blocked",
        message: "Rate limited (429)",
        retryable: true,
        suggestion: "Too many requests. The crawl will retry automatically with backoff.",
      };
    }
    if (httpStatus >= 500) {
      return {
        type: "server_error",
        message: `Server error (${httpStatus})`,
        retryable: true,
        suggestion: "The server returned an error. This is usually temporary.",
      };
    }
    if (httpStatus >= 300 && httpStatus < 400) {
      return {
        type: "redirect_loop",
        message: `Redirect (${httpStatus})`,
        retryable: false,
        suggestion: "This URL redirects. Monitor the final destination URL instead.",
      };
    }
  }

  return {
    type: "unknown",
    message: error.message,
    retryable: true,
    suggestion: "An unexpected error occurred. The crawl will retry automatically.",
  };
}
