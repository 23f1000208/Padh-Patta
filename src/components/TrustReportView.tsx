import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Printer,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { CheckSeverity, VerificationReport } from '../types';
import { formatShortDate } from '../utils/specimenGenerator';

interface TrustReportViewProps {
  report: VerificationReport;
  sourceDocuments?: Record<string, string>;
  onOpenStripeDashboard: () => void;
  onStartNewCheck: () => void;
}

function getStatusDisplay(status: CheckSeverity): {
  label: string;
  textClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'red_flag':
      return {
        label: 'Red Flag',
        textClass: 'text-[#B91C1C]',
        icon: <ShieldAlert className="h-4 w-4 text-[#B91C1C] shrink-0" />,
      };
    case 'warning':
      return {
        label: 'Statutory Warning',
        textClass: 'text-[#B45309]',
        icon: <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0" />,
      };
    case 'manual_review':
      return {
        label: 'Manual Advocate Review',
        textClass: 'text-[#B45309]',
        icon: <Eye className="h-4 w-4 text-[#B45309] shrink-0" />,
      };
    default:
      return {
        label: 'Verified Pass',
        textClass: 'text-[#114232]',
        icon: <CheckCircle2 className="h-4 w-4 text-[#114232] shrink-0" />,
      };
  }
}

