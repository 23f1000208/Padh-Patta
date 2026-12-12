// Single source of truth for Patta Padh pricing, shared by server.ts and the React app.
// Every price is anchored to an Indian rupee (INR) price, then set in the
// buyer's own currency so NRIs abroad pay in the money they earn.
// Foreign amounts are rounded, indicative conversions (update FX_INR_PER_UNIT when rates move).

import type { CurrencyCode, PlanId } from './types';

export const CURRENCIES: CurrencyCode[] = ['AED', 'USD', 'GBP', 'CAD', 'AUD', 'SGD', 'EUR'];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; region: string; flag: string }> = {
  AED: { symbol: 'AED ', region: 'UAE & Gulf buyers', flag: '🇦🇪' },
  USD: { symbol: 'US$', region: 'US buyers', flag: '🇺🇸' },
  GBP: { symbol: '£', region: 'UK buyers', flag: '🇬🇧' },
  CAD: { symbol: 'C$', region: 'Canada buyers', flag: '🇨🇦' },
  AUD: { symbol: 'A$', region: 'Australia buyers', flag: '🇦🇺' },
  SGD: { symbol: 'S$', region: 'Singapore buyers', flag: '🇸🇬' },
  EUR: { symbol: '€', region: 'Europe buyers', flag: '🇪🇺' },
};

// Approximate rupees per 1 unit of each currency (indicative, used for display and dashboard totals only).
export const FX_INR_PER_UNIT: Record<CurrencyCode, number> = {
  AED: 22.7,
  USD: 83.5,
  GBP: 106,
  CAD: 61,
  AUD: 55,
  SGD: 62,
  EUR: 90,
};

export interface PlanPricing {
  name: string;
  credits: number;
  reports: number;
  inrAnchor: number; // the rupee price the plan is anchored to
  amounts: Record<CurrencyCode, number>; // what Stripe actually charges, in major units
  description: string;
}

// Authoritative pricing table (the server never trusts client-supplied prices).
export const PRICING_TABLE: Record<PlanId, PlanPricing> = {
  single_check: {
    name: 'Single Plot Trust Report',
    credits: 2,
    reports: 1,
    inrAnchor: 1999,
    amounts: { AED: 89, USD: 24, GBP: 19, CAD: 33, AUD: 36, SGD: 32, EUR: 22 },
    description: '1 Trust Report (2 page credits, e.g. Patta + Seller ID) · ≈ ₹1,999',
  },
  family_pack_10: {
    name: 'NRI Family Pack (10 Credits)',
    credits: 10,
    reports: 5,
    inrAnchor: 7999,
    amounts: { AED: 349, USD: 96, GBP: 75, CAD: 129, AUD: 145, SGD: 129, EUR: 89 },
    description: '10 page credits (~5 Trust Reports) for comparing shortlisted plots · ≈ ₹7,999',
  },
  broker_pack_50: {
    name: 'Broker & Advisor Pack (50 Credits)',
    credits: 50,
    reports: 25,
    inrAnchor: 34999,
    amounts: { AED: 1539, USD: 419, GBP: 329, CAD: 569, AUD: 635, SGD: 565, EUR: 389 },
    description: '50 page credits (~25 Trust Reports) with metered usage and auto top-up · ≈ ₹34,999',
  },
};

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function perPageLabel(planId: PlanId, currency: CurrencyCode): string {
  const plan = PRICING_TABLE[planId];
  const per = plan.amounts[currency] / plan.credits;
  return `${CURRENCY_META[currency].symbol}${per.toFixed(2)} / page`;
}

export function toInr(amount: number, currency: CurrencyCode): number {
  return amount * FX_INR_PER_UNIT[currency];
}

// Best-guess currency for a visitor, from their browser time zone (falls back to AED).
// Buyers can always switch; this just saves an NRI in Toronto from starting at dirhams.
export function guessBuyerCurrency(): CurrencyCode {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/^Asia\/(Dubai|Muscat|Qatar|Bahrain|Kuwait|Riyadh)/.test(tz)) return 'AED';
    if (tz === 'Europe/London') return 'GBP';
    if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns)/.test(tz)) return 'CAD';
    if (tz.startsWith('Australia/')) return 'AUD';
    if (tz === 'Asia/Singapore') return 'SGD';
    if (tz.startsWith('Europe/')) return 'EUR';
    if (tz.startsWith('America/') || tz.startsWith('US/') || tz === 'Pacific/Honolulu') return 'USD';
  } catch {
    // ignore and use the default
  }
  return 'AED';
}
