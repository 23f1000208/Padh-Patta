import React, { useState } from 'react';
import { Check, CreditCard, ExternalLink, Lock, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { CurrencyCode, PlanId, StripeAccountState, StripePaymentRecord } from '../types';
import { formatCurrency } from '../utils/specimenGenerator';
import { CURRENCIES as CURRENCY_CODES, CURRENCY_META, PRICING_TABLE } from '../pricing';

interface StripeCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  planId: PlanId;
  initialCurrency: CurrencyCode;
  plotTitle?: string;
  paymentLinkId?: string;
  defaultCustomerName?: string;
  defaultCustomerEmail?: string;
  defaultCustomerLocation?: string;
  stripeMode: 'live_api' | 'test_sandbox';
  onSuccess: (payment: StripePaymentRecord, updatedState: StripeAccountState) => void;
}

const PLAN_DETAILS: Record<
  PlanId,
  {
    title: string;
    subtitle: string;
    credits: number;
    prices: Record<CurrencyCode, number>;
  }
> = {
  single_check: {
    title: 'Single Plot Verification',
    subtitle: '1 Trust Report · 2 page credits · ≈ ₹1,999',
    credits: 2,
    prices: PRICING_TABLE.single_check.amounts,
  },
  family_pack_10: {
    title: 'NRI Family Credit Pack',
    subtitle: '10 page credits · ~5 reports · ≈ ₹7,999',
    credits: 10,
    prices: PRICING_TABLE.family_pack_10.amounts,
  },
  broker_pack_50: {
    title: 'Broker & Advisor Pack',
    subtitle: '50 page credits · metering & auto top-up · ≈ ₹34,999',
    credits: 50,
    prices: PRICING_TABLE.broker_pack_50.amounts,
  },
};

const CURRENCIES: Array<{ code: CurrencyCode; label: string }> = CURRENCY_CODES.map((code) => ({
  code,
  label: `${CURRENCY_META[code].flag} ${code}`,
}));

function isSafeStripeUrl(url: string | undefined): url is string {
  if (!url) return false;
  return url.startsWith('https://checkout.stripe.com/') || url.startsWith('https://buy.stripe.com/');
}