export const TrustReportView: React.FC<TrustReportViewProps> = ({
  report,
  sourceDocuments = {},
  onOpenStripeDashboard,
  onStartNewCheck,
}) => {
  const [acknowledgedHold, setAcknowledgedHold] = useState(false);
  const [inspectDoc, setInspectDoc] = useState<{ name: string; dataUrl: string } | null>(null);

  const verdictConfig =
    report.overallVerdict === 'HIGH_RISK'
      ? {
          surface: 'bg-[#FEF2F2] border-y border-[#FECACA]',
          headingClass: 'text-[#991B1B]',
          label: 'Hold Funds — Material Discrepancy Detected',
          sublabel: 'Do not transfer token money or execute an agreement to sell until resolved.',
          icon: <ShieldAlert className="h-5 w-5 text-[#B91C1C] shrink-0" />,
        }
      : report.overallVerdict === 'MANUAL_REVIEW'
        ? {
            surface: 'bg-[#FFFBEB] border-y border-[#FDE68A]',
            headingClass: 'text-[#92400E]',
            label: 'Manual Review Required Before Proceeding',
            sublabel: 'One or more fields fell below our 82% OCR certainty threshold or require approvals.',
            icon: <AlertTriangle className="h-5 w-5 text-[#B45309] shrink-0" />,
          }
        : {
            surface: 'bg-[#F0F7F4] border-y border-[#BFE0D2]',
            headingClass: 'text-[#114232]',
            label: 'Documents Aligned — Clear for Tehsil Verification',
            sublabel: 'All submitted identities, Khasra identifiers, and conversion records align cleanly.',
            icon: <CheckCircle2 className="h-5 w-5 text-[#114232] shrink-0" />,
          };

  return (
    <article className="print-report border border-neutral-300 bg-white">
      {/* Institutional Legal Masthead */}
      <div className="border-b-2 border-[#0D1117] px-6 py-6 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-wide text-neutral-500 uppercase">
              <span>Patta Padh Independent Title Audit</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#0D1117]">{report.reportId}</span>
              <span aria-hidden="true">/</span>
              <span>{formatShortDate(report.createdAt)}</span>
            </div>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#0D1117]">
              Property Document Trust Dossier
            </h2>
            <p className="mt-1.5 text-sm text-neutral-600">
              {report.plotTitle} · {report.city}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Print 1-Page Dossier
            </button>
            <button
              type="button"
              onClick={onOpenStripeDashboard}
              className="inline-flex items-center gap-2 bg-[#114232] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B2E23] whitespace-nowrap shrink-0"
            >
              Inspect in Stripe Ledger
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Accession Metadata Strip */}
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-neutral-200 pt-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-neutral-500">Prepared For</dt>
            <dd className="mt-0.5 font-medium text-[#0D1117]">
              {report.buyerName} ({report.buyerLocation})
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Extraction Engine</dt>
            <dd className="mt-0.5 font-medium text-[#0D1117]">Gemini Vision + Rajasthan rules</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Metered Usage</dt>
            <dd className="mt-0.5 font-mono font-medium text-[#0D1117] tabular-nums">
              {report.creditsUsed} page credit{report.creditsUsed === 1 ? '' : 's'}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Stripe Reference</dt>
            <dd className="mt-0.5 truncate font-mono text-[#0D1117]">
              {report.paymentIntentId || 'Credit Balance'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Executive Verdict Banner */}
      <div className={`px-6 py-6 sm:px-8 ${verdictConfig.surface}`}>
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5">{verdictConfig.icon}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h3 className={`text-base font-bold tracking-tight ${verdictConfig.headingClass}`}>
                {verdictConfig.label}
              </h3>
              <div className="flex items-center gap-3 font-mono text-xs text-neutral-700 tabular-nums">
                <span>
                  {report.redFlagCount} Red Flag{report.redFlagCount === 1 ? '' : 's'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{report.manualReviewCount} Manual Review</span>
              </div>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#0D1117]">
              {report.verdictSummary}
            </p>
            <p className="mt-1 text-xs text-neutral-600">{verdictConfig.sublabel}</p>
          </div>
        </div>
      </div>

      {/* Section 01: Extracted Source Citations Table */}
      <section className="border-b border-neutral-200 px-6 py-7 sm:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#0D1117]">
            01. Verbatim Extracted Fields &amp; Certainty
          </h3>
          <span className="text-xs text-neutral-500">
            Fields below 82% certainty route to manual review rather than guessing
          </span>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-neutral-200 bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                <th className="py-3 pr-4 pl-2">Source Paper</th>
                <th className="py-3 px-3">Recorded Name</th>
                <th className="py-3 px-3">Khasra &amp; Mauja</th>
                <th className="py-3 px-3">Area &amp; Date</th>
                <th className="py-3 px-3">Authority &amp; Seal</th>
                <th className="py-3 pl-3 pr-2 text-right">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {report.documents.map((doc, idx) => {
                const lowConfidence =
                  doc.ownerNameConfidence < 82 ||
                  doc.authorityConfidence < 82 ||
                  doc.manualReviewFields.length > 0;

                return (
                  <tr key={`${doc.documentName}-${idx}`} className="align-top">
                    <td className="py-4 pr-4 pl-2">
                      <div className="font-semibold text-[#0D1117]">{doc.detectedType}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-neutral-500">
                        {doc.documentName} · {doc.languageDetected}
                      </div>
                      {sourceDocuments[doc.documentName] && (
                        <button
                          type="button"
                          onClick={() =>
                            setInspectDoc({
                              name: doc.documentName,
                              dataUrl: sourceDocuments[doc.documentName],
                            })
                          }
                          className="no-print mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#114232] hover:underline"
                        >
                          <Eye className="h-3 w-3" />
                          Inspect Source Sheet
                        </button>
                      )}
                    </td>
                    <td className="py-4 px-3">
                      <div className="font-semibold text-[#0D1117]">
                        {doc.ownerName || 'Not printed'}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1 w-14 overflow-hidden bg-neutral-200">
                          <div
                            className={`h-full ${
                              doc.ownerNameConfidence < 82 ? 'bg-[#B45309]' : 'bg-[#114232]'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(8, doc.ownerNameConfidence))}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-neutral-600 tabular-nums">
                          {doc.ownerNameConfidence}%
                        </span>
                      </div>
                      {doc.idNumberMasked && doc.idNumberMasked !== 'N/A' && (
                        <div className="mt-1 font-mono text-xs text-neutral-600">
                          ID: {doc.idNumberMasked}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-3">
                      <div className="font-mono text-xs font-semibold text-[#0D1117]">
                        {doc.khasraNumber || 'N/A'}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-600">
                        {doc.colonyOrMauja || '—'}
                      </div>
                    </td>
                    <td className="py-4 px-3">
                      <div className="font-mono text-xs text-[#0D1117] tabular-nums">
                        {doc.plotArea || 'N/A'}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-neutral-500 tabular-nums">
                        {doc.issueDate || 'N/A'}
                      </div>
                    </td>
                    <td className="py-4 px-3">
                      <div className="text-xs text-[#0D1117]">
                        {doc.issuingAuthority || '—'}
                      </div>
                      <div className="mt-1 font-mono text-[11px] tabular-nums">
                        <span
                          className={
                            doc.authorityConfidence < 82
                              ? 'font-semibold text-[#B45309]'
                              : 'text-neutral-500'
                          }
                        >
                          Seal/Authority OCR: {doc.authorityConfidence}%
                        </span>
                      </div>
                    </td>
                    <td className="py-4 pl-3 pr-2 text-right">
                      {lowConfidence ? (
                        <div className="inline-flex items-center justify-end gap-1.5 text-xs font-semibold text-[#B45309]">
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          Manual Review
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5 text-xs font-semibold text-[#114232]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          High Certainty
                        </div>
                      )}
                      {doc.manualReviewFields.length > 0 && (
                        <div className="mt-1 text-[11px] text-neutral-500">
                          Flagged: {doc.manualReviewFields.join(', ')}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 02: Five-Point Forensic Findings */}
      <section className="border-b border-neutral-200 px-6 py-7 sm:px-8">
        <h3 className="font-serif text-xl font-semibold text-[#0D1117]">
          02. Five-Point Fraud, Conversion &amp; Eco-Zone Findings
        </h3>
        <div className="mt-4 divide-y divide-neutral-200">
          {report.checks.map((check, idx) => {
            const display = getStatusDisplay(check.status);
            return (
              <div
                key={check.id || idx}
                className="grid grid-cols-1 gap-4 py-5 md:grid-cols-12 md:items-start"
              >
                <div className="md:col-span-3">
                  <div className="flex items-center gap-2">
                    {display.icon}
                    <span className={`text-xs font-bold uppercase tracking-wide ${display.textClass}`}>
                      {display.label}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">{check.category}</div>
                </div>
                <div className="md:col-span-9">
                  <h4 className="text-sm font-semibold text-[#0D1117]">{check.headline}</h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
                    {check.explanation}
                  </p>
                  <p className="mt-2 font-mono text-xs text-neutral-500">
                    Cited Evidence: {check.evidence}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 03: Intentional Friction Advisory & Next Steps */}
      <section className="px-6 py-7 sm:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h3 className="font-serif text-xl font-semibold text-[#0D1117]">
              03. Recommended Buyer Action Plan
            </h3>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-neutral-800">
              {report.nextSteps.map((step, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#114232] tabular-nums pt-0.5">
                    0{index + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="no-print flex flex-col justify-between border-t border-neutral-200 pt-5 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <p className="text-xs font-semibold text-[#0D1117]">
                NRI Wire Protection Checkpoint
              </p>
              <label className="mt-2.5 flex items-start gap-2.5 text-xs leading-relaxed text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledgedHold}
                  onChange={(e) => setAcknowledgedHold(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#114232]"
                />
                <span>
                  I have reviewed all red flags and manual-review fields before sharing token money or executing a sale deed.
                </span>
              </label>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={onStartNewCheck}
                className="w-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0D1117] transition-colors hover:bg-neutral-50 whitespace-nowrap"
              >
                Start Another Property Audit
              </button>
              <p className="text-[11px] text-neutral-500">
                Need physical registry verification in Alwar? Share this dossier ID with your advocate.
              </p>
            </div>
          </div>
        </div>
      </section>

      {inspectDoc && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Source sheet: ${inspectDoc.name}`}
          onClick={() => setInspectDoc(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-auto border border-neutral-700 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0D1117]">{inspectDoc.name}</p>
                <p className="font-mono text-[11px] text-neutral-500">
                  Cited Source Evidence · {report.reportId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                aria-label="Close source sheet"
                className="p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-[#0D1117]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center bg-neutral-100 p-6">
              <img
                src={inspectDoc.dataUrl}
                alt={inspectDoc.name}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto border border-neutral-300 shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
