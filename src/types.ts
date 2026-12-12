export type CurrencyCode = 'AED' | 'USD' | 'GBP' | 'CAD' | 'AUD' | 'SGD' | 'EUR';

export type DocumentCategory =
  | 'patta'
  | 'seller_id'
  | 'jamabandi'
  | 'conversion_order';

export interface UploadedDocumentInput {
  id: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  dataUrl: string; // data:image/...;base64,...
  pageCount: number;
  isSpecimen?: boolean;
}

export interface ExtractedField {
  label: string;
  value: string;
  confidence: number; // 0 to 100
  needsManualReview: boolean;
  sourceDoc: string;
  note?: string;
}

export interface ExtractedDocumentSummary {
  documentName: string;
  documentCategory: DocumentCategory;
  detectedType: string;
  languageDetected: string;
  ownerName: string;
  ownerNameConfidence: number;
  khasraNumber: string;
  khasraConfidence: number;
  plotArea: string;
  areaConfidence: number;
  issueDate: string;
  dateConfidence: number;
  issuingAuthority: string;
  authorityConfidence: number;
  colonyOrMauja: string;
  idNumberMasked: string;
  rawObservations: string;
  manualReviewFields: string[];
}

export type CheckSeverity = 'pass' | 'warning' | 'red_flag' | 'manual_review';

export interface RiskCheckResult {
  id: string;
  title: string;
  category: 'Identity Match' | 'Land Records' | 'Approvals & 90A' | 'Aravalli & Eco-Zone' | 'Document Integrity';
  status: CheckSeverity;
  headline: string;
  explanation: string;
  evidence: string;
}

export type OverallVerdict = 'HIGH_RISK' | 'MANUAL_REVIEW' | 'VERIFIED_CLEAR';

export interface VerificationReport {
  reportId: string;
  createdAt: string;
  plotTitle: string;
  city: string;
  buyerName: string;
  buyerLocation: string;
  currency: CurrencyCode;
  creditsUsed: number;
  paymentIntentId?: string;
  paymentLinkId?: string;
  engineLabel: string;
  overallVerdict: OverallVerdict;
  verdictSummary: string;
  documents: ExtractedDocumentSummary[];
  checks: RiskCheckResult[];
  manualReviewCount: number;
  redFlagCount: number;
  nextSteps: string[];
}

export type PlanId = 'single_check' | 'family_pack_10' | 'broker_pack_50';

export interface StripePaymentRecord {
  id: string; // pi_3Q...
  checkoutSessionId: string; // cs_test_...
  createdAt: string;
  amount: number; // major currency units e.g. 49
  currency: CurrencyCode;
  status: 'succeeded' | 'pending' | 'refunded';
  customerName: string;
  customerEmail: string;
  customerLocation: string;
  description: string;
  planId: PlanId;
  creditsGranted: number;
  paymentLinkId?: string;
  paymentMethod: string;
  stripeMode: 'live_api' | 'test_sandbox';
  receiptUrl?: string;
  invoiceUrl?: string;
  refundId?: string;
  isSample?: boolean; // seeded demo data, never a real payment
}

export interface StripeMeterEvent {
  id: string; // mtr_evt_...
  eventName: 'patta_page_verified';
  createdAt: string;
  creditsConsumed: number;
  reportId: string;
  plotTitle: string;
  remainingBalance: number;
  triggeredAutoTopUp: boolean;
}

export interface BrokerPaymentLink {
  id: string; // plink_...
  shortUrl: string;
  createdAt: string;
  brokerName: string;
  brokerAgency: string;
  plotTitle: string;
  khasraHint: string;
  city: string;
  buyerName: string;
  buyerLocation: string;
  buyerWhatsapp: string;
  currency: CurrencyCode;
  amount: number;
  creditsIncluded: number;
  status: 'active' | 'paid';
  paidAt?: string;
  paymentIntentId?: string;
  isSample?: boolean; // seeded demo data
}

export interface StripeWebhookLog {
  id: string; // evt_...
  type:
    | 'checkout.session.completed'
    | 'payment_intent.succeeded'
    | 'payment_link.created'
    | 'billing.meter_event.created'
    | 'invoice.auto_topup.paid'
    | 'charge.refunded';
  createdAt: string;
  summary: string;
  relatedId: string;
}

export interface StripeAccountState {
  mode: 'live_api' | 'test_sandbox';
  creditBalance: number;
  autoTopUpEnabled: boolean;
  autoTopUpThreshold: number;
  autoTopUpPackCredits: number;
  autoTopUpCurrency: CurrencyCode;
  payments: StripePaymentRecord[];
  meterEvents: StripeMeterEvent[];
  paymentLinks: BrokerPaymentLink[];
  webhookLogs: StripeWebhookLog[];
  webhookVerified?: boolean; // true once a signed Stripe webhook has been received
}
