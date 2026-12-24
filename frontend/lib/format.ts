const DEFAULT_CURRENCY = "IDR";
const SEPARATOR = " – ";

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

export type PriceRangeInput = {
  min?: number | null;
  max?: number | null;
  currency?: string | null;
};

function isAmount(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function formatAmount(value: number, currency: string): string {
  return `${currency} ${numberFormatter.format(value)}`;
}

/**
 * Formats a numeric service price range with the currency code shown once.
 * Only for numeric service prices; project price_label/budget_label are free text.
 */
export function formatPriceRange({ min, max, currency }: PriceRangeInput): string {
  const code = currency?.trim() || DEFAULT_CURRENCY;
  const hasMin = isAmount(min);
  const hasMax = isAmount(max);

  if (hasMin && hasMax) {
    return `${code} ${numberFormatter.format(min)}${SEPARATOR}${numberFormatter.format(max)}`;
  }
  if (hasMin) return `Mulai ${formatAmount(min, code)}`;
  if (hasMax) return `Hingga ${formatAmount(max, code)}`;
  return "Hubungi untuk harga";
}

/**
 * Formats the knowledge-base `priceRange` entries (e.g. ["IDR 5000000", "IDR 20000000"]).
 * One entry renders as a plain amount (the backend collapses min-only, max-only and
 * min == max into a single entry); two entries render as a range. Entries that are not
 * numeric make the function return the raw strings joined with " – ".
 */
export function formatKnowledgePriceRange(
  priceRange: string[] | undefined,
  currency?: string,
): string {
  if (!priceRange || priceRange.length === 0) return "";

  const code = currency?.trim() || DEFAULT_CURRENCY;
  const amounts: number[] = [];

  for (const entry of priceRange) {
    const stripped = entry.trim().replace(/^[A-Za-z]{3}\s*/, "");
    if (!/^\d+(\.\d+)?$/.test(stripped)) {
      return priceRange.join(SEPARATOR);
    }
    amounts.push(Number(stripped));
  }

  if (amounts.length === 1) return formatAmount(amounts[0], code);
  return `${code} ${amounts.map((n) => numberFormatter.format(n)).join(SEPARATOR)}`;
}

export function initialsFromName(name: string): string {
  if (!name) return "TA";
  const tokens = name.trim().split(/\s+/);
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  return (tokens[0][0] + tokens[1][0]).toUpperCase();
}
