import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import Stripe from 'stripe';
import type {
  BrokerPaymentLink,
  CurrencyCode,
  DocumentCategory,
  ExtractedDocumentSummary,
  OverallVerdict,
  PlanId,
  RiskCheckResult,
  StripeAccountState,
  StripeMeterEvent,
  StripePaymentRecord,
  StripeWebhookLog,
  VerificationReport,
} from './src/types.ts';
import { CURRENCIES, PRICING_TABLE } from './src/pricing.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Authoritative server-side pricing table lives in src/pricing.ts (never trust client-supplied prices)
const VALID_CURRENCIES = new Set<CurrencyCode>(CURRENCIES);
const VALID_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const VALID_DOC_CATEGORIES = new Set<DocumentCategory>([
  'patta',
  'seller_id',
  'jamabandi',
  'conversion_order',
]);

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sanitizeText(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function toCurrencyCode(raw: string | null | undefined): CurrencyCode {
  const upper = (raw || 'AED').toUpperCase() as CurrencyCode;
  return VALID_CURRENCIES.has(upper) ? upper : 'AED';
}

// Initialize Stripe SDK dynamically from server-side environment secret
function getStripeClient(): {
  client: Stripe | null;
  keyKind: 'live' | 'test' | 'publishable_wrong_type' | 'invalid_format' | 'none';
  envVarUsed: string | null;
} {
  const candidates: Array<[string, string | undefined]> = [
    ['STRIPE_SECRET_KEY', process.env.STRIPE_SECRET_KEY],
    ['patta_read', process.env.patta_read],
    ['PATTA_READ', process.env.PATTA_READ],
  ];

  for (const [envName, raw] of candidates) {
    const trimmed = raw?.trim() || '';
    if (!trimmed) continue;

    if (trimmed.startsWith('sk_live_') || trimmed.startsWith('rk_live_')) {
      return { client: new Stripe(trimmed), keyKind: 'live', envVarUsed: envName };
    }
    if (trimmed.startsWith('sk_test_') || trimmed.startsWith('rk_test_')) {
      return { client: new Stripe(trimmed), keyKind: 'test', envVarUsed: envName };
    }
    if (trimmed.startsWith('pk_')) {
      return { client: null, keyKind: 'publishable_wrong_type', envVarUsed: envName };
    }
    return { client: null, keyKind: 'invalid_format', envVarUsed: envName };
  }

  return { client: null, keyKind: 'none', envVarUsed: null };
}

const initialStripe = getStripeClient();
const initialNow = Date.now();

// Track settled session IDs so verifying a session twice does not double-grant credits
const creditedSessionIds = new Set<string>();
// Payment intents refunded under the report-or-refund guarantee
const refundedPaymentIntents = new Map<string, string>(); // pi -> refund id

function grantCreditsForSession(sessionId: string, credits: number): boolean {
  if (creditedSessionIds.has(sessionId)) return false;
  creditedSessionIds.add(sessionId);
  stripeState.creditBalance += credits;
  return true;
}

const stripeState: StripeAccountState = {
  mode: initialStripe.client ? 'live_api' : 'test_sandbox',
  creditBalance: 6,
  autoTopUpEnabled: true,
  autoTopUpThreshold: 3,
  autoTopUpPackCredits: 10,
  autoTopUpCurrency: 'AED',
  payments: initialStripe.client
    ? []
    : [
        {
          id: 'pi_3Qx8L2PattaAlw01',
          checkoutSessionId: 'cs_test_a19f02e88b4c11',
          createdAt: new Date(initialNow - 1000 * 60 * 60 * 19).toISOString(),
          amount: 96,
          currency: 'USD',
          status: 'succeeded',
          customerName: 'Neha Agarwal',
          customerEmail: 'neha.agarwal@example.com',
          customerLocation: 'Austin, US',
          description: 'NRI Family Credit Pack (10 Credits)',
          planId: 'family_pack_10',
          creditsGranted: 10,
          paymentMethod: 'Visa •••• 4242',
          stripeMode: 'test_sandbox',
          isSample: true,
        },
        {
          id: 'pi_3Qx4K9PattaJpr02',
          checkoutSessionId: 'cs_test_b82d14a90c7f22',
          createdAt: new Date(initialNow - 1000 * 60 * 60 * 46).toISOString(),
          amount: 19,
          currency: 'GBP',
          status: 'succeeded',
          customerName: 'Vikram Singh Rathore',
          customerEmail: 'vikram.rathore@example.co.uk',
          customerLocation: 'London, UK',
          description: 'Single Plot Verification (2 Pages) — Behror Highway Plot',
          planId: 'single_check',
          creditsGranted: 2,
          paymentLinkId: 'plink_alw_behror_08',
          paymentMethod: 'Apple Pay · Mastercard •••• 8819',
          stripeMode: 'test_sandbox',
          isSample: true,
        },
      ],
  meterEvents: [
    {
      id: 'mtr_evt_91a8c4e2',
      eventName: 'patta_page_verified',
      createdAt: new Date(initialNow - 1000 * 60 * 60 * 18).toISOString(),
      creditsConsumed: 4,
      reportId: 'RPT-ALW-2026-084',
      plotTitle: 'Plot 18B, Tijara Road Scheme, Alwar',
      remainingBalance: 6,
      triggeredAutoTopUp: false,
    },
  ],
  paymentLinks: [
    {
      id: 'plink_alw_raghav_412',
      shortUrl: 'https://pay.pattapadh.in/alw-412-aed89',
      createdAt: new Date(initialNow - 1000 * 60 * 24).toISOString(),
      brokerName: 'Raghav Choudhary',
      brokerAgency: 'Alwar Heritage Properties',
      plotTitle: 'Plot 42, Mauja Kala Kuan Extension, Alwar',
      khasraHint: 'Khasra 412/2',
      city: 'Alwar, Rajasthan',
      buyerName: 'Arjun Mehta',
      buyerLocation: 'Dubai, UAE',
      buyerWhatsapp: '+971 50 482 1930',
      currency: 'AED',
      amount: 89,
      creditsIncluded: 2,
      status: 'active',
      isSample: true,
    },
    {
      id: 'plink_alw_behror_08',
      shortUrl: 'https://pay.pattapadh.in/alw-behror-gbp19',
      createdAt: new Date(initialNow - 1000 * 60 * 60 * 48).toISOString(),
      brokerName: 'Mahendra Yadav',
      brokerAgency: 'NCR-Alwar Land Desk',
      plotTitle: 'Plot 08, Neemrana-Behror Corridor',
      khasraHint: 'Khasra 118/4',
      city: 'Alwar, Rajasthan',
      buyerName: 'Vikram Singh Rathore',
      buyerLocation: 'London, UK',
      buyerWhatsapp: '+44 7700 900412',
      currency: 'GBP',
      amount: 19,
      creditsIncluded: 2,
      status: 'paid',
      isSample: true,
      paidAt: new Date(initialNow - 1000 * 60 * 60 * 46).toISOString(),
      paymentIntentId: 'pi_3Qx4K9PattaJpr02',
    },
  ],
  webhookLogs: [
    {
      id: 'evt_3Qx9mN2a8c11',
      type: 'payment_link.created',
      createdAt: new Date(initialNow - 1000 * 60 * 24).toISOString(),
      summary: 'Sample: broker link plink_alw_raghav_412 generated for AED 89.00 (Dubai buyer)',
      relatedId: 'plink_alw_raghav_412',
    },
  ],
};

function appendWebhook(
  type: StripeWebhookLog['type'],
  summary: string,
  relatedId: string,
): void {
  stripeState.webhookLogs.unshift({
    id: makeId('evt'),
    type,
    createdAt: new Date().toISOString(),
    summary,
    relatedId,
  });
  if (stripeState.webhookLogs.length > 30) {
    stripeState.webhookLogs.length = 30;
  }
}

// Sync real Stripe Checkout Sessions, Payment Links, and Events when STRIPE_SECRET_KEY is configured
async function syncLiveStripeState(): Promise<StripeAccountState> {
  const { client } = getStripeClient();
  stripeState.mode = client ? 'live_api' : 'test_sandbox';
  if (!client) {
    return stripeState;
  }

  try {
    const [sessionsList, linksList, eventsList] = await Promise.all([
      client.checkout.sessions.list({ limit: 15, expand: ['data.invoice'] }),
      client.paymentLinks.list({ limit: 15, expand: ['data.line_items'] }),
      client.events.list({ limit: 15 }),
    ]);

    const livePayments: StripePaymentRecord[] = sessionsList.data
      .filter((s) => s.payment_status === 'paid' || s.status === 'complete')
      .map((s) => {
        const planIdRaw = (s.metadata?.planId || 'single_check') as PlanId;
        const planId: PlanId = PRICING_TABLE[planIdRaw] ? planIdRaw : 'single_check';
        const creditsGranted = Number(s.metadata?.credits) || PRICING_TABLE[planId].credits;
        const piId =
          typeof s.payment_intent === 'string'
            ? s.payment_intent
            : s.payment_intent?.id || s.id;

        return {
          id: piId,
          checkoutSessionId: s.id,
          createdAt: new Date(s.created * 1000).toISOString(),
          amount: (s.amount_total ?? 0) / 100,
          currency: toCurrencyCode(s.currency),
          status: 'succeeded',
          customerName: s.customer_details?.name || s.metadata?.buyerName || 'Stripe Customer',
          customerEmail: s.customer_details?.email || s.customer_email || '—',
          customerLocation:
            s.metadata?.buyerLocation ||
            s.customer_details?.address?.country ||
            'Stripe Checkout',
          description: s.metadata?.plotTitle
            ? `${PRICING_TABLE[planId].name} — ${s.metadata.plotTitle}`
            : PRICING_TABLE[planId].name,
          planId,
          creditsGranted,
          paymentLinkId:
            typeof s.payment_link === 'string'
              ? s.payment_link
              : s.metadata?.paymentLinkId || undefined,
          paymentMethod: s.payment_method_types?.[0]
            ? `Stripe ${s.payment_method_types[0]}`
            : 'Stripe Checkout',
          stripeMode: 'live_api',
          ...(refundedPaymentIntents.has(piId)
            ? { status: 'refunded' as const, refundId: refundedPaymentIntents.get(piId) }
            : {}),
          invoiceUrl:
            typeof s.invoice === 'object' && s.invoice ? s.invoice.hosted_invoice_url || undefined : undefined,
        };
      });

    // Merge live payments with any local auto top-up records
    const seenIds = new Set(livePayments.map((p) => p.checkoutSessionId));
    const localOnly = stripeState.payments.filter(
      (p) => p.stripeMode === 'live_api' && !seenIds.has(p.checkoutSessionId),
    );
    stripeState.payments = [...livePayments, ...localOnly];

    // Map real Stripe Payment Links
    if (linksList.data.length > 0) {
      const liveLinks: BrokerPaymentLink[] = linksList.data.map((l) => {
        const firstLine = l.line_items?.data?.[0];
        const unitAmount = firstLine?.price?.unit_amount
          ? firstLine.price.unit_amount / 100
          : 49;
        const currency = toCurrencyCode(firstLine?.price?.currency || 'aed');
        const paidSession = livePayments.find((p) => p.paymentLinkId === l.id);

        return {
          id: l.id,
          shortUrl: l.url,
          createdAt: new Date().toISOString(),
          brokerName: l.metadata?.brokerName || 'Patta Padh Broker',
          brokerAgency: l.metadata?.brokerAgency || 'Stripe Payment Link',
          plotTitle: l.metadata?.plotTitle || firstLine?.description || 'Property Verification',
          khasraHint: l.metadata?.khasraHint || 'Khasra via upload',
          city: l.metadata?.city || 'Alwar, Rajasthan',
          buyerName: l.metadata?.buyerName || 'NRI Buyer',
          buyerLocation: l.metadata?.buyerLocation || 'Overseas',
          buyerWhatsapp: l.metadata?.buyerWhatsapp || '—',
          currency,
          amount: unitAmount,
          creditsIncluded: 2,
          status: paidSession ? 'paid' : 'active',
          paidAt: paidSession?.createdAt,
          paymentIntentId: paidSession?.id,
        };
      });
      stripeState.paymentLinks = liveLinks;
    }

    // Map real Stripe Events into webhook logs
    if (eventsList.data.length > 0) {
      const mappedLogs: StripeWebhookLog[] = eventsList.data.map((evt) => {
        const rawType = String(evt.type);
        const allowedType: StripeWebhookLog['type'] =
          rawType === 'checkout.session.completed' ||
          rawType === 'payment_intent.succeeded' ||
          rawType === 'payment_link.created' ||
          rawType === 'billing.meter_event.created' ||
          rawType === 'charge.refunded'
            ? (rawType as StripeWebhookLog['type'])
            : 'payment_intent.succeeded';
        return {
          id: evt.id,
          type: allowedType,
          createdAt: new Date(evt.created * 1000).toISOString(),
          summary: `Stripe event ${rawType} (API ${evt.api_version || 'live'})`,
          relatedId: (evt.data?.object as { id?: string } | undefined)?.id || evt.id,
        };
      });
      stripeState.webhookLogs = mappedLogs;
    }
  } catch (err) {
    console.warn('Stripe live sync warning:', err instanceof Error ? err.message : err);
  }

  return stripeState;
}

// Gemini models to try in order. A busy model (503/429) is retried once, then the next model is used.
// Override with GEMINI_MODEL and GEMINI_FALLBACK_MODELS (comma-separated) in Secrets if needed.
const GEMINI_MODELS = [
  ...new Set([
    process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen',
    ...(process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-latest')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ]),
];

function geminiErrorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isGeminiBusyError(err: unknown): boolean {
  return /\b(429|500|503)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand|INTERNAL/i.test(geminiErrorText(err));
}

function isGeminiModelMissing(err: unknown): boolean {
  return /\b404\b|NOT_FOUND|is not found|not supported for generateContent/i.test(geminiErrorText(err));
}

async function generateWithRetry(
  ai: GoogleGenAI,
  request: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
) {
  let lastErr: unknown;
  let lastBusyErr: unknown;
  for (const [index, model] of GEMINI_MODELS.entries()) {
    // Each model gets 2 tries, so a busy model hands over quickly.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({ ...request, model });
      } catch (err) {
        lastErr = err;
        if (isGeminiModelMissing(err)) {
          console.warn(`Gemini model ${model} is not available; trying the next model`);
          break;
        }
        if (!isGeminiBusyError(err)) throw err;
        lastBusyErr = err;
        const waitMs = 1000 * 2 ** attempt + Math.floor(Math.random() * 400);
        if (attempt === 1) {
          if (index + 1 < GEMINI_MODELS.length) console.warn(`Gemini model ${model} still busy; switching to ${GEMINI_MODELS[index + 1]}`);
          break;
        }
        console.warn(`Gemini model ${model} busy; retrying in ${waitMs} ms`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  // Prefer reporting "busy" over a later "model not found", so the user sees the real reason.
  throw lastBusyErr ?? lastErr;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Structured Gemini Vision Schema for Indian Land Document OCR & Cross-Check
const verificationResponseSchema = {
  type: Type.OBJECT,
  properties: {
    overallVerdict: {
      type: Type.STRING,
      description: 'Must be one of: HIGH_RISK, MANUAL_REVIEW, VERIFIED_CLEAR',
    },
    verdictSummary: {
      type: Type.STRING,
      description: 'Plain-English 1-2 sentence executive conclusion for an NRI buyer.',
    },
    documents: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          documentName: { type: Type.STRING },
          documentCategory: { type: Type.STRING },
          detectedType: { type: Type.STRING },
          languageDetected: { type: Type.STRING },
          ownerName: { type: Type.STRING },
          ownerNameConfidence: { type: Type.INTEGER },
          khasraNumber: { type: Type.STRING },
          khasraConfidence: { type: Type.INTEGER },
          plotArea: { type: Type.STRING },
          areaConfidence: { type: Type.INTEGER },
          issueDate: { type: Type.STRING },
          dateConfidence: { type: Type.INTEGER },
          issuingAuthority: { type: Type.STRING },
          authorityConfidence: { type: Type.INTEGER },
          colonyOrMauja: { type: Type.STRING },
          idNumberMasked: { type: Type.STRING },
          rawObservations: { type: Type.STRING },
          manualReviewFields: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'documentName',
          'documentCategory',
          'detectedType',
          'languageDetected',
          'ownerName',
          'ownerNameConfidence',
          'khasraNumber',
          'khasraConfidence',
          'plotArea',
          'areaConfidence',
          'issueDate',
          'dateConfidence',
          'issuingAuthority',
          'authorityConfidence',
          'colonyOrMauja',
          'idNumberMasked',
          'rawObservations',
          'manualReviewFields',
        ],
      },
    },
    checks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          status: {
            type: Type.STRING,
            description: 'Must be one of: pass, warning, red_flag, manual_review',
          },
          headline: { type: Type.STRING },
          explanation: { type: Type.STRING },
          evidence: { type: Type.STRING },
        },
        required: ['id', 'title', 'category', 'status', 'headline', 'explanation', 'evidence'],
      },
    },
    nextSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['overallVerdict', 'verdictSummary', 'documents', 'checks', 'nextSteps'],
};

const app = express();

// Signed Stripe webhook: must read the raw body, so it is registered before express.json().
// Set STRIPE_WEBHOOK_SECRET (whsec_...) from Stripe Dashboard → Developers → Webhooks
// (or `stripe listen --forward-to <APP_URL>/api/stripe/webhook`).
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const { client } = getStripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const signature = req.headers['stripe-signature'];
  if (!client || !secret || typeof signature !== 'string') {
    res.status(400).send('Webhook not configured');
    return;
  }

  let event: Stripe.Event;
  try {
    event = client.webhooks.constructEvent(req.body, signature, secret);
  } catch (err) {
    console.warn('Stripe webhook signature failed:', err instanceof Error ? err.message : err);
    res.status(400).send('Invalid signature');
    return;
  }

  stripeState.webhookVerified = true;

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const planIdRaw = (session.metadata?.planId || 'single_check') as PlanId;
    const planId: PlanId = PRICING_TABLE[planIdRaw] ? planIdRaw : 'single_check';
    const credits = Number(session.metadata?.credits) || PRICING_TABLE[planId].credits;
    const granted = grantCreditsForSession(session.id, credits);
    appendWebhook(
      'checkout.session.completed',
      `Signed webhook: ${String(session.currency).toUpperCase()} ${((session.amount_total ?? 0) / 100).toFixed(2)} paid` +
        (granted ? ` · +${credits} credits` : ' · already credited'),
      session.id,
    );
  } else if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object as Stripe.PaymentIntent;
    appendWebhook('payment_intent.succeeded', `Signed webhook: PaymentIntent ${pi.id} succeeded`, pi.id);
  } else if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge;
    appendWebhook(
      'charge.refunded',
      `Signed webhook: ${charge.currency.toUpperCase()} ${(charge.amount_refunded / 100).toFixed(2)} refunded`,
      charge.id,
    );
  }

  res.json({ received: true });
});

