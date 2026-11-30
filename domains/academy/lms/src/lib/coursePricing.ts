export interface CoursePriceInput {
  price?: number | null;
  priceInUsd?: number | null;
  priceInEtb?: number | null;
  currency?: string | null;
  isFree?: boolean;
}

export interface ResolvedCoursePricing {
  isFree: boolean;
  amount: number;
  currency: string;
  formattedPrice: string;
}

/**
 * Formats a numeric course price with consistent symbol/code placement.
 */
export function formatCurrencyAmount(amount: number, currency: string): string {
  const code = (currency || "USD").toUpperCase();
  const formatted = amount.toLocaleString();
  if (code === "USD") return `$${formatted}`;
  if (code === "ETB") return `${formatted} ETB`;
  return `${formatted} ${code}`;
}

/**
 * Resolves a course's display price and currency, falling back to `priceInUsd`
 * or `priceInEtb` when the geo-resolved `price` field is 0 or unset.
 */
export function resolveCoursePricing(
  course?: CoursePriceInput | null,
): ResolvedCoursePricing {
  if (!course) {
    return {
      isFree: true,
      amount: 0,
      currency: "USD",
      formattedPrice: "Free",
    };
  }

  const rawPrice = Number(course.price ?? 0);
  const rawUsd = Number(course.priceInUsd ?? 0);
  const rawEtb = Number(course.priceInEtb ?? 0);
  const normalizedCurrency = (course.currency || "").trim().toUpperCase();

  if (Number.isFinite(rawPrice) && rawPrice > 0) {
    const currency = normalizedCurrency || "USD";
    return {
      isFree: false,
      amount: rawPrice,
      currency,
      formattedPrice: formatCurrencyAmount(rawPrice, currency),
    };
  }

  if (Number.isFinite(rawUsd) && rawUsd > 0) {
    return {
      isFree: false,
      amount: rawUsd,
      currency: "USD",
      formattedPrice: formatCurrencyAmount(rawUsd, "USD"),
    };
  }

  if (Number.isFinite(rawEtb) && rawEtb > 0) {
    return {
      isFree: false,
      amount: rawEtb,
      currency: "ETB",
      formattedPrice: formatCurrencyAmount(rawEtb, "ETB"),
    };
  }

  return {
    isFree: true,
    amount: 0,
    currency: normalizedCurrency || "ETB",
    formattedPrice: "Free",
  };
}

