import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileSearch,
  MessageSquare,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BrokerPaymentLink,
  CurrencyCode,
  DocumentCategory,
  StripeAccountState,
  UploadedDocumentInput,
  VerificationReport,
} from '../types';
import {
  createCleanApprovedSpecimenPack,
  createDubaiMismatchSpecimenPack,
  formatCurrency,
} from '../utils/specimenGenerator';
import { guessBuyerCurrency } from '../pricing';
import { TrustReportView } from './TrustReportView';

export type DemoStage = 'idle' | 'whatsapp_link' | 'paid_ready_upload' | 'report_ready';

interface DocumentWorkbenchProps {
  demoStage: DemoStage;
  dubaiLink: BrokerPaymentLink | undefined;
  activePaymentIntentId?: string;
  creditBalance: number;
  reportsHistory: VerificationReport[];
  activeReport: VerificationReport | null;
  onSelectReport: (report: VerificationReport | null) => void;
  onReportGenerated: (report: VerificationReport, updatedStripe: StripeAccountState) => void;
  onOpenDubaiCheckout: () => void;
  onOpenStripeDashboard: () => void;
  onExitDemo: () => void;
}

const DOC_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  patta: 'Patta / Allotment Deed',
  seller_id: 'Seller ID (PAN / Aadhaar)',
  jamabandi: 'Jamabandi / Khatauni',
  conversion_order: '90A Conversion Order',
};

