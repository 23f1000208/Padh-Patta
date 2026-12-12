import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Clock, CreditCard, RefreshCw, RotateCcw } from 'lucide-react';
import type { CurrencyCode, PlanId, StripeAccountState } from '../types';
import { formatCurrency, formatShortDate } from '../utils/specimenGenerator';
import { CURRENCIES, FX_INR_PER_UNIT, PRICING_TABLE, formatInr, perPageLabel } from '../pricing';

const perPageMap = (planId: PlanId) =>
  Object.fromEntries(CURRENCIES.map((c) => [c, perPageLabel(planId, c)])) as Record<CurrencyCode, string>;

interface BillingViewProps {
  stripeState: StripeAccountState;
  onSelectPlanCheckout: (planId: PlanId, currency: CurrencyCode) => void;
  onUpdateAutoTopUp: (enabled: boolean, threshold: number, currency: CurrencyCode) => Promise<void>;
}

const PACKS: Array<{
  id: PlanId;
  audience: string;
  name: string;
  credits: number;
  prices: Record<CurrencyCode, number>;
  perPage: Record<CurrencyCode, string>;
  limits: string[];
}> = [
  {
    id: 'single_check',
    audience: 'For single plot buyers',
    name: 'Single Plot Verification',
    credits: 2,
    prices: PRICING_TABLE.single_check.amounts,
    perPage: perPageMap('single_check'),
    limits: [
      '2 document page credits (Patta + Seller ID)',
      'Owner mismatch, Section 90A & Aravalli eco-zone checks',
      'Printable 1-page Title Audit Dossier',
    ],
  },
  {
    id: 'family_pack_10',
    audience: 'For NRI families comparing plots',
    name: 'Family Credit Pack',
    credits: 10,
    prices: PRICING_TABLE.family_pack_10.amounts,
    perPage: perPageMap('family_pack_10'),
    limits: [
      '10 document page credits (1 credit per page)',
      'Verify Patta, Jamabandi, 90A order & Seller ID',
      'Credits never expire · Shareable with relatives',
    ],
  },
  {
    id: 'broker_pack_50',
    audience: 'For local brokers & property advisors',
    name: 'Broker & Agency Pack',
    credits: 50,
    prices: PRICING_TABLE.broker_pack_50.amounts,
    perPage: perPageMap('broker_pack_50'),
    limits: [
      '50 document page credits with metered usage',
      'Unlimited WhatsApp Stripe Payment Links',
      'Stripe Billing Auto Top-Up when balance < 3 credits',
    ],
  },
];

