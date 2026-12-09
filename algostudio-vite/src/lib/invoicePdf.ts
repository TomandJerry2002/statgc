/**
 * Makes the invoice as a .pdf file and downloads it, for /invoice and the mobile
 * invoice. react-pdf and the layout load on first use (they're large).
 * Amounts arrive already formatted, so the PDF shows exactly what the screen does.
 */
export type InvoicePdfData = {
  paper: 'A4' | 'Letter';
  num: string;
  /** The brand's purchase-order number, when there is one (Phase 3d). */
  po?: string;
  issue: string;
  due: string;
  dueSub?: string;
  /** The email message, shown in a block above the invoice. */
  message?: string;
  /** ids: "PAN …", "GSTIN …" or "Not registered under GST". */
  me: { name: string; email?: string; phone?: string; address?: string; ids?: string[] };
  /** legal replaces name when set. ids: "GSTIN …", "Place of supply: …". */
  to: { name: string; legal?: string; contact?: string; address?: string; ids?: string[] };
  sac?: string;
  items: { desc: string; qty: string | number; rate?: string; amount: string }[];
  subtotal?: string;
  discount?: { pct: number; amount: string };
  /** GST lines, e.g. CGST @ 9% and SGST @ 9%, or IGST @ 18%. */
  taxes?: { label: string; amount: string }[];
  /** Invoice value after tax, shown when it differs from the amount due or tax was added. */
  total?: string;
  deposit?: string;
  amountDue: string;
  words?: string;
  taxNote?: string;
  /** img is a PNG data URL. */
  signature?: { name: string; img: string };
  /** One group per payment method, e.g. { label: 'UPI', rows: [{ k: 'UPI ID', v: 'riya@okhdfc' }] }. */
  pay: { label: string; rows: { k: string; v: string }[]; link?: string }[];
  notes?: string;
};

// "INV/2026-27/001" → "INV-2026-27-001.pdf": / and other path characters can't be in a file name.
export const pdfName = (num: string) => (num.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'invoice') + '.pdf';

export async function downloadInvoicePdf(d: InvoicePdfData) {
  const [{ pdf }, { invoiceDocument }] = await Promise.all([import('@react-pdf/renderer'), import('./invoicePdfDoc')]);
  const blob = await pdf(invoiceDocument(d)).toBlob();
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = pdfName(d.num);
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Starts loading react-pdf in the background, so the first download isn't slow. */
export function preloadInvoicePdf() {
  const go = () => { import('./invoicePdfDoc').catch(() => {}); };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
}
