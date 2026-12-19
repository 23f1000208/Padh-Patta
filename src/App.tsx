import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, MapPin, ShieldAlert } from 'lucide-react';
import type {
  BrokerPaymentLink,
  CurrencyCode,
  PlanId,
  StripeAccountState,
  StripePaymentRecord,
  VerificationReport,
} from './types';
import { DocumentWorkbench, type DemoStage } from './components/DocumentWorkbench';
import { BrokerLinksView } from './components/BrokerLinksView';
import { CreditsBillingView, StripeDashboardView } from './components/BillingAndDashboardView';
import { StripeCheckoutModal } from './components/StripeCheckoutModal';
import { formatCurrency } from './utils/specimenGenerator';
import { CURRENCIES, CURRENCY_META, PRICING_TABLE, formatInr, guessBuyerCurrency, perPageLabel } from './pricing';

type NavTab = 'verify' | 'payment-links' | 'billing' | 'stripe-dashboard';

const HERO_IMAGE_PATH = '/src/assets/images/hero_alwar_land_1796831402256.jpg';
const DESK_IMAGE_PATH = '/src/assets/images/alwar_survey_desk_1796831403429.jpg';
const REPORTS_STORAGE_KEY = 'patta_padh_reports_v1';

const PREVIEW_RATES = Object.fromEntries(
  CURRENCIES.map((code) => [
    code,
    {
      total: PRICING_TABLE.single_check.amounts[code],
      perPage: perPageLabel('single_check', code),
      region: CURRENCY_META[code].region,
    },
  ]),
) as Record<CurrencyCode, { total: number; perPage: string; region: string }>;

