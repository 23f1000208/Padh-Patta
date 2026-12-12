import React, { useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquare, Send } from 'lucide-react';
import type { BrokerPaymentLink, CurrencyCode, StripeAccountState } from '../types';
import { formatCurrency, formatShortDate } from '../utils/specimenGenerator';
import { CURRENCIES, PRICING_TABLE, guessBuyerCurrency } from '../pricing';

interface BrokerLinksViewProps {
  paymentLinks: BrokerPaymentLink[];
  onLinkCreated: (link: BrokerPaymentLink, updatedState: StripeAccountState) => void;
  onOpenBuyerCheckout: (link: BrokerPaymentLink) => void;
}

const CURRENCY_PRICES: Record<CurrencyCode, number> = PRICING_TABLE.single_check.amounts;

export const BrokerLinksView: React.FC<BrokerLinksViewProps> = ({
  paymentLinks,
  onLinkCreated,
  onOpenBuyerCheckout,
}) => {
  const [brokerName, setBrokerName] = useState('Raghav Choudhary');
  const [brokerAgency, setBrokerAgency] = useState('Alwar Heritage Properties');
  const [plotTitle, setPlotTitle] = useState('Plot 27, Behror Link Road, Alwar');
  const [khasraHint, setKhasraHint] = useState('Khasra 305/1');
  const [city, setCity] = useState('Alwar, Rajasthan');
  const [buyerName, setBuyerName] = useState('Siddharth Joshi');
  const [buyerLocation, setBuyerLocation] = useState('Dubai, UAE');
  const [buyerWhatsapp, setBuyerWhatsapp] = useState('+971 55 819 2044');
  const [currency, setCurrency] = useState<CurrencyCode>(guessBuyerCurrency);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedPreviewLink = paymentLinks[0];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/stripe/payment-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brokerName,
          brokerAgency,
          plotTitle,
          khasraHint,
          city,
          buyerName,
          buyerLocation,
          buyerWhatsapp,
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create payment link.');
      }
      onLinkCreated(data.link, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate link.');
    } finally {
      setCreating(false);
    }
  };

  const buildWhatsappMessage = (link: BrokerPaymentLink) =>
    `Namaste ${link.buyerName} ji, sharing an independent Patta Padh verification link for ${link.plotTitle} (${link.khasraHint}, ${link.city}). You can pay ${formatCurrency(
      link.amount,
      link.currency,
    )} directly on Stripe Checkout and upload the patta & seller ID for your 1-page trust dossier: ${link.shortUrl}`;

  const handleCopy = async (link: BrokerPaymentLink) => {
    try {
      await navigator.clipboard.writeText(buildWhatsappMessage(link));
      setCopiedId(link.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(link.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="space-y-12">
      <div className="max-w-3xl border-b border-neutral-200 pb-6">
        <p className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
          Stripe Payment Links · WhatsApp Broker Workflow
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#0D1117]">
          Send a Pay-and-Verify Link to Buyers Abroad
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">
          Local brokers and relatives in Alwar, Kota, or Udaipur generate a Stripe Payment Link in the NRI buyer&apos;s home currency (AED, USD, or GBP) and share it on WhatsApp. The buyer pays directly and receives an independent 1-page dossier.
        </p>
      </div>

      {/* Create Link + Live WhatsApp Preview */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
        <form onSubmit={handleCreate} className="lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-[#0D1117]">
            01. Generate Broker Payment Link
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Includes 2 page credits (Patta + Seller ID) settled directly via Stripe Checkout.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-broker">
                Broker or relative name
              </label>
              <input
                id="pl-broker"
                type="text"
                required
                value={brokerName}
                onChange={(e) => setBrokerName(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-agency">
                Agency or relation
              </label>
              <input
                id="pl-agency"
                type="text"
                value={brokerAgency}
                onChange={(e) => setBrokerAgency(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-plot">
                Plot / colony description
              </label>
              <input
                id="pl-plot"
                type="text"
                required
                value={plotTitle}
                onChange={(e) => setPlotTitle(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-khasra">
                Khasra number (if known)
              </label>
              <input
                id="pl-khasra"
                type="text"
                value={khasraHint}
                onChange={(e) => setKhasraHint(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 font-mono text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-city">
                City &amp; state
              </label>
              <input
                id="pl-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-buyer">
                NRI buyer name
              </label>
              <input
                id="pl-buyer"
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-loc">
                Buyer city / country
              </label>
              <input
                id="pl-loc"
                type="text"
                required
                value={buyerLocation}
                onChange={(e) => setBuyerLocation(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700" htmlFor="pl-wa">
                Buyer WhatsApp number
              </label>
              <input
                id="pl-wa"
                type="text"
                value={buyerWhatsapp}
                onChange={(e) => setBuyerWhatsapp(e.target.value)}
                className="mt-1.5 w-full border border-neutral-300 bg-white px-3 py-2 font-mono text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700">
                Buyer currency
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-1 bg-neutral-100 p-1">
                {CURRENCIES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                      currency === code
                        ? 'bg-[#0D1117] text-white'
                        : 'text-neutral-600 hover:text-[#0D1117]'
                    }`}
                  >
                    {code} {CURRENCY_PRICES[code]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p className="mt-4 text-xs font-medium text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-neutral-200 pt-5">
            <span className="font-mono text-xs text-neutral-500 tabular-nums">
              Charge to buyer: {formatCurrency(CURRENCY_PRICES[currency], currency)} · 2 credits
            </span>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 bg-[#114232] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {creating ? 'Creating Link...' : 'Create Stripe Payment Link'}
            </button>
          </div>
        </form>

        {/* Right: WhatsApp Buyer Preview */}
        <div className="flex flex-col justify-between border border-neutral-300 bg-[#F8F8F6] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0D1117]">
                02. WhatsApp Message Preview
              </h2>
              <MessageSquare className="h-4 w-4 text-neutral-500" />
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Forward directly to the NRI buyer abroad on WhatsApp.
            </p>

            {selectedPreviewLink && (
              <div className="mt-5 border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span className="font-semibold text-[#0D1117]">
                    {selectedPreviewLink.brokerName} · {selectedPreviewLink.brokerAgency}
                  </span>
                  <span className="font-mono text-[11px]">WhatsApp</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-neutral-800">
                  {buildWhatsappMessage(selectedPreviewLink)}
                </p>
                <div className="mt-4 border-t border-neutral-200 pt-3">
                  <div className="font-mono text-xs font-medium text-[#114232] truncate">
                    {selectedPreviewLink.shortUrl}
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">
                    Independent 1-page check ·{' '}
                    {formatCurrency(selectedPreviewLink.amount, selectedPreviewLink.currency)} via Stripe
                  </div>
                </div>
              </div>
            )}
          </div>

          {selectedPreviewLink && (
            <div className="mt-6 space-y-3 border-t border-neutral-200 pt-5">
              <div className="flex flex-wrap items-center gap-3">
                {selectedPreviewLink.shortUrl.startsWith('https://buy.stripe.com/') ? (
                  <a
                    href={selectedPreviewLink.shortUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 bg-[#114232] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Live Stripe Payment Link (
                    {formatCurrency(selectedPreviewLink.amount, selectedPreviewLink.currency)})
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenBuyerCheckout(selectedPreviewLink)}
                    className="inline-flex flex-1 items-center justify-center gap-2 bg-[#114232] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Buyer Checkout (
                    {formatCurrency(selectedPreviewLink.amount, selectedPreviewLink.currency)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(selectedPreviewLink)}
                  className="inline-flex items-center justify-center gap-1.5 border border-neutral-300 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap"
                >
                  {copiedId === selectedPreviewLink.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#114232]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Message
                    </>
                  )}
                </button>
              </div>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(buildWhatsappMessage(selectedPreviewLink))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#114232]" />
                Share Link on WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Active & Settled Broker Links Table */}
      <div className="border-t border-neutral-200 pt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-xl font-semibold text-[#0D1117]">
            Active &amp; Settled Broker Links
          </h2>
          <span className="font-mono text-xs text-neutral-500 tabular-nums">
            {paymentLinks.length} links
          </span>
        </div>

        <div className="mt-4 overflow-x-auto border border-neutral-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                <th className="py-3 pl-5 pr-3">Payment Link &amp; Plot</th>
                <th className="py-3 px-3">Broker</th>
                <th className="py-3 px-3">NRI Buyer</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 bg-white">
              {paymentLinks.map((link) => (
                <tr key={link.id} className="hover:bg-[#F8F8F6]/70">
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="font-medium text-[#0D1117]">{link.plotTitle}</div>
                    <div className="mt-0.5 font-mono text-xs text-neutral-500">
                      {link.id} · {link.khasraHint}
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="text-[#0D1117]">{link.brokerName}</div>
                    <div className="text-xs text-neutral-500">{link.brokerAgency}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="text-[#0D1117]">
                      {link.buyerName}
                      {link.isSample && (
                        <span className="ml-2 border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-amber-700">
                          Sample
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500">{link.buyerLocation}</div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#0D1117] tabular-nums">
                    {formatCurrency(link.amount, link.currency)}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-xs font-semibold ${
                        link.status === 'paid' ? 'text-[#114232]' : 'text-neutral-700'
                      }`}
                    >
                      {link.status === 'paid' ? 'Paid on Stripe' : 'Awaiting Buyer'}
                    </span>
                    <div className="text-[11px] text-neutral-500">
                      {formatShortDate(link.paidAt || link.createdAt)}
                    </div>
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(link)}
                        className="border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0D1117] hover:bg-neutral-50 whitespace-nowrap"
                      >
                        {copiedId === link.id ? 'Copied' : 'Copy WhatsApp'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBuyerCheckout(link)}
                        className="bg-[#114232] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0B2E23] whitespace-nowrap"
                      >
                        {link.status === 'paid' ? 'Pay Again' : 'Pay Link'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
