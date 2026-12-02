/**
 * The email that goes with an invoice, shared by /invoice and the mobile invoice
 * (and the message block at the top of the PDF). FlowGC never sends it: it opens
 * a Gmail draft in the creator's own account, or their mail app.
 */
export type InvoiceMessage = {
  brand: string;
  num: string;
  /** The deal or main deliverable, e.g. "Diwali reel series". */
  project: string;
  /** A whole sentence, e.g. "Payment is due within 15 days (by 19 Nov 2026)." */
  dueLine: string;
  /** How the brand can pay, e.g. ["bank transfer", "UPI: riya@okhdfc"]. */
  methods: string[];
  name: string;
};

export function invoiceSubject(m: Pick<InvoiceMessage, 'num' | 'name'>) {
  return `Invoice ${m.num}${m.name ? ' from ' + m.name : ''}`;
}

export function invoiceBody(m: InvoiceMessage) {
  const brand = m.brand.trim(), project = m.project.trim();
  return [
    brand ? `Hi ${brand} team,` : 'Hi there,',
    '',
    `Please find attached the invoice (${m.num})${project ? ` for the ${project} collaboration` : ''}. ${m.dueLine}`,
    '',
    `Payment details are included in the invoice${m.methods.length ? ` (${m.methods.join(' / ')})` : ''}.`,
    '',
    'Thanks,',
    m.name
  ].join('\n').trim();
}

// fs=1 opens the full-window composer. Gmail picks the signed-in account.
export const gmailHref = (to: string, subject: string, body: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const mailtoHref = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Opens Gmail in a new tab. False when the browser blocked it. */
export function openGmail(href: string) {
  const w = window.open(href, '_blank');
  if (!w) return false;
  w.opener = null;
  return true;
}

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