const FALLBACK_STRIPE_STATE: StripeAccountState = {
  mode: 'test_sandbox',
  creditBalance: 6,
  autoTopUpEnabled: true,
  autoTopUpThreshold: 3,
  autoTopUpPackCredits: 10,
  autoTopUpCurrency: 'AED',
  payments: [],
  meterEvents: [],
  paymentLinks: [],
  webhookLogs: [],
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('verify');
  const [heroCurrency, setHeroCurrency] = useState<CurrencyCode>(guessBuyerCurrency);
  const [stripeState, setStripeState] = useState<StripeAccountState>(FALLBACK_STRIPE_STATE);
  const [reportsHistory, setReportsHistory] = useState<VerificationReport[]>(() => {
    try {
      const saved = localStorage.getItem(REPORTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [activeReport, setActiveReport] = useState<VerificationReport | null>(null);
  const [demoStage, setDemoStage] = useState<DemoStage>('idle');
  const [activePaymentIntentId, setActivePaymentIntentId] = useState<string | undefined>(
    undefined,
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  // Checkout Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPlanId, setCheckoutPlanId] = useState<PlanId>('single_check');
  const [checkoutCurrency, setCheckoutCurrency] = useState<CurrencyCode>('AED');
  const [checkoutPlotTitle, setCheckoutPlotTitle] = useState<string | undefined>(undefined);
  const [checkoutLinkId, setCheckoutLinkId] = useState<string | undefined>(undefined);
  const [checkoutBuyerName, setCheckoutBuyerName] = useState('Arjun Mehta');
  const [checkoutBuyerLocation, setCheckoutBuyerLocation] = useState('Dubai, UAE');

  const refreshStripeState = () => {
    fetch('/api/stripe/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StripeAccountState | null) => {
        if (data) setStripeState(data);
      })
      .catch(() => {
        // Keep current state if server restarts momentarily
      });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutStatus = params.get('checkout');
    const sessionId = params.get('session_id');

    if (checkoutStatus === 'success' && sessionId) {
      fetch(`/api/stripe/verify-session?session_id=${encodeURIComponent(sessionId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.paid && data.state) {
            setStripeState(data.state);
            setActivePaymentIntentId(data.payment?.id);
            setActiveTab('verify');
            setDemoStage('paid_ready_upload');
          } else {
            refreshStripeState();
          }
        })
        .catch(() => refreshStripeState())
        .finally(() => {
          window.history.replaceState({}, '', window.location.pathname);
        });
    } else {
      refreshStripeState();
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'stripe-dashboard' || activeTab === 'payment-links') {
      refreshStripeState();
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reportsHistory.slice(0, 12)));
    } catch {
      // Ignore storage quota errors
    }
  }, [reportsHistory]);

  const dubaiLink =
    stripeState.paymentLinks.find((l) => l.id === 'plink_alw_raghav_412') ||
    stripeState.paymentLinks[0];

  const handleStartDubaiDemo = () => {
    setActiveTab('verify');
    setActiveReport(null);
    setDemoStage('whatsapp_link');
    setTimeout(() => {
      document.getElementById('verify-workbench')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleOpenDubaiCheckout = () => {
    setCheckoutPlanId('single_check');
    setCheckoutCurrency('AED');
    setCheckoutPlotTitle(dubaiLink?.plotTitle || 'Plot 42, Mauja Kala Kuan Extension, Alwar');
    setCheckoutLinkId(dubaiLink?.id || 'plink_alw_raghav_412');
    setCheckoutBuyerName(dubaiLink?.buyerName || 'Arjun Mehta');
    setCheckoutBuyerLocation(dubaiLink?.buyerLocation || 'Dubai, UAE');
    setCheckoutOpen(true);
  };

  const handleOpenBuyerLinkCheckout = (link: BrokerPaymentLink) => {
    setCheckoutPlanId('single_check');
    setCheckoutCurrency(link.currency);
    setCheckoutPlotTitle(link.plotTitle);
    setCheckoutLinkId(link.id);
    setCheckoutBuyerName(link.buyerName);
    setCheckoutBuyerLocation(link.buyerLocation);
    setCheckoutOpen(true);
  };

  const handleSelectPackCheckout = (planId: PlanId, currency: CurrencyCode) => {
    setCheckoutPlanId(planId);
    setCheckoutCurrency(currency);
    setCheckoutPlotTitle(undefined);
    setCheckoutLinkId(undefined);
    setCheckoutBuyerName('Arjun Mehta');
    setCheckoutBuyerLocation(
      currency === 'USD' ? 'Austin, US' : currency === 'GBP' ? 'London, UK' : 'Dubai, UAE',
    );
    setCheckoutOpen(true);
  };

  const handleCheckoutSuccess = (
    payment: StripePaymentRecord,
    updatedState: StripeAccountState,
  ) => {
    setStripeState(updatedState);
    setActivePaymentIntentId(payment.id);
    setCheckoutOpen(false);

    if (payment.paymentLinkId) {
      setActiveTab('verify');
      setActiveReport(null);
      setDemoStage('paid_ready_upload');
      setTimeout(() => {
        document.getElementById('verify-workbench')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleReportGenerated = (
    report: VerificationReport,
    updatedStripe: StripeAccountState,
  ) => {
    setStripeState(updatedStripe);
    setActiveReport(report);
    setReportsHistory((prev) => [report, ...prev.filter((r) => r.reportId !== report.reportId)]);
    if (demoStage !== 'idle') {
      setDemoStage('report_ready');
    }
    setTimeout(() => {
      document.getElementById('verify-workbench')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleUpdateAutoTopUp = async (
    enabled: boolean,
    threshold: number,
    currency: CurrencyCode,
  ) => {
    const res = await fetch('/api/stripe/auto-topup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled, threshold, currency }),
    });
    if (res.ok) {
      const data = await res.json();
      setStripeState((prev) => ({
        ...prev,
        autoTopUpEnabled: data.autoTopUpEnabled,
        autoTopUpThreshold: data.autoTopUpThreshold,
        autoTopUpCurrency: data.autoTopUpCurrency,
      }));
    }
  };

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'verify', label: 'Verify' },
    { id: 'payment-links', label: 'Payment Links' },
    { id: 'billing', label: 'Credits' },
    { id: 'stripe-dashboard', label: 'Stripe Dashboard' },
  ];

  const activeRate = PREVIEW_RATES[heroCurrency];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0D1117]">
      {/* Strict 3-Zone Institutional Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            className="font-serif text-xl font-semibold tracking-tight text-[#0D1117] whitespace-nowrap shrink-0"
          >
            Patta Padh
          </button>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-neutral-600"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#114232] text-[#0D1117]'
                      : 'border-transparent text-neutral-600 hover:border-neutral-300 hover:text-[#0D1117]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleStartDubaiDemo}
              className="bg-[#114232] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap shrink-0"
            >
              Run Dubai Demo
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-neutral-100 px-6 py-2.5 text-xs font-medium text-neutral-600"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 ${
                activeTab === item.id ? 'font-semibold text-[#114232]' : 'text-neutral-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'verify' && (
          <>
            {/* Band 1: Full-Bleed Institutional Hero + Live Interactive Audit Preview */}
            <section className="border-b border-neutral-200 bg-white">
              <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-12 lg:grid-cols-12 lg:py-16 items-stretch">
                {/* Left: Authoritative Proposition */}
                <div className="flex flex-col justify-between lg:col-span-6">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
                      For first-time buyers in India &amp; NRIs abroad · Starting in Alwar
                    </p>
                    <h1 className="mt-4 font-serif text-[clamp(2.4rem,4vw,3.45rem)] font-semibold leading-[1.08] tracking-tight text-[#0D1117]">
                      Check the land papers before you pay the advance.
                    </h1>
                    <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-600">
                      You don&apos;t need to know legal terms. Upload phone photos of the Patta, Jamabandi, 90A conversion order and Seller ID, from Alwar or from abroad. Gemini vision reads the English and Hindi records, Patta Padh&apos;s Rajasthan rules catch owner mismatches, unapproved colonies and Aravalli green-belt risks, and you get a plain-language Safe / Check / Stop answer. Anything uncertain goes to manual review instead of a guess.
                    </p>
                  </div>

                  <div className="mt-9 space-y-6">
                    <div className="flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={handleStartDubaiDemo}
                        className="inline-flex items-center gap-2 bg-[#114232] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap shrink-0"
                      >
                        Run Dubai Buyer Demo (AED 89 ≈ ₹1,999)
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          document
                            .getElementById('verify-workbench')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="text-sm font-semibold text-[#0D1117] underline decoration-neutral-300 underline-offset-4 transition-colors hover:decoration-[#0D1117] whitespace-nowrap shrink-0"
                      >
                        Upload your documents
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-neutral-200 pt-4 font-mono text-xs text-neutral-500 tabular-nums">
                      <span>Pay in your own currency</span>
                      <span aria-hidden="true">·</span>
                      <span>Report-or-refund guarantee</span>
                      <span aria-hidden="true">·</span>
                      <span>Secured by Stripe</span>
                    </div>
                  </div>
                </div>

                {/* Right: Live Interactive Wise + Harvey AI Audit Specimen */}
                <div className="flex flex-col justify-between border border-neutral-300 bg-[#F8F8F6] lg:col-span-6">
                  {/* Top: Transparent Multi-Currency Calculator Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-5 py-3.5">
                    <div>
                      <p className="text-xs font-semibold text-[#0D1117]">
                        Upfront Report Fee · {activeRate.region}
                      </p>
                      <p className="font-mono text-[11px] text-neutral-500 tabular-nums">
                        {formatCurrency(activeRate.total, heroCurrency)} ≈ {formatInr(PRICING_TABLE.single_check.inrAnchor)} · 2 pages ({activeRate.perPage})
                      </p>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-1 bg-neutral-100 p-1 sm:flex sm:flex-wrap">
                      {CURRENCIES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setHeroCurrency(code)}
                          className={`px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                            heroCurrency === code
                              ? 'bg-[#0D1117] text-white'
                              : 'text-neutral-600 hover:text-[#0D1117]'
                          }`}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Middle: Verbatim Cross-Document Discrepancy Comparison */}
                  <div className="space-y-4 p-5">
                    <div className="flex items-center justify-between font-mono text-[11px] text-neutral-500">
                      <span>SAMPLE DOSSIER · PLOT 42, KALA KUAN, ALWAR</span>
                      <span>KHASRA 412/2</span>
                    </div>

                    <div className="grid grid-cols-1 gap-px border border-neutral-200 bg-neutral-200 sm:grid-cols-2">
                      <div className="bg-white p-4">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                          01. Patta Allottee
                        </p>
                        <p className="mt-1.5 text-sm font-bold text-[#0D1117]">
                          RAJESH KUMAR SHARMA
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-neutral-500 tabular-nums">
                          Patta ALW/KK/2019/4821 · 96% OCR
                        </p>
                      </div>
                      <div className="bg-white p-4">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                          02. Seller PAN Card
                        </p>
                        <p className="mt-1.5 text-sm font-bold text-[#B91C1C]">
                          RAMESH CHAND VERMA
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-neutral-500 tabular-nums">
                          PAN ACXPV4821K · 98% OCR
                        </p>
                      </div>
                    </div>

                    {/* Verbatim Findings Preview */}
                    <div className="space-y-2.5 border border-[#FECACA] bg-[#FEF2F2] p-4">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#B91C1C]">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        Hold Transfer — Owner Identity Mismatch
                      </div>
                      <p className="text-xs leading-relaxed text-[#0D1117]">
                        Name on Seller PAN does not match recorded allottee on Patta. Additionally, Section 90A conversion order is pending near Aravalli foothills buffer.
                      </p>
                    </div>

                    <div className="flex items-center justify-between border border-neutral-200 bg-white px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-[#B45309]">
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                        Issuing Seal OCR 68% — Flagged for Manual Review
                      </span>
                      <span className="font-mono text-[11px] text-neutral-500">Zero Guessing</span>
                    </div>
                  </div>

                  {/* Bottom Interactive Trigger */}
                  <div className="flex items-center justify-between border-t border-neutral-200 bg-white px-5 py-3.5">
                    <span className="text-xs text-neutral-500">
                      Test live OCR + real Stripe Checkout on this exact case
                    </span>
                    <button
                      type="button"
                      onClick={handleStartDubaiDemo}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#114232] hover:underline whitespace-nowrap shrink-0"
                    >
                      Replay Case
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Band 1b: The advance trap, who it is for, and hidden risks */}
            <section className="border-b border-neutral-200 bg-[#0F2A20] text-white" aria-labelledby="advance-trap-heading">
              <div className="mx-auto max-w-6xl px-6 py-16">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-[#A7C4B5]">
                      The 30–40% advance trap
                    </p>
                    <h2 id="advance-trap-heading" className="mt-3 font-serif text-3xl font-semibold leading-tight tracking-tight">
                      The deal is final. You pay the advance. Days later, you find the dispute.
                    </h2>
                    <p className="mt-4 text-sm leading-relaxed text-[#D7E4DD]">
                      India&apos;s land and legal system is complex. Records are spread across the Patta, Jamabandi, conversion orders, the registry and the courts, often in Hindi and legal language. Most buyers pay a large advance as soon as the deal is agreed, and only later learn the property has a family dispute, an existing bank loan, a court case, or a seller who isn&apos;t the real owner. By then the money is stuck.
                    </p>
                    <p className="mt-4 text-sm font-semibold text-white">
                      Patta Padh is built to be used before the advance, when you have the most to lose.
                    </p>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div className="border border-[#2E5444] bg-[#13362A] p-5">
                      <h3 className="text-sm font-semibold text-white">Who it&apos;s for</h3>
                      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#D7E4DD]">
                        <li>First-time home and plot buyers anywhere in India</li>
                        <li>New government employees and salaried families buying their first property</li>
                        <li>Ordinary buyers who don&apos;t know legal terms and can&apos;t judge documents themselves</li>
                        <li>NRIs buying back home from Dubai, London or Toronto</li>
                      </ul>
                    </div>

                    <div className="border border-[#2E5444] bg-[#13362A] p-5">
                      <h3 className="text-sm font-semibold text-white">Hidden risks we look for</h3>
                      <p className="mt-3 font-mono text-[11px] uppercase tracking-wider text-[#A7C4B5]">Checked today</p>
                      <ul className="mt-2 space-y-1.5 text-sm text-[#D7E4DD]">
                        <li>Seller is not the recorded owner</li>
                        <li>Khasra number or area doesn&apos;t match across papers</li>
                        <li>Colony without 90A / UIT approval</li>
                        <li>Plot inside the Aravalli green belt or eco-zone</li>
                      </ul>
                      <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#F2C94C]">Coming next</p>
                      <ul className="mt-2 space-y-1.5 text-sm text-[#D7E4DD]">
                        <li>Family and inheritance disputes</li>
                        <li>Bank loan or mortgage on the property</li>
                        <li>Pending court cases</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Band 2: Full-Bleed Verification Workspace */}
            <section className="border-b border-neutral-200 bg-white">
              <div className="mx-auto max-w-6xl px-6 py-14">
                <DocumentWorkbench
                  demoStage={demoStage}
                  dubaiLink={dubaiLink}
                  activePaymentIntentId={activePaymentIntentId}
                  creditBalance={stripeState.creditBalance}
                  reportsHistory={reportsHistory}
                  activeReport={activeReport}
                  onSelectReport={setActiveReport}
                  onReportGenerated={handleReportGenerated}
                  onOpenDubaiCheckout={handleOpenDubaiCheckout}
                  onOpenStripeDashboard={() => setActiveTab('stripe-dashboard')}
                  onExitDemo={() => setDemoStage('idle')}
                />
              </div>
            </section>

            {/* Band 3: Full-Bleed Editorial Rajasthan Field Context */}
            <section className="border-b border-neutral-200 bg-[#F6F6F3]">
              <div className="mx-auto max-w-6xl px-6 py-16">
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-5">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-neutral-500">
                      Built in Rajasthan · Starting from Alwar
                    </p>
                    <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight tracking-tight text-[#0D1117]">
                      Why NRIs lose lakhs to forged pattas and unapproved colonies
                    </h2>
                    <p className="mt-4 text-sm leading-relaxed text-neutral-700">
                      Families in Dubai, London, and the US routinely buy residential plots in Alwar, Kota, and Udaipur relying solely on WhatsApp forwards from a relative or local broker. Recent police arrests across Kota and Udaipur exposed rampant patta forgery, forged Aadhaar/PAN entries in sale deeds, and layouts carved into restricted Aravalli green-belt land.
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-neutral-700">
                      We are a three-person data science team from Rajasthan building a verified property marketplace starting in Alwar. Patta Padh is the independent document-trust layer buyers can run in minutes before wiring token money.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-neutral-300 pt-5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setActiveTab('payment-links')}
                        className="text-[#114232] hover:underline"
                      >
                        Create a Broker WhatsApp Link →
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('billing')}
                        className="text-[#0D1117] hover:underline"
                      >
                        Explore Credit Packs &amp; Auto Top-Up →
                      </button>
                    </div>
                  </div>

                  {/* Documentary Photo Pair */}
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
                    <figure className="space-y-2.5">
                      <div className="aspect-[4/3] overflow-hidden border border-neutral-300 bg-neutral-900">
                        {!heroImgFailed ? (
                          <img
                            src={HERO_IMAGE_PATH}
                            alt="Demarcated residential land plots near Alwar, Rajasthan with the Aravalli hills in the background"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-neutral-300">
                            <MapPin className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <figcaption className="font-serif text-xs italic text-neutral-600">
                        Fig. 1 — Developing residential plots bordering the Aravalli foothills outside Alwar, where Section 90A conversion and green-belt checks are critical.
                      </figcaption>
                    </figure>

                    <figure className="space-y-2.5">
                      <div className="aspect-[4/3] overflow-hidden border border-neutral-300 bg-neutral-200">
                        {!deskImgFailed ? (
                          <img
                            src={DESK_IMAGE_PATH}
                            alt="Rajasthan property registry folders, brass scale, and cadastral parcel map on a verification desk"
                            referrerPolicy="no-referrer"
                            onError={() => setDeskImgFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-neutral-500 text-xs">
                            Rajasthan Cadastral Records Desk
                          </div>
                        )}
                      </div>
                      <figcaption className="font-serif text-xs italic text-neutral-600">
                        Fig. 2 — Traditional tehsil patta, jamabandi, and cadastral checks that previously forced overseas buyers to fly down or wait weeks.
                      </figcaption>
                    </figure>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'payment-links' && (
          <div className="mx-auto max-w-6xl px-6 py-12">
            <BrokerLinksView
              paymentLinks={stripeState.paymentLinks}
              onLinkCreated={(_link, updatedState) => setStripeState(updatedState)}
              onOpenBuyerCheckout={handleOpenBuyerLinkCheckout}
            />
          </div>
        )}

        {activeTab === 'billing' && (
          <div className="mx-auto max-w-6xl px-6 py-12">
            <CreditsBillingView
              stripeState={stripeState}
              onSelectPlanCheckout={handleSelectPackCheckout}
              onUpdateAutoTopUp={handleUpdateAutoTopUp}
            />
          </div>
        )}

        {activeTab === 'stripe-dashboard' && (
          <div className="mx-auto max-w-6xl px-6 py-12">
            <StripeDashboardView
              stripeState={stripeState}
              onRunDubaiDemo={handleStartDubaiDemo}
              onStateChange={setStripeState}
            />
          </div>
        )}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-serif text-sm font-semibold text-[#0D1117]">Patta Padh</span>
            <span aria-hidden="true">·</span>
            <span>Alwar, Rajasthan · Independent NRI Property Due Diligence</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              className="hover:text-[#0D1117]"
            >
              Verify
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payment-links')}
              className="hover:text-[#0D1117]"
            >
              Payment Links
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="hover:text-[#0D1117]"
            >
              Credits
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stripe-dashboard')}
              className="hover:text-[#0D1117]"
            >
              Stripe Dashboard
            </button>
          </div>
        </div>
      </footer>

      {/* Multi-Currency Stripe Checkout Modal */}
      <StripeCheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        planId={checkoutPlanId}
        initialCurrency={checkoutCurrency}
        plotTitle={checkoutPlotTitle}
        paymentLinkId={checkoutLinkId}
        defaultCustomerName={checkoutBuyerName}
        defaultCustomerLocation={checkoutBuyerLocation}
        stripeMode={stripeState.mode}
        onSuccess={handleCheckoutSuccess}
      />
    </div>
  );
}
