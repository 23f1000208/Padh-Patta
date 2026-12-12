import type { CurrencyCode, UploadedDocumentInput } from '../types';
import { CURRENCY_META } from '../pricing';

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const symbol = CURRENCY_META[currency]?.symbol ?? `${currency} `;
  return `${symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function drawNoise(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = 'rgba(110, 102, 84, 0.035)';
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % w;
    const y = (i * 137) % h;
    ctx.fillRect(x, y, 2, 2);
  }
}

function renderPattaCanvas(variant: 'mismatch_alwar' | 'clean_alwar'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = variant === 'mismatch_alwar' ? '#F6F1E4' : '#F8F7F2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawNoise(ctx, canvas.width, canvas.height);

  ctx.strokeStyle = '#3B4252';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 836, 1096);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, 816, 1076);

  ctx.fillStyle = variant === 'mismatch_alwar' ? '#234E52' : '#114232';
  ctx.fillRect(58, 58, 784, 118);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('INDIA NON JUDICIAL — RAJASTHAN STAMP PAPER', 450, 104);
  ctx.font = '600 18px sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('Rs. 500  |  GOVERNMENT OF RAJASTHAN  |  DISTRICT ALWAR', 450, 142);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(
    variant === 'mismatch_alwar'
      ? 'RESIDENTIAL PLOT PATTA / ALLOTMENT DEED'
      : 'UIT ALWAR APPROVED RESIDENTIAL PATTA',
    450,
    236,
  );

  ctx.font = '500 17px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText(
    variant === 'mismatch_alwar'
      ? 'PATTA REF NO: ALW/KK/2019/4821   |   STATE: RAJASTHAN'
      : 'PATTA REF NO: UIT/ALW/SEC4/2023/1194   |   STATE: RAJASTHAN',
    450,
    272,
  );

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(74, 298);
  ctx.lineTo(826, 298);
  ctx.stroke();

  const rows: Array<[string, string, boolean?]> =
    variant === 'mismatch_alwar'
      ? [
          ['Allottee / Owner Name', 'RAJESH KUMAR SHARMA'],
          ['Father / Husband Name', 'LATE MOHAN LAL SHARMA'],
          ['Khasra Number', 'KHASRA NO. 412/2'],
          ['Mauja / Colony Name', 'MAUJA KALA KUAN EXTENSION (SILISERH-ARAVALLI FOOTHILLS)'],
          ['Plot Number & Area', 'PLOT NO. 42  —  225 SQ. YARDS (188.12 SQ. MTR)'],
          ['Date of Issue', '14-08-2019'],
          ['Land Use / 90A Status', 'AGRICULTURAL LAYOUT (SECTION 90A CONVERSION PENDING)'],
          ['Issuing Authority', 'GRAM PANCHAYAT / LOCAL SOCIETY DESK, ALWAR', true],
        ]
      : [
          ['Allottee / Owner Name', 'SUNITA DEVI GUPTA'],
          ['Father / Husband Name', 'W/O MAHESH CHAND GUPTA'],
          ['Khasra Number', 'KHASRA NO. 88/1'],
          ['Mauja / Colony Name', 'UIT SECTOR 4, TIJARA ROAD URBAN SCHEME, ALWAR'],
          ['Plot Number & Area', 'PLOT NO. 14  —  200 SQ. YARDS (167.22 SQ. MTR)'],
          ['Date of Issue', '18-03-2023'],
          ['Land Use / 90A Status', 'RESIDENTIAL APPROVED — 90A ORDER REV/ALW/90A/2023/119'],
          ['Issuing Authority', 'URBAN IMPROVEMENT TRUST (UIT), ALWAR, RAJASTHAN'],
        ];

  ctx.textAlign = 'left';
  let y = 348;
  for (const [label, value, smudge] of rows) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 15px sans-serif';
    ctx.fillText(label.toUpperCase(), 78, y);

    ctx.fillStyle = smudge ? 'rgba(15, 23, 42, 0.40)' : '#0F172A';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(value, 78, y + 30);

    if (smudge) {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.fillRect(350, y + 10, 210, 26);
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(74, y + 48);
    ctx.lineTo(826, y + 48);
    ctx.stroke();

    y += 78;
  }

  ctx.fillStyle = '#334155';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(
    variant === 'mismatch_alwar'
      ? 'Boundary Note: West side adjoins Aravalli Foothills Green Belt / Sariska Buffer Zone.'
      : 'Boundary Note: Inside UIT Master Plan 2031 Urban Residential Zone. Non-Aravalli Urban Sector.',
    78,
    994,
  );

  ctx.save();
  ctx.translate(680, 1040);
  ctx.strokeStyle = variant === 'mismatch_alwar' ? 'rgba(153, 27, 27, 0.32)' : 'rgba(17, 66, 50, 0.70)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = variant === 'mismatch_alwar' ? 'rgba(153, 27, 27, 0.42)' : 'rgba(17, 66, 50, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(variant === 'mismatch_alwar' ? 'SEAL UNCLEAR' : 'UIT ALWAR', 0, -4);
  ctx.fillText(variant === 'mismatch_alwar' ? 'ALWAR 2019' : 'VERIFIED SEAL', 0, 14);
  ctx.restore();

  ctx.fillStyle = '#475569';
  ctx.font = 'italic 14px sans-serif';
  ctx.fillText('Specimen Document for Patta Padh Verification Demo', 78, 1086);

  return canvas.toDataURL('image/png');
}

function renderSellerIdCanvas(variant: 'mismatch_alwar' | 'clean_alwar'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 880;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#DCEAF7';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(50, 40, 780, 480, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E3A5F';
  ctx.beginPath();
  ctx.roundRect(50, 40, 780, 96, [18, 18, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('INCOME TAX DEPARTMENT', 86, 86);
  ctx.font = '500 15px sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('GOVT. OF INDIA  ·  SELLER IDENTITY SPECIMEN (PAN)', 86, 114);

  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('PERMANENT ACCOUNT NUMBER CARD', 86, 180);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(variant === 'mismatch_alwar' ? 'ACXPV4821K' : 'BPGPG7214M', 86, 224);

  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('NAME', 86, 280);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(
    variant === 'mismatch_alwar' ? 'RAMESH CHAND VERMA' : 'SUNITA DEVI GUPTA',
    86,
    316,
  );

  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText("FATHER'S / HUSBAND'S NAME", 86, 368);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    variant === 'mismatch_alwar' ? 'SURESH CHAND VERMA' : 'MAHESH CHAND GUPTA',
    86,
    400,
  );

  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('DATE OF BIRTH', 86, 452);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(variant === 'mismatch_alwar' ? '12/05/1978' : '04/11/1974', 86, 482);

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(626, 174, 158, 194);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(626, 174, 158, 194);

  ctx.fillStyle = '#64748B';
  ctx.beginPath();
  ctx.arc(705, 244, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(705, 348, 56, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#475569';
  ctx.font = '500 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SPECIMEN ID', 705, 396);
  ctx.fillText('ALWAR SELLER KYC', 705, 416);

  return canvas.toDataURL('image/png');
}

function renderJamabandiCanvas(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FAFBF9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#114232';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 36, 828, 968);

  ctx.fillStyle = '#114232';
  ctx.fillRect(54, 54, 792, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('APNA KHATA RAJASTHAN — JAMABANDI (KHATAUNI)', 450, 96);
  ctx.font = '500 15px monospace';
  ctx.fillStyle = '#D1FAE5';
  ctx.fillText('REVENUE DEPARTMENT, GOVT. OF RAJASTHAN  |  TEHSIL: ALWAR', 450, 126);

  const fields: Array<[string, string]> = [
    ['Khata Number (New / Old)', 'KHATA NO. 214 / 198'],
    ['Recorded Khatedar / Owner', 'SUNITA DEVI GUPTA W/O MAHESH CHAND GUPTA'],
    ['Khasra Number', 'KHASRA NO. 88/1'],
    ['Village / Mauja', 'TIJARA ROAD URBAN SECTOR 4, TEHSIL ALWAR'],
    ['Recorded Plot Area', '200 SQ. YARDS (167.22 SQ. MTR) — PLOT NO. 14'],
    ['Mutation Entry (Namantaran)', 'MUTATION NO. 842 DATED 22-03-2023 (VERIFIED)'],
    ['Encumbrance / Bank Lien', 'NIL — NO ACTIVE MORTGAGE OR STAY ORDER RECORDED'],
    ['Land Classification', 'ABADI / NON-AGRICULTURAL URBAN RESIDENTIAL (POST-90A)'],
    ['Certified Copy Date', '04-12-2026  |  DIGITALLY SIGNED E-DHARTI ALWAR'],
  ];

  ctx.textAlign = 'left';
  let y = 204;
  for (const [label, value] of fields) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(label.toUpperCase(), 74, y);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(value, 74, y + 28);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(74, y + 46);
    ctx.lineTo(826, y + 46);
    ctx.stroke();
    y += 82;
  }

  ctx.fillStyle = '#114232';
  ctx.font = '600 14px monospace';
  ctx.fillText('VERIFICATION HASH: RJ-ALW-AKH-2026-881-CLEAN', 74, 964);

  return canvas.toDataURL('image/png');
}

function renderSection90ACanvas(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 828, 968);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('URBAN IMPROVEMENT TRUST (UIT), ALWAR', 450, 102);
  ctx.font = '600 18px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('SECTION 90A LAND USE CONVERSION ORDER (RAJASTHAN LAND REVENUE ACT)', 450, 138);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(74, 166);
  ctx.lineTo(826, 166);
  ctx.stroke();

  const fields: Array<[string, string]> = [
    ['Order Reference Number', 'REV/ALW/90A/2023/119'],
    ['Date of Conversion Order', '12-03-2023'],
    ['Applicant / Recorded Owner', 'SUNITA DEVI GUPTA W/O MAHESH CHAND GUPTA'],
    ['Converted Khasra Number', 'KHASRA NO. 88/1  —  PLOT NO. 14'],
    ['Approved Area', '200 SQ. YARDS (167.22 SQ. MTR)'],
    ['Approved Land Use', 'RESIDENTIAL (UIT MASTER PLAN 2031 — URBAN SECTOR 4)'],
    ['Aravalli / Forest NOC', 'CLEAR — OUTSIDE ARAVALLI GREEN BELT & SARISKA BUFFER'],
    ['Approving Officer', 'AUTHORIZED OFFICER (90A), UIT ALWAR, RAJASTHAN'],
  ];

  ctx.textAlign = 'left';
  let y = 224;
  for (const [label, value] of fields) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(label.toUpperCase(), 74, y);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(value, 74, y + 28);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(74, y + 48);
    ctx.lineTo(826, y + 48);
    ctx.stroke();
    y += 88;
  }

  ctx.fillStyle = '#114232';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('SIGNED & SEALED — URBAN IMPROVEMENT TRUST, ALWAR', 74, 956);

  return canvas.toDataURL('image/png');
}

export function createDubaiMismatchSpecimenPack(): UploadedDocumentInput[] {
  return [
    {
      id: 'spec-patta-alwar-412',
      category: 'patta',
      fileName: 'Alwar_Patta_Plot42_KalaKuan.png',
      mimeType: 'image/png',
      dataUrl: renderPattaCanvas('mismatch_alwar'),
      pageCount: 1,
      isSpecimen: true,
    },
    {
      id: 'spec-id-verma',
      category: 'seller_id',
      fileName: 'Seller_PAN_Card_Alwar.png',
      mimeType: 'image/png',
      dataUrl: renderSellerIdCanvas('mismatch_alwar'),
      pageCount: 1,
      isSpecimen: true,
    },
  ];
}

export function createCleanApprovedSpecimenPack(): UploadedDocumentInput[] {
  return [
    {
      id: 'spec-patta-uit-14',
      category: 'patta',
      fileName: 'UIT_Approved_Patta_Plot14_Alwar.png',
      mimeType: 'image/png',
      dataUrl: renderPattaCanvas('clean_alwar'),
      pageCount: 1,
      isSpecimen: true,
    },
    {
      id: 'spec-id-sunita',
      category: 'seller_id',
      fileName: 'Seller_PAN_Sunita_Gupta.png',
      mimeType: 'image/png',
      dataUrl: renderSellerIdCanvas('clean_alwar'),
      pageCount: 1,
      isSpecimen: true,
    },
    {
      id: 'spec-jamabandi-88',
      category: 'jamabandi',
      fileName: 'ApnaKhata_Jamabandi_Khasra88_1.png',
      mimeType: 'image/png',
      dataUrl: renderJamabandiCanvas(),
      pageCount: 1,
      isSpecimen: true,
    },
    {
      id: 'spec-90a-119',
      category: 'conversion_order',
      fileName: 'UIT_Alwar_Section90A_Order_119.png',
      mimeType: 'image/png',
      dataUrl: renderSection90ACanvas(),
      pageCount: 1,
      isSpecimen: true,
    },
  ];
}
