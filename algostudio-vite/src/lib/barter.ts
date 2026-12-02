// Barter / PR deals (migration 16): a product instead of money.
//   barter     = content owed for the product (content_required = true)
//   PR package = free product, no obligation   (content_required = false)
// Their stage comes from the dates here, not from compute_deal_status,
// whose blocker and next action are about payments.

/** The deal dates as the app edits them (UIDates plus the two barter dates). */
export type BarterDates = {
  offerSent?: string; reminded?: string; agreed?: string; delivered?: string;
  declined?: string; cancelled?: string; shipped?: string; received?: string;
};

/**
 * PR:     cancelled > declined > posted > received > sent > requested > draft_offer
 * Barter: cancelled > declined > delivered > received > agreed > offer_follow_up > offer_sent > draft_offer
 * Codes are labelled by statusLabel (src/data/deals.ts).
 */
export function barterStatus(t: BarterDates, contentRequired: boolean): string {
  if (t.cancelled) return 'cancelled';
  if (t.declined) return 'declined';
  if (!contentRequired) {
    if (t.delivered) return 'posted';
    if (t.received) return 'received';
    if (t.shipped) return 'sent';
    if (t.offerSent) return 'requested';
    return 'draft_offer';
  }
  if (t.delivered) return 'delivered';
  if (t.received) return 'received';
  if (t.agreed) return 'agreed';
  if (t.reminded) return 'offer_follow_up';
  if (t.offerSent) return 'offer_sent';
  return 'draft_offer';
}

/** Date fields shown on a barter / PR deal, in pipeline order. */
export const barterDateFields = (contentRequired: boolean): [keyof BarterDates, string][] => contentRequired
  ? [['offerSent', 'Offer sent'], ['reminded', 'Reminded'], ['agreed', 'Agreed'], ['received', 'Product received'], ['delivered', 'Content delivered'], ['declined', 'Declined'], ['cancelled', 'Cancelled']]
  : [['offerSent', 'Requested'], ['shipped', 'Sent by brand'], ['received', 'Received'], ['delivered', 'Posted (optional)'], ['declined', 'Declined'], ['cancelled', 'Cancelled']];

/** Declined only before the brand says yes or ships; Cancelled only after. A date already set always shows. */
export const barterDateShown = (k: keyof BarterDates, t: BarterDates) => {
  const started = !!(t.agreed || t.shipped || t.received);
  return k === 'declined' ? !!(t.declined || (t.offerSent && !started)) : k === 'cancelled' ? !!(t.cancelled || started) : true;
};

/** The product value tooltip (spec wording). */
export const VALUE_TIP = "Use the brand's purchase price, or its selling price if it makes the product — not MRP. GST is excluded.";

/** An evidence link must be a plain http(s) URL (matches the database check). */
export const okLink = (s: string) => !s.trim() || (/^https?:\/\/\S+$/i.test(s.trim()) && s.trim().length <= 2000);