export const CreditsBillingView: React.FC<BillingViewProps> = ({
  stripeState,
  onSelectPlanCheckout,
  onUpdateAutoTopUp,
}) => {
  const [currency, setCurrency] = useState<CurrencyCode>(stripeState.autoTopUpCurrency);
  const [savingAuto, setSavingAuto] = useState(false);

  const handleToggleAuto = async () => {
    setSavingAuto(true);
    try {
      await onUpdateAutoTopUp(
        !stripeState.autoTopUpEnabled,
        stripeState.autoTopUpThreshold,
        currency,
      );
    } finally {
      setSavingAuto(false);
    }
  };

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-5 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
            Stripe Checkout &amp; Usage-Based Billing
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#0D1117]">
            Document Credits &amp; Auto Top-Up
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Transparent upfront pricing in your home currency. Usage is metered strictly at 1 credit per analyzed document page through Stripe Billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 self-start sm:self-auto shrink-0">
          {CURRENCIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`px-3.5 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                currency === code
                  ? 'bg-[#0D1117] text-white'
                  : 'text-neutral-600 hover:text-[#0D1117]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Balance & Auto Top-Up Architectural Strip */}
      <div className="grid grid-cols-1 gap-6 border border-neutral-300 bg-[#F8F8F6] p-6 md:grid-cols-12 md:items-center">
        <div className="md:col-span-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
            Available Page Credits
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-4xl font-semibold tracking-tight text-[#0D1117] tabular-nums">
              {stripeState.creditBalance}
            </span>
            <span className="text-sm text-neutral-500">credits remaining</span>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            1 credit = 1 document page verified
          </p>
        </div>

        <div className="border-t border-neutral-200 pt-5 md:col-span-8 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-[#114232]" />
                <h2 className="text-sm font-semibold text-[#0D1117]">
                  Stripe Billing Auto Top-Up
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                When your credit balance drops below{' '}
                <span className="font-mono font-semibold text-[#0D1117] tabular-nums">
                  {stripeState.autoTopUpThreshold} credits
                </span>
                , Stripe Billing automatically adds +10 credits in {stripeState.autoTopUpCurrency} so broker audits never pause mid-deal.
              </p>
            </div>

            <button
              type="button"
              disabled={savingAuto}
              onClick={handleToggleAuto}
              className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                stripeState.autoTopUpEnabled
                  ? 'bg-[#114232] text-white hover:bg-[#0B2E23]'
                  : 'border border-neutral-300 bg-white text-[#0D1117] hover:bg-neutral-50'
              }`}
            >
              {stripeState.autoTopUpEnabled ? 'Auto Top-Up: Enabled' : 'Enable Auto Top-Up'}
            </button>
          </div>
        </div>
      </div>

      {/* Pricing Matrix (3-Column Bordered Architectural Grid) */}
      <div className="grid grid-cols-1 border border-neutral-200 divide-y lg:grid-cols-3 lg:divide-x lg:divide-y-0 divide-neutral-200">
        {PACKS.map((pack) => {
          const featured = pack.id === 'family_pack_10';
          return (
            <div
              key={pack.id}
              className={`flex flex-col justify-between p-7 ${
                featured ? 'bg-[#F8F8F6]' : 'bg-white'
              }`}
            >
              <div>
                <p className="text-xs font-medium text-neutral-500">{pack.audience}</p>
                <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#0D1117]">
                  {pack.name}
                </h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold tracking-tight text-[#0D1117] tabular-nums">
                    {formatCurrency(pack.prices[currency], currency)}
                  </span>
                  <span className="font-mono text-xs text-neutral-500 tabular-nums">
                    / {pack.credits} credits · ≈ {formatInr(PRICING_TABLE[pack.id].inrAnchor)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-neutral-500 tabular-nums">
                  {pack.perPage[currency]}
                </p>

                <ul className="mt-6 space-y-3 border-t border-neutral-200 pt-5 text-sm text-neutral-700">
                  {pack.limits.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#114232] shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectPlanCheckout(pack.id, currency)}
                className={`mt-8 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  featured
                    ? 'bg-[#114232] text-white hover:bg-[#0B2E23]'
                    : 'border border-neutral-300 bg-white text-[#0D1117] hover:bg-neutral-50'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                Checkout ({formatCurrency(pack.prices[currency], currency)})
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface StripeDashboardViewProps {
  stripeState: StripeAccountState;
  onRunDubaiDemo: () => void;
  onStateChange?: (state: StripeAccountState) => void;
}

export const StripeDashboardView: React.FC<StripeDashboardViewProps> = ({
  stripeState,
  onRunDubaiDemo,
  onStateChange,
}) => {
  const [filterCurrency, setFilterCurrency] = useState<'ALL' | CurrencyCode>('ALL');
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);

  const handleRefund = async (paymentId: string) => {
    setRefundingId(paymentId);
    setRefundError(null);
    try {
      const res = await fetch('/api/stripe/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Refund failed');
      onStateChange?.(data.state);
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : 'Refund failed');
    } finally {
      setRefundingId(null);
    }
  };

  const filteredPayments =
    filterCurrency === 'ALL'
      ? stripeState.payments
      : stripeState.payments.filter((p) => p.currency === filterCurrency);

  const totalPagesMetered = stripeState.meterEvents.reduce(
    (sum, evt) => sum + evt.creditsConsumed,
    0,
  );
  const settledLinks = stripeState.paymentLinks.filter((l) => l.status === 'paid').length;

  const realPayments = stripeState.payments.filter((p) => !p.isSample && p.status === 'succeeded');
  const grossVolumeInr = realPayments.reduce(
    (sum, p) => sum + p.amount * FX_INR_PER_UNIT[p.currency],
    0,
  );
  const countriesPaid = new Set(realPayments.map((p) => p.currency)).size;

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-neutral-500">
            <span>Stripe Merchant Ledger</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#114232]">
              {stripeState.mode === 'live_api' ? 'Stripe API Connected' : 'Stripe Test Sandbox'}
            </span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#0D1117]">
            Payments, Credits &amp; Metered Usage
          </h1>
        </div>

        <button
          type="button"
          onClick={onRunDubaiDemo}
          className="inline-flex items-center gap-1.5 border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Trigger Dubai AED 89 Demo
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 4-column Architectural KPI Strip */}
      <div className="grid grid-cols-2 border border-neutral-200 divide-y lg:grid-cols-4 lg:divide-y-0 lg:divide-x divide-neutral-200">
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Gross Settled Volume</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0D1117] tabular-nums">
            ≈ {formatInr(Math.round(grossVolumeInr))}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {realPayments.length} real payment{realPayments.length === 1 ? '' : 's'} · {countriesPaid} currenc{countriesPaid === 1 ? 'y' : 'ies'} (samples excluded)
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Credits Metered</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0D1117] tabular-nums">
            {totalPagesMetered} pages
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            patta_page_verified (1 cr/pg)
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Credit Pool Balance</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0D1117] tabular-nums">
            {stripeState.creditBalance} credits
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Auto top-up {stripeState.autoTopUpEnabled ? `at <${stripeState.autoTopUpThreshold}` : 'paused'}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-neutral-500">Broker Payment Links</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#0D1117] tabular-nums">
            {settledLinks} / {stripeState.paymentLinks.length} paid
          </p>
          <p className="mt-1 text-xs text-neutral-500">WhatsApp pay-and-verify</p>
        </div>
      </div>

      {/* Settled Stripe Payments Table */}
      <div className="border border-neutral-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-neutral-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#0D1117]">
              Stripe Checkout Payments
            </h2>
            <p className="text-xs text-neutral-500">
              Multi-currency settlements from NRI buyers in 7 currencies{' '}
              {stripeState.webhookVerified && (
                <span className="font-semibold text-[#114232]">· Signed webhooks verified</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-neutral-100 p-1 self-start sm:self-auto">
            {(['ALL', ...CURRENCIES] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setFilterCurrency(code)}
                className={`px-3 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                  filterCurrency === code
                    ? 'bg-[#0D1117] text-white'
                    : 'text-neutral-600 hover:text-[#0D1117]'
                }`}
              >
                {code === 'ALL' ? 'All' : code}
              </button>
            ))}
          </div>
        </div>

        {refundError && (
          <p className="border-b border-neutral-200 px-6 py-2 text-xs font-medium text-[#B91C1C]" role="alert">
            {refundError}
          </p>
        )}
        <p className="border-b border-neutral-200 bg-[#F8F8F6] px-6 py-2 text-[11px] text-neutral-600">
          Report-or-refund guarantee: if a Trust Report can&apos;t be completed, the fee goes back through a Stripe Refund. Rows marked SAMPLE are demo data, not real payments.
        </p>
        {filteredPayments.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#0D1117]">
              No settled Stripe Checkout payments yet for this filter.
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Complete a test checkout via the Dubai Buyer Demo or Credits tab and it will appear here directly from Stripe.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 pl-6 pr-3 text-right">Amount</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Customer &amp; Description</th>
                  <th className="py-3 px-3">Payment Intent / Link</th>
                  <th className="py-3 px-3 text-right">Credits</th>
                  <th className="py-3 px-3 text-right">Timestamp</th>
                  <th className="py-3 pl-3 pr-6 text-right">Guarantee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-[#F8F8F6]/70">
                    <td className="py-3.5 pl-6 pr-3 text-right font-mono text-sm font-semibold text-[#0D1117] tabular-nums whitespace-nowrap">
                      {formatCurrency(payment.amount, payment.currency)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {payment.status === 'refunded' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
                          <RotateCcw className="h-3.5 w-3.5" />
                          Refunded
                        </span>
                      ) : payment.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                          <Clock className="h-3.5 w-3.5" />
                          Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#114232]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Succeeded
                        </span>
                      )}
                      {payment.isSample && (
                        <span className="ml-2 border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-amber-700">
                          Sample
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-[#0D1117]">
                        {payment.customerName}{' '}
                        <span className="font-normal text-neutral-500">
                          · {payment.customerLocation}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-500">{payment.description}</div>
                      {payment.invoiceUrl && (
                        <a
                          href={payment.invoiceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-[#114232] underline underline-offset-2"
                        >
                          Stripe invoice
                        </a>
                      )}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-neutral-600">
                      <div>{payment.id}</div>
                      {payment.paymentLinkId && (
                        <div className="text-[11px] text-[#114232]">
                          Link: {payment.paymentLinkId}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#0D1117] tabular-nums">
                      +{payment.creditsGranted}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(payment.createdAt)}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      {payment.status === 'succeeded' && !payment.isSample ? (
                        <button
                          type="button"
                          disabled={refundingId === payment.id}
                          onClick={() => handleRefund(payment.id)}
                          className="text-xs font-semibold text-[#B45309] underline underline-offset-2 disabled:opacity-50"
                        >
                          {refundingId === payment.id ? 'Refunding…' : 'Refund'}
                        </button>
                      ) : payment.refundId ? (
                        <span className="font-mono text-[11px] text-neutral-500">{payment.refundId}</span>
                      ) : (
                        <span className="text-xs text-neutral-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom 2-column split: Meter Events + Stripe Event Log */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="border border-neutral-200 bg-white lg:col-span-7">
          <div className="border-b border-neutral-200 px-6 py-4">
            <h2 className="font-serif text-lg font-semibold text-[#0D1117]">
              Usage-Based Billing Meter Events
            </h2>
            <p className="text-xs text-neutral-500">
              1 credit deducted per verified document page (patta_page_verified)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-2.5 pl-6 pr-3">Dossier &amp; Plot</th>
                  <th className="py-2.5 px-3 text-right">Credits</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Event ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {stripeState.meterEvents.map((evt) => (
                  <tr key={evt.id}>
                    <td className="py-3 pl-6 pr-3">
                      <div className="font-mono text-xs font-semibold text-[#0D1117]">
                        {evt.reportId}
                      </div>
                      <div className="text-xs text-neutral-600">{evt.plotTitle}</div>
                      {evt.triggeredAutoTopUp && (
                        <div className="mt-0.5 text-[11px] font-medium text-[#114232]">
                          Triggered Stripe Billing Auto Top-Up (+10 credits)
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#B91C1C] tabular-nums">
                      -{evt.creditsConsumed}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#0D1117] tabular-nums">
                      {evt.remainingBalance} cr
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono text-xs text-neutral-500">
                      {evt.id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-neutral-200 bg-white lg:col-span-5">
          <div className="border-b border-neutral-200 px-6 py-4">
            <h2 className="font-serif text-lg font-semibold text-[#0D1117]">
              Stripe Event Log
            </h2>
            <p className="text-xs text-neutral-500">
              Live Checkout, Payment Link, and Billing Meter events
            </p>
          </div>
          <div className="divide-y divide-neutral-200">
            {stripeState.webhookLogs.slice(0, 7).map((log) => (
              <div key={log.id} className="px-6 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#114232]">
                    {log.type}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                    {formatShortDate(log.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-600">{log.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