export const StripeCheckoutModal: React.FC<StripeCheckoutModalProps> = ({
  isOpen,
  onClose,
  planId,
  initialCurrency,
  plotTitle,
  paymentLinkId,
  defaultCustomerName = 'Arjun Mehta',
  defaultCustomerEmail = 'arjun.mehta@dubai-nri.example',
  defaultCustomerLocation = 'Dubai, UAE',
  stripeMode,
  onSuccess,
}) => {
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [customerEmail, setCustomerEmail] = useState(defaultCustomerEmail);
  const [customerLocation, setCustomerLocation] = useState(defaultCustomerLocation);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'apple_pay'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hostedSession, setHostedSession] = useState<{
    sessionId: string;
    url: string;
  } | null>(null);

  React.useEffect(() => {
    setCurrency(initialCurrency);
  }, [initialCurrency]);

  React.useEffect(() => {
    setCustomerName(defaultCustomerName);
    setCustomerEmail(defaultCustomerEmail);
    setCustomerLocation(defaultCustomerLocation);
    setHostedSession(null);
    setError(null);
  }, [defaultCustomerName, defaultCustomerEmail, defaultCustomerLocation, isOpen]);

  if (!isOpen) return null;

  const plan = PLAN_DETAILS[planId];
  const amount = plan.prices[currency];

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          currency,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerLocation: customerLocation.trim(),
          paymentLinkId,
          plotTitle,
          paymentMethod:
            paymentMethod === 'apple_pay'
              ? 'Apple Pay · Visa •••• 4242'
              : 'Visa •••• 4242',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Checkout failed.');
      }

      if (data.requiresHostedRedirect && isSafeStripeUrl(data.externalCheckoutUrl)) {
        setHostedSession({
          sessionId: data.payment.checkoutSessionId,
          url: data.externalCheckoutUrl,
        });
        return;
      }

      onSuccess(data.payment, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyHostedSession = async () => {
    if (!hostedSession) return;
    setError(null);
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/stripe/verify-session?session_id=${encodeURIComponent(hostedSession.sessionId)}`,
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not verify Stripe Checkout session.');
      }
      if (!data.paid) {
        setError(
          'Payment is still pending on Stripe. Complete payment in the Stripe Checkout tab first, then click Verify.',
        );
        return;
      }
      onSuccess(data.payment, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment status.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stripe-checkout-title"
    >
      <div className="w-full max-w-3xl overflow-hidden border border-neutral-300 bg-white shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left summary pane */}
          <div className="flex flex-col justify-between bg-[#F8F8F6] p-6 md:col-span-5 md:border-r md:border-neutral-200">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-serif text-base font-semibold text-[#0D1117]">
                  Patta Padh
                </span>
                <span className="font-mono text-[11px] text-[#114232]">
                  {stripeMode === 'live_api' ? 'Stripe API Connected' : 'Stripe Test Sandbox'}
                </span>
              </div>

              <div className="mt-6">
                <p className="text-xs font-medium text-neutral-500">Total due</p>
                <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-[#0D1117] tabular-nums">
                  {formatCurrency(amount, currency)}
                </p>
                <p className="mt-2 text-xs text-neutral-600">{plan.subtitle}</p>
              </div>

              {/* Currency switcher */}
              <div className="mt-6">
                <label className="block text-xs font-medium text-neutral-600">
                  Pay in your home currency
                </label>
                <div className="mt-2 grid grid-cols-3 gap-1 bg-neutral-200/70 p-1">
                  {CURRENCIES.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      disabled={Boolean(hostedSession)}
                      onClick={() => setCurrency(item.code)}
                      className={`px-2 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${
                        currency === item.code
                          ? 'bg-[#0D1117] text-white'
                          : 'text-neutral-600 hover:text-[#0D1117]'
                      }`}
                    >
                      {item.code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 space-y-3 border-t border-neutral-200 pt-4 text-xs text-neutral-600">
                <div className="flex items-start justify-between gap-2">
                  <span>{plan.title}</span>
                  <span className="font-mono font-medium text-[#0D1117] tabular-nums">
                    {formatCurrency(amount, currency)}
                  </span>
                </div>
                {plotTitle && (
                  <div className="text-neutral-500">
                    Property: <span className="text-[#0D1117]">{plotTitle}</span>
                  </div>
                )}
                {paymentLinkId && (
                  <div className="font-mono text-[11px] text-neutral-500">
                    Via Broker Link · {paymentLinkId}
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-neutral-200 pt-3 font-medium text-[#0D1117]">
                  <span>Credits granted</span>
                  <span className="font-mono tabular-nums">{plan.credits} page credits</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center gap-2 text-xs text-neutral-500">
              <ShieldCheck className="h-4 w-4 text-[#114232] shrink-0" />
              <span>Independent verification. Dossier delivered directly to buyer.</span>
            </div>
          </div>

          {/* Right payment form or Hosted Stripe Checkout handoff */}
          <div className="p-6 md:col-span-7">
            <div className="flex items-center justify-between">
              <h2
                id="stripe-checkout-title"
                className="font-serif text-lg font-semibold text-[#0D1117]"
              >
                {hostedSession ? 'Complete Payment on Stripe' : 'Stripe Checkout'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close checkout"
                className="p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0D1117]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {hostedSession ? (
              <div className="mt-5 space-y-5">
                <div className="border border-neutral-200 bg-[#F8F8F6] p-4">
                  <p className="text-xs font-semibold text-[#0D1117]">
                    Stripe Checkout Session Created
                  </p>
                  <p className="mt-1 font-mono text-xs text-neutral-600 break-all">
                    {hostedSession.sessionId}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                    Open your hosted Stripe Checkout page in a new tab to complete the{' '}
                    <span className="font-mono font-semibold text-[#0D1117]">
                      {formatCurrency(amount, currency)}
                    </span>{' '}
                    payment, then return here to verify settlement and upload your documents.
                  </p>
                </div>

                {error && (
                  <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                    {error}
                  </p>
                )}

                <div className="space-y-3">
                  <a
                    href={hostedSession.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 bg-[#114232] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap"
                  >
                    Open Hosted Stripe Checkout
                    <ExternalLink className="h-4 w-4" />
                  </a>

                  <button
                    type="button"
                    disabled={verifying}
                    onClick={handleVerifyHostedSession}
                    className="flex w-full items-center justify-center gap-2 border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0D1117] transition-colors hover:bg-neutral-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`} />
                    {verifying ? 'Checking Stripe API...' : "I've Paid — Verify Settlement & Continue"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePay}>
                {stripeMode !== 'live_api' && (
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        paymentMethod === 'card'
                          ? 'border-[#114232] bg-[#F0F7F4] text-[#114232]'
                          : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('apple_pay')}
                      className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        paymentMethod === 'apple_pay'
                          ? 'border-[#114232] bg-[#F0F7F4] text-[#114232]'
                          : 'border-neutral-200 text-neutral-600 hover:border-neutral-300'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Apple Pay
                    </button>
                  </div>
                )}

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      className="block text-xs font-medium text-neutral-700"
                      htmlFor="checkout-email"
                    >
                      Email for 1-page trust dossier
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="mt-1.5 w-full border border-neutral-300 px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        className="block text-xs font-medium text-neutral-700"
                        htmlFor="checkout-name"
                      >
                        Buyer full name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="mt-1.5 w-full border border-neutral-300 px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-xs font-medium text-neutral-700"
                        htmlFor="checkout-loc"
                      >
                        Location
                      </label>
                      <input
                        id="checkout-loc"
                        type="text"
                        required
                        value={customerLocation}
                        onChange={(e) => setCustomerLocation(e.target.value)}
                        className="mt-1.5 w-full border border-neutral-300 px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
                      />
                    </div>
                  </div>

                  {stripeMode === 'live_api' ? (
                    <div className="border border-neutral-200 bg-[#F8F8F6] p-3.5 text-xs text-neutral-600">
                      Creates a live Stripe Checkout Session on your connected Stripe account and opens Stripe&apos;s hosted payment page.
                    </div>
                  ) : (
                    paymentMethod === 'card' && (
                      <div className="border border-neutral-200 bg-[#F8F8F6] p-3.5">
                        <div className="flex items-center justify-between text-xs text-neutral-600">
                          <span className="font-medium text-[#0D1117]">Test card pre-filled</span>
                          <span className="font-mono text-[11px] text-neutral-500">VISA</span>
                        </div>
                        <div className="mt-2 font-mono text-sm text-[#0D1117] tabular-nums">
                          4242 •••• •••• 4242 &nbsp;·&nbsp; 12/28 &nbsp;·&nbsp; 424
                        </div>
                      </div>
                    )
                  )}

                  {error && (
                    <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 bg-[#114232] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E23] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Lock className="h-4 w-4" />
                    {submitting
                      ? 'Creating Stripe Session...'
                      : stripeMode === 'live_api'
                        ? `Continue to Stripe (${formatCurrency(amount, currency)})`
                        : `Pay ${formatCurrency(amount, currency)}`}
                  </button>

                  <p className="text-center text-[11px] text-neutral-500">
                    Powered by Stripe Checkout · Instant credit grant (1 credit per document page)
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