app.use(express.json({ limit: '16mb' }));

// Report-or-refund guarantee: refund a payment when a Trust Report cannot be completed.
app.post('/api/stripe/refund', async (req, res) => {
  try {
    const paymentId = sanitizeText(req.body?.paymentId, 80);
    const reason = sanitizeText(req.body?.reason, 200) || 'Report could not be completed (report-or-refund guarantee)';
    const record = stripeState.payments.find((p) => p.id === paymentId);
    if (!record) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    if (record.isSample) {
      res.status(400).json({ error: 'This is sample demo data, not a real payment.' });
      return;
    }
    if (record.status === 'refunded') {
      res.status(409).json({ error: 'This payment is already refunded.' });
      return;
    }

    const { client } = getStripeClient();
    let refundId = makeId('re_test');
    if (client && record.stripeMode === 'live_api') {
      if (!record.id.startsWith('pi_')) {
        res.status(400).json({ error: 'Payment has no settled PaymentIntent yet.' });
        return;
      }
      const refund = await client.refunds.create({
        payment_intent: record.id,
        reason: 'requested_by_customer',
        metadata: { guarantee: 'report_or_refund', note: reason },
      });
      refundId = refund.id;
    }

    refundedPaymentIntents.set(record.id, refundId);
    record.status = 'refunded';
    record.refundId = refundId;
    stripeState.creditBalance = Math.max(0, stripeState.creditBalance - record.creditsGranted);
    appendWebhook(
      'charge.refunded',
      `Refund ${refundId}: ${record.currency} ${record.amount.toFixed(2)} returned to ${record.customerName} · ${reason}`,
      record.id,
    );

    const state = client ? await syncLiveStripeState() : stripeState;
    res.json({ refundId, state });
  } catch (err) {
    console.error('Refund error:', err);
    res.status(502).json({ error: err instanceof Error ? err.message : 'Refund failed.' });
  }
});