export const DocumentWorkbench: React.FC<DocumentWorkbenchProps> = ({
  demoStage,
  dubaiLink,
  activePaymentIntentId,
  creditBalance,
  reportsHistory,
  activeReport,
  onSelectReport,
  onReportGenerated,
  onOpenDubaiCheckout,
  onOpenStripeDashboard,
  onExitDemo,
}) => {
  const [plotTitle, setPlotTitle] = useState('Plot 42, Mauja Kala Kuan Extension, Alwar');
  const [city, setCity] = useState('Alwar, Rajasthan');
  const [buyerName, setBuyerName] = useState('Arjun Mehta');
  const [buyerLocation, setBuyerLocation] = useState('Dubai, UAE');
  const [currency, setCurrency] = useState<CurrencyCode>(guessBuyerCurrency);
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory>('patta');
  const [documents, setDocuments] = useState<UploadedDocumentInput[]>([]);
  const [sourceDocumentsMap, setSourceDocumentsMap] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<UploadedDocumentInput | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [auditStepIndex, setAuditStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const AUDIT_STAGES = [
    'Reading English & Hindi text with Gemini vision',
    'Cross-checking Patta allottee name against Seller PAN/Aadhaar',
    'Evaluating Rajasthan Section 90A conversion & Aravalli eco-zone risk',
    'Logging metered credit usage in Stripe Billing & compiling 1-page dossier',
  ];

  React.useEffect(() => {
    if (!analyzing) {
      setAuditStepIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setAuditStepIndex((prev) => (prev < AUDIT_STAGES.length - 1 ? prev + 1 : prev));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [analyzing]);

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);

    const remainingSlots = Math.max(0, 4 - documents.length);
    const slice = Array.from(files).slice(0, remainingSlots);

    slice.forEach((file, idx) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setError('Upload PNG, JPEG, or WebP photographs of your land documents.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const guessCategory: DocumentCategory =
          idx === 0 && documents.length === 0
            ? selectedCategory
            : file.name.toLowerCase().includes('pan') ||
                file.name.toLowerCase().includes('aadhaar') ||
                file.name.toLowerCase().includes('id')
              ? 'seller_id'
              : file.name.toLowerCase().includes('jama')
                ? 'jamabandi'
                : file.name.toLowerCase().includes('90') ||
                    file.name.toLowerCase().includes('conv')
                  ? 'conversion_order'
                  : selectedCategory;

        setDocuments((prev) => {
          if (prev.length >= 4) return prev;
          return [
            ...prev,
            {
              id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              category: guessCategory,
              fileName: file.name,
              mimeType: file.type,
              dataUrl: reader.result as string,
              pageCount: 1,
            },
          ];
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const loadDubaiMismatchPack = () => {
    setError(null);
    setPlotTitle('Plot 42, Mauja Kala Kuan Extension, Alwar');
    setCity('Alwar, Rajasthan');
    setBuyerName('Arjun Mehta');
    setBuyerLocation('Dubai, UAE');
    setCurrency('AED');
    setDocuments(createDubaiMismatchSpecimenPack());
  };

  const loadCleanUitPack = () => {
    setError(null);
    setPlotTitle('Plot 14, UIT Sector 4, Tijara Road, Alwar');
    setCity('Alwar, Rajasthan');
    setBuyerName('Priya Khandelwal');
    setBuyerLocation('London, UK');
    setCurrency('GBP');
    setDocuments(createCleanApprovedSpecimenPack());
  };

  const removeDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (previewDoc?.id === id) setPreviewDoc(null);
  };

  const updateDocCategory = (id: string, category: DocumentCategory) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, category } : d)));
  };

  const handleRunVerification = async () => {
    if (documents.length === 0) {
      setError('Upload at least one document photo or load an Alwar specimen case below.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/verify-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: documents.map((d) => ({
            category: d.category,
            fileName: d.fileName,
            dataUrl: d.dataUrl,
            pageCount: d.pageCount,
          })),
          plotTitle,
          city,
          buyerName,
          buyerLocation,
          currency,
          paymentIntentId: activePaymentIntentId,
          paymentLinkId: demoStage !== 'idle' ? dubaiLink?.id : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Document verification failed.');
      }
      const nextMap: Record<string, string> = {};
      documents.forEach((d) => {
        nextMap[d.fileName] = d.dataUrl;
      });
      setSourceDocumentsMap((prev) => ({ ...prev, ...nextMap }));
      onReportGenerated(data.report, data.stripeState);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze documents right now. Please try again.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div id="verify-workbench" className="space-y-10">
      {/* Sleek Integrated Dubai Buyer Case Replay Rail (when active) */}
      {demoStage !== 'idle' && (
        <section className="border border-neutral-300 bg-[#F8F8F6]">
          <div className="flex flex-col gap-3 border-b border-neutral-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#114232] uppercase tracking-wider">
                Dubai Case Replay
              </span>
              <span aria-hidden="true" className="text-neutral-500">·</span>
              <span className="font-medium text-[#0D1117]">
                Alwar Broker Link → AED 89 (≈ ₹1,999) Stripe Checkout → Patta vs Seller PAN Red Flag
              </span>
            </div>
            <button
              type="button"
              onClick={onExitDemo}
              className="text-xs font-medium text-neutral-500 hover:text-[#0D1117] self-start sm:self-auto whitespace-nowrap"
            >
              Exit replay
            </button>
          </div>

          {/* Horizontal Timeline Rail */}
          <div className="grid grid-cols-2 border-b border-neutral-200 bg-white sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200">
            {[
              {
                num: '01',
                title: 'Broker WhatsApp Link',
                active: demoStage === 'whatsapp_link',
                done: demoStage === 'paid_ready_upload' || demoStage === 'report_ready',
              },
              {
                num: '02',
                title: 'Stripe AED 89 Checkout',
                active: demoStage === 'whatsapp_link',
                done: demoStage === 'paid_ready_upload' || demoStage === 'report_ready',
              },
              {
                num: '03',
                title: 'Upload Patta & PAN',
                active: demoStage === 'paid_ready_upload',
                done: demoStage === 'report_ready',
              },
              {
                num: '04',
                title: '1-Page Dossier & Ledger',
                active: demoStage === 'report_ready',
                done: false,
              },
            ].map((step) => (
              <div
                key={step.num}
                className={`px-5 py-3.5 text-xs ${
                  step.active ? 'bg-[#F0F7F4]' : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px] text-neutral-500">
                  <span className={step.active ? 'font-bold text-[#114232]' : ''}>
                    {step.num}
                  </span>
                  {step.done && <CheckCircle2 className="h-3.5 w-3.5 text-[#114232]" />}
                </div>
                <div className="mt-1 font-medium text-[#0D1117]">{step.title}</div>
              </div>
            ))}
          </div>

          {demoStage === 'whatsapp_link' && (
            <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12 lg:items-center">
              <div className="border border-neutral-200 bg-white p-5 lg:col-span-8">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D1117]">
                    <MessageSquare className="h-3.5 w-3.5 text-[#114232]" />
                    Raghav Choudhary (Alwar Heritage Properties) → Arjun Mehta (Dubai Marina)
                  </span>
                  <span className="font-mono text-[11px]">WhatsApp</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-neutral-800">
                  &ldquo;Arjun ji, sharing the independent Patta Padh link for Plot 42, Mauja Kala Kuan Extension, Alwar (Khasra 412/2). You can pay{' '}
                  <strong className="font-mono">AED 89</strong> directly on Stripe Checkout and upload the patta &amp; seller PAN for your 1-page title audit.&rdquo;
                </p>
                <p className="mt-2.5 font-mono text-xs text-[#114232]">
                  {dubaiLink?.shortUrl || 'https://pay.pattapadh.in/alw-412-aed49'}
                </p>
              </div>
              <div className="flex flex-col gap-2 lg:col-span-4">
                <button
                  type="button"
                  onClick={onOpenDubaiCheckout}
                  className="inline-flex items-center justify-center gap-2 bg-[#114232] px-5 py-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap"
                >
                  Open Stripe Checkout ({formatCurrency(89, 'AED')})
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <p className="text-center text-[11px] text-neutral-500">
                  Grants 2 page credits · Recorded directly in Stripe
                </p>
              </div>
            </div>
          )}

          {demoStage === 'paid_ready_upload' && (
            <div className="flex flex-col gap-4 bg-[#F0F7F4] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#114232] shrink-0" />
                <div className="text-xs text-[#0D1117]">
                  <span className="font-semibold text-[#114232]">
                    AED 89.00 settled on Stripe
                  </span>
                  {activePaymentIntentId && (
                    <span className="ml-2 font-mono text-neutral-600">
                      ({activePaymentIntentId})
                    </span>
                  )}
                  <p className="mt-0.5 text-neutral-700">
                    Load the 2 Alwar buyer papers (Patta + Seller PAN) below and run the forensic audit to catch the owner mismatch.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadDubaiMismatchPack}
                className="bg-[#114232] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap shrink-0"
              >
                Load Patta + Seller PAN (2 Pages)
              </button>
            </div>
          )}
        </section>
      )}

      {/* Active 1-Page Trust Dossier OR Clean Two-Column Document Audit Workspace */}
      {activeReport ? (
        <TrustReportView
          report={activeReport}
          sourceDocuments={sourceDocumentsMap}
          onOpenStripeDashboard={onOpenStripeDashboard}
          onStartNewCheck={() => onSelectReport(null)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Primary Audit Intake Column */}
          <div className="lg:col-span-8">
            <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                  Document Verification Desk
                </p>
                <h2 className="mt-1.5 font-serif text-2xl font-semibold tracking-tight text-[#0D1117]">
                  Submit Indian Land Papers for Audit
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadDubaiMismatchPack}
                  className="border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap"
                >
                  Load Alwar Fraud Sample (2 Docs)
                </button>
                <button
                  type="button"
                  onClick={loadCleanUitPack}
                  className="border border-neutral-200 bg-[#F8F8F6] px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 whitespace-nowrap"
                >
                  Load Clean UIT Pack (4 Docs)
                </button>
              </div>
            </div>

            {/* Plot Context Inputs */}
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-neutral-700" htmlFor="wb-plot">
                  Plot / colony reference
                </label>
                <input
                  id="wb-plot"
                  type="text"
                  value={plotTitle}
                  onChange={(e) => setPlotTitle(e.target.value)}
                  className="mt-1.5 w-full border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700" htmlFor="wb-city">
                  District &amp; state
                </label>
                <input
                  id="wb-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-[#0D1117] focus:border-[#114232] focus:outline-none"
                />
              </div>
            </div>

            {/* Paper Category Selector + Upload Surface */}
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-neutral-700">
                  Document category for next upload
                </span>
                <span className="font-mono text-xs text-neutral-500 tabular-nums">
                  {documents.length} / 4 pages queued
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(Object.keys(DOC_CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'border-[#114232] bg-[#114232] text-white'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    {DOC_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className="mt-3 flex cursor-pointer flex-col items-center justify-center border border-dashed border-neutral-300 bg-[#F8F8F6] px-6 py-9 text-center transition-colors hover:border-[#114232] hover:bg-neutral-50"
              >
                <Upload className="h-5 w-5 text-neutral-500" />
                <p className="mt-2.5 text-sm font-medium text-[#0D1117]">
                  Drop WhatsApp photos or scans of Patta, Seller ID, Jamabandi, or 90A Order
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  PNG, JPEG, or WebP · English &amp; Hindi/Devanagari supported · 1 credit per page
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Uploaded Document Queue with Lightbox Inspect */}
            {documents.length > 0 && (
              <div className="mt-7">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Queued Evidence Pages
                </h3>
                <div className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="group relative h-20 w-16 shrink-0 overflow-hidden border border-neutral-300 bg-neutral-100"
                          title="Inspect full document"
                        >
                          <img
                            src={doc.dataUrl}
                            alt={doc.fileName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top"
                          />
                        </button>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0D1117]">
                            {doc.fileName}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3">
                            <select
                              aria-label={`Category for ${doc.fileName}`}
                              value={doc.category}
                              onChange={(e) =>
                                updateDocCategory(doc.id, e.target.value as DocumentCategory)
                              }
                              className="border border-neutral-200 bg-[#F8F8F6] px-2.5 py-1 text-xs text-[#0D1117] focus:border-[#114232] focus:outline-none"
                            >
                              {(Object.keys(DOC_CATEGORY_LABELS) as DocumentCategory[]).map(
                                (cat) => (
                                  <option key={cat} value={cat}>
                                    {DOC_CATEGORY_LABELS[cat]}
                                  </option>
                                ),
                              )}
                            </select>
                            <span className="font-mono text-xs text-neutral-500 tabular-nums">
                              1 page · 1 credit
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#114232] hover:underline whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDocument(doc.id)}
                          aria-label={`Remove ${doc.fileName}`}
                          className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-[#B91C1C] whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analyzing && (
              <div className="mt-6 border border-neutral-300 bg-[#F8F8F6] p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#114232]">
                  Forensic Audit In Progress
                </p>
                <div className="mt-3 space-y-2">
                  {AUDIT_STAGES.map((stage, idx) => (
                    <div
                      key={stage}
                      className={`flex items-center gap-2.5 text-xs ${
                        idx <= auditStepIndex ? 'font-medium text-[#0D1117]' : 'text-neutral-500'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums">0{idx + 1}.</span>
                      <span>{stage}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div
                className="mt-5 flex items-start gap-2.5 border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit Bar */}
            <div className="mt-7 flex flex-col gap-4 border-t border-neutral-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-neutral-600">
                Account credit balance:{' '}
                <span className="font-mono font-semibold text-[#0D1117] tabular-nums">
                  {creditBalance} credits
                </span>
                {documents.length > 0 && (
                  <span className="ml-2 font-mono text-neutral-500 tabular-nums">
                    · Metered charge: {documents.length} credit{documents.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={analyzing || documents.length === 0}
                onClick={handleRunVerification}
                className="inline-flex items-center justify-center gap-2 bg-[#114232] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2E23] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <FileSearch className="h-4 w-4" />
                {analyzing
                  ? 'Reading Papers & Cross-Checking...'
                  : `Run 5-Point Forensic Audit (${documents.length || 0} Cr)`}
              </button>
              {documents.length === 0 && !analyzing && (
                <p className="text-xs text-neutral-600 sm:max-w-[16rem]">
                  Add at least one document photo, or load a sample case above, to start the audit.
                </p>
              )}
            </div>
          </div>

          {/* Editorial Margin Sidebar (Harvey AI / Institutional Margin Notes) */}
          <aside className="space-y-8 border-t border-neutral-200 pt-8 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                Audit Scope
              </p>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#0D1117]">
                What every 1-page dossier verifies
              </h3>
              <ol className="mt-4 space-y-3.5 text-xs leading-relaxed text-neutral-600">
                <li className="border-b border-neutral-100 pb-3">
                  <span className="font-mono font-semibold text-[#0D1117]">01.</span>{' '}
                  <strong className="text-[#0D1117]">Owner Identity Match</strong> — Cross-checks Patta allottee against Seller PAN/Aadhaar to stop impersonation.
                </li>
                <li className="border-b border-neutral-100 pb-3">
                  <span className="font-mono font-semibold text-[#0D1117]">02.</span>{' '}
                  <strong className="text-[#0D1117]">Khasra &amp; Area Consistency</strong> — Reconciles Khasra number, Mauja, and plot area across submitted sheets.
                </li>
                <li className="border-b border-neutral-100 pb-3">
                  <span className="font-mono font-semibold text-[#0D1117]">03.</span>{' '}
                  <strong className="text-[#0D1117]">Section 90A &amp; UIT Approval</strong> — Flags unconverted agricultural layouts and unapproved Gram Panchayat plots.
                </li>
                <li className="border-b border-neutral-100 pb-3">
                  <span className="font-mono font-semibold text-[#0D1117]">04.</span>{' '}
                  <strong className="text-[#0D1117]">Aravalli &amp; Eco-Zone Risk</strong> — Checks Alwar foothills, Siliserh, and Sariska forest buffer indicators.
                </li>
                <li>
                  <span className="font-mono font-semibold text-[#0D1117]">05.</span>{' '}
                  <strong className="text-[#0D1117]">Zero-Guessing Certainty Gate</strong> — Smudged stamps or fields below 82% OCR route to manual review.
                </li>
              </ol>
            </div>

            {reportsHistory.length > 0 && (
              <div className="border-t border-neutral-200 pt-6">
                <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                  Recent Audits
                </p>
                <div className="mt-3 divide-y divide-neutral-200">
                  {reportsHistory.map((rep) => (
                    <button
                      key={rep.reportId}
                      type="button"
                      onClick={() => onSelectReport(rep)}
                      className="flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-neutral-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0D1117]">
                          {rep.plotTitle}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-neutral-500">
                          {rep.reportId} · {rep.creditsUsed} cr
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          rep.overallVerdict === 'HIGH_RISK'
                            ? 'text-[#B91C1C]'
                            : rep.overallVerdict === 'MANUAL_REVIEW'
                              ? 'text-[#B45309]'
                              : 'text-[#114232]'
                        }`}
                      >
                        {rep.overallVerdict === 'HIGH_RISK'
                          ? 'Red Flag'
                          : rep.overallVerdict === 'MANUAL_REVIEW'
                            ? 'Review'
                            : 'Clear'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Document Lightbox Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Document preview: ${previewDoc.fileName}`}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-auto border border-neutral-700 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0D1117]">{previewDoc.fileName}</p>
                <p className="text-xs text-neutral-500">
                  {DOC_CATEGORY_LABELS[previewDoc.category]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
                className="p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-neutral-100 p-6 flex justify-center">
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto border border-neutral-300 shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
