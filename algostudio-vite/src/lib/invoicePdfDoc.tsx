// The invoice as a real PDF, laid out like the /invoice preview. Loaded only when a PDF
// is made (see invoicePdf.ts), so react-pdf stays out of the main bundle.
// Sizes are the preview's CSS px × 0.75 (px → pt on the same A4 width).
import React from 'react';
import { Document, Page, View, Text, Image, Link, Font, StyleSheet } from '@react-pdf/renderer';
import type { InvoicePdfData } from './invoicePdf';

const at = (p: string) => new URL(p, location.origin).href;
// Static cuts: react-pdf can't use the variable .woff2 the site loads.
Font.register({ family: 'Satoshi', fonts: [
  { src: at('/assets/pdf/Satoshi-Regular.ttf'), fontWeight: 400 },
  { src: at('/assets/pdf/Satoshi-Medium.ttf'), fontWeight: 500 },
  { src: at('/assets/pdf/Satoshi-Bold.ttf'), fontWeight: 700 },
  { src: at('/assets/pdf/Satoshi-Black.ttf'), fontWeight: 900 }
] });
Font.register({ family: 'Jost', src: at('/assets/pdf/Jost-Medium.woff'), fontWeight: 500 });
// Satoshi and Jost have no ₹, so the sign alone comes from Noto Sans (subset to ₹).
Font.register({ family: 'Rupee', fonts: [
  { src: at('/assets/pdf/NotoSans-Rupee-Regular.ttf'), fontWeight: 400 },
  { src: at('/assets/pdf/NotoSans-Rupee-Bold.ttf'), fontWeight: 700 }
] });
// Keep words whole, like the preview.
Font.registerHyphenationCallback(w => [w]);

const INK = '#111111', MUTED = '#5E5E66', PURPLE = '#6D55C9', RULE = '#EEEDF3';
const s = StyleSheet.create({
  page: { fontFamily: 'Satoshi', fontSize: 9.75, color: INK, padding: '34pt 40pt 24pt', flexDirection: 'column' },
  k: { fontSize: 8.25, fontWeight: 700, letterSpacing: 1, color: PURPLE },
  m: { color: MUTED, fontWeight: 500 },
  msg: { marginBottom: 14, padding: '8pt 12pt', borderRadius: 9, backgroundColor: '#F6F4FF', borderLeft: `2.5pt solid ${PURPLE}`, gap: 3 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 15 },
  name: { fontFamily: 'Jost', fontWeight: 500, fontSize: 19.5, lineHeight: 1.1, marginBottom: 3 },
  band: { flexDirection: 'row', gap: 12, padding: '12pt 13.5pt', borderRadius: 9, backgroundColor: '#F7F5FF', marginTop: 16 },
  bandCol: { gap: 3 },
  big: { fontSize: 10.5, fontWeight: 700 },
  row: { flexDirection: 'row', gap: 9, paddingVertical: 7.5, borderBottom: `0.75pt solid ${RULE}`, fontWeight: 500 },
  th: { flexDirection: 'row', gap: 9, paddingBottom: 7.5, borderBottom: `1.1pt solid ${INK}`, fontSize: 8.25, fontWeight: 700, letterSpacing: 0.8, color: MUTED },
  cDesc: { flex: 1 }, cQty: { width: 36, textAlign: 'center' }, cRate: { width: 72, textAlign: 'right' }, cAmt: { width: 78, textAlign: 'right' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 9, color: MUTED, fontWeight: 500 },
  due: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 9, marginTop: 4.5, padding: '10.5pt 12pt', borderRadius: 9, backgroundColor: '#17132B', color: '#FFFFFF' },
  foot: { flexDirection: 'row', gap: 15, paddingTop: 10, borderTop: `0.75pt solid ${RULE}` },
  payRow: { flexDirection: 'row', gap: 7.5, fontWeight: 500 },
  made: { position: 'absolute', left: 0, right: 0, bottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4.5, fontSize: 7.5, fontWeight: 500, color: '#8B8B94' }
});

/** Text with any ₹ drawn from the Rupee font, at the surrounding size and weight. */
function T({ children, style }: { children?: React.ReactNode; style?: any }) {
  const parts = String(children ?? '').split('₹');
  return <Text style={style}>{parts.map((p, i) => i ? [<Text key={i} style={{ fontFamily: 'Rupee' }}>₹</Text>, p] : p)}</Text>;
}

