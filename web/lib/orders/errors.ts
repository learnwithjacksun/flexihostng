export type OrderErrorCode =
  | "invalid_request"
  | "not_available"
  | "insufficient_balance"
  | "not_found"
  | "cannot_cancel"
  | "needs_review"
  | "provider_error"
  | "service_unavailable";

// Codes the website and bot already branch on; others are sent as a plain message (unchanged responses).
const WEB_CODES = new Set<OrderErrorCode>(["insufficient_balance", "needs_review"]);

/** A business error from the order service. Each surface (website, bot, API v1) maps it to its own format. */
export class OrderError extends Error {
  constructor(
    public code: OrderErrorCode,
    message: string,
    public status: number,
    /** Set when an order exists despite the error (e.g. refunded after a provider failure, or under review). */
    public orderId?: string,
  ) {
    super(message);
    this.name = "OrderError";
  }

  /** Website/bot shape: `{ error, code? }`. */
  toResponse() {
    return Response.json({ error: this.message, ...(WEB_CODES.has(this.code) ? { code: this.code } : {}) }, { status: this.status });
  }
}