app.get('/api/health', (_req, res) => {
  const { client, keyKind, envVarUsed } = getStripeClient();
  res.json({
    ok: true,
    stripeMode: client ? 'live_api' : 'test_sandbox',
    stripeKeyKind: keyKind,
    envVarUsed,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
  });
});

app.get('/api/stripe/state', async (_req, res) => {
  const state = await syncLiveStripeState();
  res.json(state);
});

app.get('/api/stripe/verify-session', async (req, res) => {
  try {
    const sessionId = sanitizeText(req.query?.session_id, 120);
    if (!/^cs_(?:test|live)_[A-Za-z0-9_]+$/.test(sessionId)) {
      res.status(400).json({ error: 'Invalid Stripe Checkout Session ID.' });
      return;
    }

    const { client } = getStripeClient();
    if (!client) {
      res.status(400).json({ error: 'Stripe API key is not configured on the server.' });
      return;
    }

    const session = await client.checkout.sessions.retrieve(sessionId);
    const isPaid = session.payment_status === 'paid' || session.status === 'complete';

    if (!isPaid) {
      res.json({
        paid: false,
        paymentStatus: session.payment_status,
        status: session.status,
      });
      return;
    }

    const planIdRaw = (session.metadata?.planId || 'single_check') as PlanId;
    const planId: PlanId = PRICING_TABLE[planIdRaw] ? planIdRaw : 'single_check';
    const creditsGranted = Number(session.metadata?.credits) || PRICING_TABLE[planId].credits;

    grantCreditsForSession(session.id, creditsGranted);

    const updatedState = await syncLiveStripeState();
    const matchedPayment =
      updatedState.payments.find((p) => p.checkoutSessionId === session.id) || {
        id:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.id,
        checkoutSessionId: session.id,
        createdAt: new Date(session.created * 1000).toISOString(),
        amount: (session.amount_total ?? 0) / 100,
        currency: toCurrencyCode(session.currency),
        status: 'succeeded' as const,
        customerName: session.customer_details?.name || session.metadata?.buyerName || 'NRI Buyer',
        customerEmail: session.customer_details?.email || session.customer_email || '',
        customerLocation: session.metadata?.buyerLocation || 'Overseas',
        description: PRICING_TABLE[planId].name,
        planId,
        creditsGranted,
        paymentLinkId: session.metadata?.paymentLinkId || undefined,
        paymentMethod: 'Stripe Checkout',
        stripeMode: 'live_api' as const,
      };

    res.json({
      paid: true,
      payment: matchedPayment,
      state: updatedState,
    });
  } catch (err) {
    console.error('Error verifying Stripe session:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to verify Stripe Checkout session.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/stripe/auto-topup', (req, res) => {
  const { enabled, threshold, currency } = req.body ?? {};
  if (typeof enabled === 'boolean') {
    stripeState.autoTopUpEnabled = enabled;
  }
  if (typeof threshold === 'number' && Number.isInteger(threshold) && threshold >= 1 && threshold <= 20) {
    stripeState.autoTopUpThreshold = threshold;
  }
  if (typeof currency === 'string' && VALID_CURRENCIES.has(currency as CurrencyCode)) {
    stripeState.autoTopUpCurrency = currency as CurrencyCode;
  }
  res.json({
    autoTopUpEnabled: stripeState.autoTopUpEnabled,
    autoTopUpThreshold: stripeState.autoTopUpThreshold,
    autoTopUpCurrency: stripeState.autoTopUpCurrency,
  });
});

app.post('/api/stripe/payment-links', async (req, res) => {
  try {
    const brokerName = sanitizeText(req.body?.brokerName, 80);
    const brokerAgency = sanitizeText(req.body?.brokerAgency, 100);
    const plotTitle = sanitizeText(req.body?.plotTitle, 140);
    const khasraHint = sanitizeText(req.body?.khasraHint, 60);
    const city = sanitizeText(req.body?.city, 80) || 'Alwar, Rajasthan';
    const buyerName = sanitizeText(req.body?.buyerName, 80);
    const buyerLocation = sanitizeText(req.body?.buyerLocation, 80) || 'Dubai, UAE';
    const buyerWhatsapp = sanitizeText(req.body?.buyerWhatsapp, 30);
    const currencyRaw = sanitizeText(req.body?.currency, 10).toUpperCase() as CurrencyCode;
    const currency: CurrencyCode = VALID_CURRENCIES.has(currencyRaw) ? currencyRaw : 'AED';

    if (!brokerName || !plotTitle || !buyerName) {
      res.status(400).json({ error: 'Broker name, plot title, and buyer name are required.' });
      return;
    }

    const plan = PRICING_TABLE.single_check;
    const amount = plan.amounts[currency];
    const { client } = getStripeClient();

    let linkId = makeId('plink');
    const slug = `${city.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 4)}-${crypto
      .randomBytes(2)
      .toString('hex')}-${currency.toLowerCase()}${amount}`;
    let shortUrl = `https://pay.pattapadh.in/${slug}`;

    if (client) {
      const price = await client.prices.create({
        currency: currency.toLowerCase(),
        unit_amount: amount * 100,
        product_data: {
          name: `Patta Padh Verification — ${plotTitle}`,
        },
      });
      const realLink = await client.paymentLinks.create({
        line_items: [{ price: price.id, quantity: 1 }],
        billing_address_collection: 'required',
        phone_number_collection: { enabled: true },
        invoice_creation: { enabled: true },
        after_completion: {
          type: 'redirect',
          redirect: { url: `${process.env.APP_URL || `http://localhost:${PORT}`}/?checkout=success&session_id={CHECKOUT_SESSION_ID}` },
        },
        metadata: {
          brokerName,
          brokerAgency: brokerAgency || 'Independent Property Advisor',
          plotTitle,
          khasraHint: khasraHint || 'Pending upload',
          buyerName,
          buyerLocation,
          buyerWhatsapp: buyerWhatsapp || '—',
          city,
          planId: 'single_check',
          credits: String(plan.credits),
        },
      });
      linkId = realLink.id;
      shortUrl = realLink.url;
    }

    const linkRecord: BrokerPaymentLink = {
      id: linkId,
      shortUrl,
      createdAt: new Date().toISOString(),
      brokerName,
      brokerAgency: brokerAgency || 'Independent Property Advisor',
      plotTitle,
      khasraHint: khasraHint || 'Pending upload',
      city,
      buyerName,
      buyerLocation,
      buyerWhatsapp: buyerWhatsapp || '+971 50 000 0000',
      currency,
      amount,
      creditsIncluded: plan.credits,
      status: 'active',
    };

    stripeState.paymentLinks.unshift(linkRecord);
    appendWebhook(
      'payment_link.created',
      `Payment Link ${linkRecord.id} created by ${brokerName} for ${currency} ${amount.toFixed(2)}`,
      linkRecord.id,
    );

    const updatedState = client ? await syncLiveStripeState() : stripeState;
    res.status(201).json({ link: linkRecord, state: updatedState });
  } catch (err) {
    console.error('Error creating payment link:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to create Stripe Payment Link.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/stripe/checkout', async (req, res) => {
  try {
    const planIdRaw = sanitizeText(req.body?.planId, 40) as PlanId;
    const plan = PRICING_TABLE[planIdRaw];
    if (!plan) {
      res.status(400).json({ error: 'Invalid billing plan selected.' });
      return;
    }

    const currencyRaw = sanitizeText(req.body?.currency, 10).toUpperCase() as CurrencyCode;
    const currency: CurrencyCode = VALID_CURRENCIES.has(currencyRaw) ? currencyRaw : 'AED';
    const customerName = sanitizeText(req.body?.customerName, 80) || 'Arjun Mehta';
    const customerEmail = sanitizeText(req.body?.customerEmail, 120) || 'arjun.mehta@dubai-nri.example';
    const customerLocation = sanitizeText(req.body?.customerLocation, 80) || 'Dubai, UAE';
    const paymentMethod = sanitizeText(req.body?.paymentMethod, 60) || 'Visa •••• 4242';
    const paymentLinkId = sanitizeText(req.body?.paymentLinkId, 60) || undefined;
    const plotTitle = sanitizeText(req.body?.plotTitle, 140);

    const amount = plan.amounts[currency];
    const { client } = getStripeClient();

    if (client) {
      const origin = process.env.APP_URL || `http://localhost:${PORT}`;
      const session = await client.checkout.sessions.create({
        mode: 'payment',
        customer_email: customerEmail,
        // International NRI buyers: Stripe localises the page, collects a billing address
        // (needed for cross-border payments), a WhatsApp number, and issues a proper invoice.
        locale: 'auto',
        billing_address_collection: 'required',
        phone_number_collection: { enabled: true },
        customer_creation: 'always',
        invoice_creation: {
          enabled: true,
          invoice_data: {
            description: `Patta Padh land-document Trust Report${plotTitle ? ` · ${plotTitle}` : ''}`,
            footer: 'Report-or-refund guarantee: if we cannot complete your report, the fee is refunded in full.',
            metadata: { planId: planIdRaw, plotTitle: plotTitle || '' },
          },
        },
        payment_intent_data: {
          description: plotTitle ? `${plan.name} — ${plotTitle}` : plan.name,
          metadata: { planId: planIdRaw, credits: String(plan.credits), plotTitle: plotTitle || '' },
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: currency.toLowerCase(),
              unit_amount: amount * 100,
              product_data: {
                name: plotTitle ? `${plan.name} — ${plotTitle}` : plan.name,
                description: plan.description,
              },
            },
          },
        ],
        metadata: {
          planId: planIdRaw,
          credits: String(plan.credits),
          paymentLinkId: paymentLinkId || '',
          buyerName: customerName,
          buyerLocation: customerLocation,
          plotTitle: plotTitle || '',
        },
        success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?checkout=cancelled`,
      });

      const pendingPayment: StripePaymentRecord = {
        id: session.id,
        checkoutSessionId: session.id,
        createdAt: new Date().toISOString(),
        amount,
        currency,
        status: 'pending',
        customerName,
        customerEmail,
        customerLocation,
        description: plotTitle ? `${plan.name} — ${plotTitle}` : plan.name,
        planId: planIdRaw,
        creditsGranted: plan.credits,
        paymentLinkId,
        paymentMethod: 'Stripe Hosted Checkout',
        stripeMode: 'live_api',
      };

      res.status(201).json({
        payment: pendingPayment,
        requiresHostedRedirect: true,
        externalCheckoutUrl: session.url,
        state: stripeState,
      });
      return;
    }

    // Built-in Stripe Test Sandbox flow when STRIPE_SECRET_KEY is not set
    const payment: StripePaymentRecord = {
      id: makeId('pi_3Q'),
      checkoutSessionId: makeId('cs_test'),
      createdAt: new Date().toISOString(),
      amount,
      currency,
      status: 'succeeded',
      customerName,
      customerEmail,
      customerLocation,
      description: plotTitle ? `${plan.name} — ${plotTitle}` : plan.name,
      planId: planIdRaw,
      creditsGranted: plan.credits,
      paymentLinkId,
      paymentMethod,
      stripeMode: 'test_sandbox',
    };

    stripeState.payments.unshift(payment);
    stripeState.creditBalance += plan.credits;

    if (paymentLinkId) {
      const targetLink = stripeState.paymentLinks.find((l) => l.id === paymentLinkId);
      if (targetLink) {
        targetLink.status = 'paid';
        targetLink.paidAt = payment.createdAt;
        targetLink.paymentIntentId = payment.id;
      }
    }

    appendWebhook(
      'checkout.session.completed',
      `${currency} ${amount.toFixed(2)} paid by ${customerName} (${customerLocation}) · +${plan.credits} credits`,
      payment.id,
    );
    appendWebhook(
      'payment_intent.succeeded',
      `PaymentIntent ${payment.id} settled (${paymentMethod})`,
      payment.id,
    );

    res.status(201).json({
      payment,
      requiresHostedRedirect: false,
      state: stripeState,
    });
  } catch (err) {
    console.error('Error processing checkout:', err);
    const message =
      err instanceof Error ? err.message : 'Checkout could not be completed on Stripe.';
    res.status(502).json({ error: message });
  }
});

async function recordUsageCredits(
  pages: number,
  reportId: string,
  plotTitle: string,
): Promise<StripeMeterEvent> {
  const safePages = Math.max(1, Math.min(10, Math.round(pages)));
  stripeState.creditBalance = Math.max(0, stripeState.creditBalance - safePages);

  let triggeredAutoTopUp = false;
  if (stripeState.autoTopUpEnabled && stripeState.creditBalance < stripeState.autoTopUpThreshold) {
    triggeredAutoTopUp = true;
    const topUpPlan = PRICING_TABLE.family_pack_10;
    const topUpAmount = topUpPlan.amounts[stripeState.autoTopUpCurrency];
    const autoPaymentId = makeId('pi_auto');
    stripeState.creditBalance += topUpPlan.credits;

    stripeState.payments.unshift({
      id: autoPaymentId,
      checkoutSessionId: makeId('cs_auto'),
      createdAt: new Date().toISOString(),
      amount: topUpAmount,
      currency: stripeState.autoTopUpCurrency,
      status: 'succeeded',
      customerName: 'Auto Top-Up (Stripe Billing)',
      customerEmail: 'billing@pattapadh.in',
      customerLocation: 'Automated Threshold Trigger',
      description: `Auto Top-Up · ${topUpPlan.name}`,
      planId: 'family_pack_10',
      creditsGranted: topUpPlan.credits,
      paymentMethod: 'Saved Card •••• 4242',
      stripeMode: stripeState.mode,
    });

    appendWebhook(
      'invoice.auto_topup.paid',
      `Auto top-up billed ${stripeState.autoTopUpCurrency} ${topUpAmount.toFixed(2)} (+${topUpPlan.credits} credits)`,
      autoPaymentId,
    );
  }

  let meterEventId = makeId('mtr_evt');
  const { client } = getStripeClient();
  if (client) {
    try {
      // Attempt to emit a live Stripe Billing Meter event if the merchant has configured a customer & meter
      const customers = await client.customers.list({ limit: 1 });
      const firstCustomerId = customers.data[0]?.id;
      if (firstCustomerId) {
        const liveMeter = await client.billing.meterEvents.create({
          event_name: 'patta_page_verified',
          payload: {
            stripe_customer_id: firstCustomerId,
            value: String(safePages),
          },
        });
        meterEventId = liveMeter.identifier || meterEventId;
      }
    } catch (meterErr) {
      // Meter may not be configured yet in merchant's Stripe Billing dashboard; keep local meter ledger accurate
      console.info(
        'Stripe Billing Meter optional notice:',
        meterErr instanceof Error ? meterErr.message : meterErr,
      );
    }
  }

  const meterEvent: StripeMeterEvent = {
    id: meterEventId,
    eventName: 'patta_page_verified',
    createdAt: new Date().toISOString(),
    creditsConsumed: safePages,
    reportId,
    plotTitle,
    remainingBalance: stripeState.creditBalance,
    triggeredAutoTopUp,
  };

  stripeState.meterEvents.unshift(meterEvent);
  appendWebhook(
    'billing.meter_event.created',
    `Meter event patta_page_verified consumed ${safePages} credit(s) for ${reportId}`,
    meterEvent.id,
  );

  return meterEvent;
}

app.post('/api/verify-documents', async (req, res) => {
  try {
    const rawDocs = Array.isArray(req.body?.documents) ? req.body.documents : [];
    if (rawDocs.length === 0 || rawDocs.length > 4) {
      res.status(400).json({ error: 'Upload between 1 and 4 document images to verify.' });
      return;
    }

    const plotTitle = sanitizeText(req.body?.plotTitle, 140) || 'Residential Plot Verification';
    const city = sanitizeText(req.body?.city, 80) || 'Alwar, Rajasthan';
    const buyerName = sanitizeText(req.body?.buyerName, 80) || 'NRI Buyer';
    const buyerLocation = sanitizeText(req.body?.buyerLocation, 80) || 'Dubai, UAE';
    const currencyRaw = sanitizeText(req.body?.currency, 10).toUpperCase() as CurrencyCode;
    const currency: CurrencyCode = VALID_CURRENCIES.has(currencyRaw) ? currencyRaw : 'AED';
    const paymentIntentId = sanitizeText(req.body?.paymentIntentId, 60) || undefined;
    const paymentLinkId = sanitizeText(req.body?.paymentLinkId, 60) || undefined;

    const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const docDescriptions: string[] = [];

    for (let i = 0; i < rawDocs.length; i++) {
      const doc = rawDocs[i];
      const category = VALID_DOC_CATEGORIES.has(doc?.category)
        ? (doc.category as DocumentCategory)
        : 'patta';
      const fileName = sanitizeText(doc?.fileName, 100) || `document_${i + 1}.png`;
      const dataUrl = typeof doc?.dataUrl === 'string' ? doc.dataUrl : '';

      const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({
          error: `Document "${fileName}" must be a valid PNG, JPEG, or WebP image.`,
        });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      if (!VALID_MIME_TYPES.has(mimeType) || base64Data.length > 6_500_000) {
        res.status(400).json({
          error: `Document "${fileName}" exceeds the allowed image size or format.`,
        });
        return;
      }

      imageParts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
      docDescriptions.push(`Image ${i + 1}: "${fileName}" (labeled by user as: ${category})`);
    }

    const totalPages = rawDocs.reduce(
      (sum: number, d: { pageCount?: number }) =>
        sum + (typeof d?.pageCount === 'number' && d.pageCount >= 1 && d.pageCount <= 4 ? d.pageCount : 1),
      0,
    );

    const ai = getGeminiClient();

    const systemInstruction = `You are the forensic Indian land-record extraction and due-diligence engine powering Patta Padh (built for Rajasthan and Tier-2/3 Indian property markets such as Alwar, Kota, Udaipur, and Jaipur).

Your mandate is to protect overseas NRI buyers (UAE, US, UK) from title forgery, forged seller Aadhaar/PAN IDs, unapproved agricultural colonies, and Aravalli green-belt encroachments by producing a verifiable, legal-grade 1-page Title Audit Brief.

STRICT FORENSIC & ZERO-HALLUCINATION RULES:
1. VERBATIM EXTRACTION: Read every uploaded image (Patta / Allotment Deed, Seller PAN/Aadhaar ID, Apna Khata Jamabandi / Khatauni, or Rajasthan Land Revenue Act Section 90A Conversion Order) in both English and Hindi/Devanagari. Never invent, autocomplete, or infer text that is not visibly printed.
2. HONEST CONFIDENCE & MANUAL REVIEW (ZERO GUESSING): Score each extracted field 0–100 based on visual clarity. If a seal, stamp, issuing authority line, date, or signature is smudged, faded, partially obscured, or ambiguous, score it below 80 and add that exact field name to "manualReviewFields" so an empanelled Rajasthan property advocate reviews it manually.
3. MANDATORY 5-POINT FORENSIC AUDIT (return exactly 5 items in "checks"):
   - Check 1 (category: "Identity Match"): Compare Allottee / Owner Name (and Father/Husband Name where present) on the Patta/Jamabandi against the Name on the Seller ID (PAN/Aadhaar). Distinguish minor Hindi-to-English spelling transliterations from true person/surname mismatches. If the Patta owner and Seller ID belong to different individuals (e.g. "Rajesh Kumar Sharma" vs "Ramesh Chand Verma"), you MUST set status to "red_flag", explicitly cite both names and ID numbers verbatim in headline & evidence, and set overallVerdict to "HIGH_RISK". Also validate PAN 10-character structure (5 letters, 4 digits, 1 letter; 4th char 'P' for individual) and mask sensitive middle digits in idNumberMasked if Aadhaar.
   - Check 2 (category: "Land Records"): Verify Khasra number, Mauja/Village, Plot number, and Area consistency across documents. Note whether a current Apna Khata Jamabandi (Khatauni) with live mutation entry was provided; if missing, flag as "warning" explaining that current ownership chain and bank lien/encumbrance cannot be confirmed without Jamabandi.
   - Check 3 (category: "Approvals & 90A"): Under Rajasthan Land Revenue Act Section 90A, agricultural land must be formally converted to non-agricultural residential use and allotted via UIT (Urban Improvement Trust), JDA, or Nagar Parishad. Flag Gram Panchayat pattas in urban peripheries, missing 90A conversion orders, or "90A Pending" wording as "red_flag" or "warning" with statutory context.
   - Check 4 (category: "Aravalli & Eco-Zone"): Inspect Mauja, colony, and boundary notes for proximity to Aravalli foothills, Siliserh, Sariska Tiger Reserve buffer, forest boundary, green belt, or eco-sensitive zones (where Supreme Court & Rajasthan Forest Dept orders prohibit residential regularization). Flag any indicator clearly as "warning" or "red_flag"; if clearly inside an approved UIT urban master-plan sector away from green belt, mark "pass" with evidence.
   - Check 5 (category: "Document Integrity"): Inspect official stamp legibility, non-judicial stamp paper consistency, date plausibility, and forged-ID tampering cues. If any seal/authority/date is smudged or scored < 82%, set status to "manual_review" and specify which exact element requires physical/tehsil inspection.
4. VERDICT LOGIC:
   - "HIGH_RISK": Any check has status "red_flag" (e.g., Owner Name Mismatch or confirmed invalid/prohibited land).
   - "MANUAL_REVIEW": No "red_flag", but any check is "warning" or "manual_review" or any extracted field confidence < 82%.
   - "VERIFIED_CLEAR": Strictly reserved for complete, high-confidence, matching documents with valid UIT/90A approvals and zero risk flags.
5. TONE & PRECISION: Write like a senior Indian real estate due-diligence counsel advising a client in Dubai or London—concise, factual, specific, citing exact extracted strings, Khasra numbers, and Rajasthan portals (Apna Khata Rajasthan, e-Panjiyan, UIT Alwar).`;

    const promptText = `Conduct a forensic 5-point property document audit for NRI buyer ${buyerName} (${buyerLocation}) evaluating "${plotTitle}" in ${city}.

Uploaded document pages (${rawDocs.length}):
${docDescriptions.join('\n')}

Return verbatim field extractions with honest 0–100 confidence scores, populate manualReviewFields for any smudged or <82% confidence field, execute all 5 verification checks with direct verbatim evidence from the images, and provide 3–4 concrete, Rajasthan-specific action items before any token money or wire transfer.`;

    const response = await generateWithRetry(ai, {
      contents: {
        parts: [...imageParts, { text: promptText }],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: verificationResponseSchema,
      },
    });

    const rawJson = (response.text ?? '').trim();
    if (!rawJson) {
      res.status(502).json({ error: 'Document extraction returned an empty response. Please retry.' });
      return;
    }

    const parsed = JSON.parse(rawJson) as {
      overallVerdict: OverallVerdict;
      verdictSummary: string;
      documents: ExtractedDocumentSummary[];
      checks: RiskCheckResult[];
      nextSteps: string[];
    };

    const reportId = `RPT-ALW-${new Date().getFullYear()}-${crypto
      .randomInt(100, 999)
      .toString()}`;

    const checks: RiskCheckResult[] = Array.isArray(parsed.checks) ? parsed.checks : [];
    const docs: ExtractedDocumentSummary[] = Array.isArray(parsed.documents)
      ? parsed.documents
      : [];

    const redFlagCount = checks.filter((c) => c.status === 'red_flag').length;
    const manualReviewFromFields = docs.reduce(
      (acc, d) => acc + (Array.isArray(d.manualReviewFields) ? d.manualReviewFields.length : 0),
      0,
    );
    const manualReviewFromChecks = checks.filter((c) => c.status === 'manual_review').length;
    const manualReviewCount = Math.max(manualReviewFromFields, manualReviewFromChecks);

    const normalizedVerdict: OverallVerdict =
      redFlagCount > 0
        ? 'HIGH_RISK'
        : parsed.overallVerdict === 'VERIFIED_CLEAR' && manualReviewCount === 0
          ? 'VERIFIED_CLEAR'
          : 'MANUAL_REVIEW';

    // Record usage-based Stripe Billing Meter Event (1 credit per document page)
    const meterEvent = await recordUsageCredits(totalPages, reportId, plotTitle);

    const report: VerificationReport = {
      reportId,
      createdAt: new Date().toISOString(),
      plotTitle,
      city,
      buyerName,
      buyerLocation,
      currency,
      creditsUsed: meterEvent.creditsConsumed,
      paymentIntentId,
      paymentLinkId,
      engineLabel: 'Gemini Vision · Patta Padh rules engine',
      overallVerdict: normalizedVerdict,
      verdictSummary: parsed.verdictSummary,
      documents: docs,
      checks,
      manualReviewCount,
      redFlagCount,
      nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps : [],
    };

    res.json({
      report,
      meterEvent,
      stripeState,
    });
  } catch (err: unknown) {
    console.error('Verification error:', err);
    const busy = isGeminiBusyError(err);
    const message = busy
      ? 'Our document reader (Google Gemini) is very busy right now. No credits were used. Please try again in a minute.'
      : err instanceof Error
        ? err.message
        : 'Unable to analyze uploaded documents right now.';
    const status = busy || message.includes('GEMINI_API_KEY') ? 503 : 500;
    res.status(status).json({ error: message, retryable: busy });
  }
});

// Mount Vite dev middleware or production static assets
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Patta Padh server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