/** One Text per line: react-pdf spaces "\n" breaks far too wide. A blank line is a short gap. */
function Lines({ text, style, gap = 2 }: { text?: string; style?: any; gap?: number }) {
  const ls = String(text ?? '').split('\n');
  return <View style={{ gap }}>{ls.map((l, i) => l.trim() ? <T key={i} style={style}>{l}</T> : <View key={i} style={{ height: 3 }} />)}</View>;
}

export function InvoiceDoc({ d }: { d: InvoicePdfData }) {
  const lines = (...xs: (string | undefined)[]) => xs.filter(x => x && x.trim()).join('\n');
  const hasRate = d.items.some(it => it.rate);
  return (
    <Document title={`Invoice ${d.num}`} author={d.me.name} creator="FlowGC" producer="FlowGC">
      <Page size={d.paper === 'Letter' ? 'LETTER' : 'A4'} style={s.page}>
        {d.message ? (
          <View style={s.msg} wrap={false}>
            <Text style={s.k}>MESSAGE</Text>
            <Lines text={d.message} style={{ fontWeight: 500, color: '#2E2E33', fontSize: 8.6 }} gap={1} />
          </View>
        ) : null}

        <View style={s.head}>
          <View style={{ flexShrink: 1 }}>
            <Text style={s.name}>{d.me.name}</Text>
            <Lines text={lines(d.me.email, d.me.phone, d.me.address)} style={s.m} gap={1.5} />
            {d.me.ids && d.me.ids.length ? <Lines text={d.me.ids.join('\n')} style={[s.m, { color: INK }]} gap={1.5} /> : null}
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4.5 }}>
            <Text style={[s.k, { fontSize: 9, letterSpacing: 2 }]}>INVOICE</Text>
            <Text style={{ fontSize: 11.25, fontWeight: 700 }}>{d.num}</Text>
            {d.po ? <Text style={[s.m, { color: INK }]}>PO {d.po}</Text> : null}
          </View>
        </View>

        <View style={s.band} wrap={false}>
          <View style={[s.bandCol, { flex: 1.4 }]}>
            <Text style={s.k}>BILLED TO</Text>
            <Text style={s.big}>{d.to.legal || d.to.name}</Text>
            <Lines text={lines(d.to.contact, d.to.address)} style={s.m} gap={1.5} />
            {d.to.ids && d.to.ids.length ? <Lines text={d.to.ids.join('\n')} style={[s.m, { color: INK }]} gap={1.5} /> : null}
          </View>
          <View style={[s.bandCol, { flex: 1 }]}><Text style={s.k}>ISSUED</Text><Text style={s.big}>{d.issue}</Text></View>
          <View style={[s.bandCol, { flex: 1 }]}>
            <Text style={s.k}>DUE</Text><Text style={s.big}>{d.due}</Text>
            {d.dueSub ? <Text style={s.m}>{d.dueSub}</Text> : null}
          </View>
        </View>

        <View style={{ marginTop: 16 }}>
          <View style={s.th}>
            <Text style={s.cDesc}>DELIVERABLE</Text><Text style={s.cQty}>QTY</Text>
            {hasRate ? <Text style={s.cRate}>RATE</Text> : null}<Text style={s.cAmt}>AMOUNT</Text>
          </View>
          {d.items.map((it, i) => (
            <View key={i} style={s.row} wrap={false}>
              <Text style={[s.cDesc, { fontWeight: 700 }]}>{it.desc}</Text>
              <Text style={s.cQty}>{String(it.qty)}</Text>
              {hasRate ? <T style={s.cRate}>{it.rate}</T> : null}
              <T style={[s.cAmt, { fontWeight: 700 }]}>{it.amount}</T>
            </View>
          ))}
          {d.sac ? <Text style={[s.m, { fontSize: 8.25, marginTop: 5 }]}>SAC {d.sac}</Text> : null}
        </View>

        {/* How to pay sits beside the totals (space that was empty), so most invoices fit on one page. */}
        <View style={{ flexDirection: 'row', gap: 24, marginTop: 14 }}>
          <View style={{ flex: 1, gap: 4.5 }}>
            <Text style={s.k}>HOW TO PAY</Text>
            {d.pay.map((g, i) => (
              <View key={i} style={{ gap: 2, paddingVertical: 5, borderBottom: '0.75pt solid #F1F0F5' }}>
                <Text style={{ fontWeight: 700 }}>{g.label}</Text>
                {g.rows.map((r, j) => (
                  <View key={j} style={s.payRow}>
                    {r.k ? <Text style={{ width: 63, color: MUTED }}>{r.k}</Text> : null}
                    <Text style={{ flex: 1, fontWeight: 700 }}>{r.v}</Text>
                  </View>
                ))}
                {g.link ? (
                  <Link src={g.link} style={{ alignSelf: 'flex-start', marginTop: 3, padding: '5pt 9pt', borderRadius: 6, backgroundColor: PURPLE, color: '#FFFFFF', fontSize: 9, fontWeight: 700, textDecoration: 'none' }}>
                    <T>{`Pay ${d.amountDue} online`}</T>
                  </Link>
                ) : null}
              </View>
            ))}
          </View>
          <View style={{ width: 225, gap: 6 }} wrap={false}>
            {d.subtotal ? <View style={s.sumRow}><Text>Subtotal</Text><T style={{ color: INK }}>{d.subtotal}</T></View> : null}
            {d.discount ? <View style={s.sumRow}><Text>Discount ({d.discount.pct}%)</Text><T style={{ color: INK }}>{'− ' + d.discount.amount}</T></View> : null}
            {(d.taxes || []).map((t, i) => <View key={i} style={s.sumRow}><Text>{t.label}</Text><T style={{ color: INK }}>{t.amount}</T></View>)}
            {d.total ? <View style={[s.sumRow, { color: INK, fontWeight: 700, paddingTop: 5, borderTop: `0.75pt solid ${RULE}` }]}><Text>Total</Text><T>{d.total}</T></View> : null}
            {d.deposit ? <View style={s.sumRow}><Text>Deposit received</Text><T style={{ color: INK }}>{'− ' + d.deposit}</T></View> : null}
            <View style={s.due}>
              <Text style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: '#C9BFF2' }}>AMOUNT DUE</Text>
              <T style={{ fontFamily: 'Jost', fontWeight: 500, fontSize: 18 }}>{d.amountDue}</T>
            </View>
            {d.words ? <Text style={[s.m, { fontSize: 8.25, textAlign: 'right' }]}>{d.words}</Text> : null}
            {d.taxNote ? <Text style={[s.m, { fontSize: 8.25, textAlign: 'right' }]}>{d.taxNote}</Text> : null}
          </View>
        </View>

        <View style={{ flexGrow: 1, minHeight: 14 }} />

        {d.notes || d.signature ? (
          <View style={s.foot} wrap={false}>
            <View style={{ flex: 1, gap: 4.5 }}>
              {d.notes ? (<>
                <Text style={s.k}>NOTE</Text>
                <Lines text={d.notes} style={{ fontWeight: 500, color: '#2E2E33' }} gap={3} />
              </>) : null}
            </View>
            {d.signature ? (
              <View style={{ alignSelf: 'flex-end', alignItems: 'center', gap: 3, width: 150 }}>
                <Text style={[s.m, { fontSize: 8.25 }]}>For {d.signature.name}</Text>
                <Image src={d.signature.img} style={{ height: 34, maxWidth: 150, objectFit: 'contain' }} />
                <View style={{ alignSelf: 'stretch', paddingTop: 3, borderTop: `0.75pt solid ${RULE}` }}>
                  <Text style={{ fontSize: 8.25, fontWeight: 700, textAlign: 'center' }}>Authorised signatory</Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Pinned to the bottom of the page: takes no room from the invoice. */}
        <View style={s.made} fixed>
          <Image src={at('/assets/logo-as.png')} style={{ width: 8.25 }} />
          <Text>Made with <Text style={{ fontWeight: 700, color: MUTED }}>FlowGC</Text></Text>
        </View>
      </Page>
    </Document>
  );
}

/** The <Document> element itself, which is what react-pdf's pdf() takes. */
export const invoiceDocument = (d: InvoicePdfData) => InvoiceDoc({ d });
