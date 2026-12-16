export class ProviderError extends Error {
  /** True when we can't tell whether the provider acted (timeout/5xx): don't auto-refund. */
  ambiguous: boolean;
  constructor(message: string, ambiguous = false) {
    super(message);
    this.ambiguous = ambiguous;
  }
}

export type ProviderConfig = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  markupPercent: number;
  fixedMarkupKobo: number;
};

// ---- SMM boosting ----
export type ExternalSmmService = {
  externalId: string;
  name: string;
  category: string;
  rate: number; // provider currency per 1000
  min: number;
  max: number;
  /** The panel's service type ("Default", "Custom Comments", "Package"…), when it reports one. */
  type?: string;
};

export interface SmmClient {
  listServices(): Promise<ExternalSmmService[]>;
  placeOrder(i: { serviceId: string; link: string; quantity: number }): Promise<{ externalId: string }>;
  orderStatus(externalId: string): Promise<{ status: string; remains?: number }>;
  balance(): Promise<{ balance: number; currency?: string }>;
}

// ---- Virtual numbers ----
export type NumberRental = { externalId: string; phone: string };
export type RentalState = { state: "wait" | "ok" | "cancel"; code?: string };

export interface NumbersClient {
  services(): Promise<{ code: string; name: string }[]>;
  countries(): Promise<{ id: string; name: string }[]>;
  /** Provider cost in NGN and stock. */
  price(service: string, country: string): Promise<{ cost: number; count: number }>;
  rent(i: { service: string; country: string; orderId: string }): Promise<NumberRental>;
  status(externalId: string): Promise<RentalState>;
  /** 6 = complete, 8 = cancel (refunds on the provider side). */
  setStatus(externalId: string, status: 6 | 8): Promise<boolean>;
  balance(): Promise<{ balance: number }>;
}

// ---- Social media accounts ----
export type AccountListing = {
  slug: string;
  title: string;
  priceNgn: number;
  stock: number;
  category?: string;
  description?: string;
};

export interface AccountsClient {
  categories(): Promise<{ id: string; name: string }[]>;
  listings(q: { search?: string; categoryId?: string; page?: number }): Promise<{
    items: AccountListing[];
    page: number;
    lastPage: number;
  }>;
  listing(slug: string): Promise<AccountListing>;
  purchase(i: { slug: string; quantity: number }): Promise<{ orderId: string; accounts: string[]; amountNgn: number }>;
  balance(): Promise<{ balance: number }>;
}
