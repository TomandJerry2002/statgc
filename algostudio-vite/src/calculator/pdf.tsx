// The rate card as a real, selectable-text A4 PDF, laid out like the on-screen card (screens.tsx RateCard).
// Loaded only when someone opens the rate card, so react-pdf stays out of the calculator's first load.
// Sizes are the preview's CSS px × 0.75 (px → pt on the same A4 width). Fonts are the invoice PDF's.
import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { longDate, type rateCard } from './quote';

const at = (p: string) => new URL(p, location.origin).href;
Font.register({ family: 'Satoshi', fonts: [
  { src: at('/assets/pdf/Satoshi-Regular.ttf'), fontWeight: 400 },
  { src: at('/assets/pdf/Satoshi-Medium.ttf'), fontWeight: 500 },
  { src: at('/assets/pdf/Satoshi-Bold.ttf'), fontWeight: 700 },
] });
Font.register({ family: 'Jost', src: at('/assets/pdf/Jost-Medium.woff'), fontWeight: 500 });
// Satoshi and Jost have no ₹, so the sign alone comes from Noto Sans (subset to ₹).
Font.register({ family: 'Rupee', fonts: [
  { src: at('/assets/pdf/NotoSans-Rupee-Regular.ttf'), fontWeight: 400 },
  { src: at('/assets/pdf/NotoSans-Rupee-Bold.ttf'), fontWeight: 700 },
] });
Font.registerHyphenationCallback((w) => [w]);

type Card = ReturnType<typeof rateCard>;
const INK = '#15122B', MUTED = '#5E5B70', VIOLET = '#6D55C9', VIOLET_D = '#5A43B5', TINT = '#F4F1FF', RULE = '#E4DFF5';
const px = (n: number) => n * 0.75;

const s = StyleSheet.create({
  page: { fontFamily: 'Satoshi', color: INK, fontSize: px(19), lineHeight: 1.45, flexDirection: 'column' },
  head: { backgroundColor: TINT, borderTop: `${px(8)}pt solid ${VIOLET}`, padding: `${px(44)}pt ${px(64)}pt ${px(40)}pt` },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', fontSize: px(16), color: MUTED },
  brand: { flexDirection: 'row', alignItems: 'center', gap: px(8), color: INK, fontWeight: 700, fontSize: px(20) },
  name: { marginTop: px(52), fontFamily: 'Jost', fontWeight: 500, lineHeight: 1.05 },
  sub: { marginTop: px(16), color: VIOLET_D },
  body: { padding: `${px(12)}pt ${px(64)}pt 0` },
  row: { marginTop: px(24), paddingTop: px(20), borderTop: `1pt solid ${RULE}`, flexDirection: 'row', gap: px(24) },
  first: { borderTopWidth: 0, paddingTop: px(12) },
  h3: { width: px(190), fontSize: px(15), fontWeight: 700, letterSpacing: 0.3, color: VIOLET_D },
  col: { flex: 1, gap: px(8) },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: px(20) },
  dim: { color: MUTED },
  note: { color: MUTED, fontSize: px(16) },
  total: { marginTop: 'auto', marginHorizontal: px(64), padding: `${px(28)}pt ${px(36)}pt ${px(32)}pt`, borderRadius: px(20), backgroundColor: VIOLET, color: '#FFFFFF' },
  totalLabel: { fontSize: px(18), fontWeight: 500, color: '#E4DEFF' },
  amount: { marginTop: 0, fontSize: px(88), lineHeight: 1, flexDirection: 'row' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', gap: px(24), padding: `${px(20)}pt ${px(64)}pt ${px(44)}pt`, fontSize: px(15), color: MUTED },
});

const LATIN = /^[ -ɏ–-”·]*$/;

/** Names in Hindi, Tamil and so on, or with emoji: the PDF fonts can't draw them, so the browser draws a sharp image instead. */
function textImage(text: string, size: number) {
  const scale = 4, font = `500 ${size * scale}px Jost, system-ui, sans-serif`;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(text).width) + 8 * scale;
  Object.assign(ctx.canvas, { width, height: size * 1.5 * scale });
  ctx.font = font;
  ctx.fillStyle = INK;
  ctx.fillText(text, 0, size * 1.15 * scale);
  return { src: ctx.canvas.toDataURL('image/png'), w: width / scale, h: size * 1.5 };
}

const Rupees = ({ n }: { n: number }) => (
  <Text><Text style={{ fontFamily: 'Rupee', fontWeight: 400 }}>₹</Text><Text style={{ fontFamily: 'Jost' }}>{Math.round(n).toLocaleString('en-IN')}</Text></Text>
);

function CardDoc({ c }: { c: Card }) {
  const maxW = px(794 - 128);
  // Long names shrink to fit one line, like the preview. Jost averages about 0.55em per character.
  const size = Math.min(px(56), maxW / Math.max(1, c.heading.length * 0.55));
  const img = LATIN.test(c.heading) ? null : textImage(c.heading, px(56));
  const fit = img ? Math.min(1, maxW / img.w) : 1;
  const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  return (
    <Document title={`${c.heading}: UGC rate card`} creator="FlowGC UGC Rate Calculator" producer="FlowGC">
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <View style={s.top}>
            <View style={s.brand}><Image src={at('/assets/logo-as.png')} style={{ width: px(26), height: px(26) }} /><Text>FlowGC</Text></View>
            <Text>{longDate()}</Text>
          </View>
          {img
            ? <Image src={img.src} style={{ marginTop: px(46), width: img.w * fit, height: img.h * fit }} />
            : <Text style={[s.name, { fontSize: size }]}>{c.heading}</Text>}
          <Text style={s.sub}>{c.sub}</Text>
        </View>

        <View style={s.body}>
          <View style={[s.row, s.first]}>
            <Text style={s.h3}>Deliverables</Text>
            <View style={s.col}>
              {c.deliverables.map((d) => <View key={d.label} style={s.line}><Text>{cap(d.label)}</Text><Text style={s.dim}>{d.detail}</Text></View>)}
            </View>
          </View>
          <View style={s.row}>
            <Text style={s.h3}>Usage rights</Text>
            <View style={s.col}>
              <Text>{c.usage}</Text>
              {c.addOns.map((x) => <Text key={x} style={s.note}>{x}</Text>)}
            </View>
          </View>
          {c.services.length > 0 && (
            <View style={s.row}>
              <Text style={s.h3}>Also included</Text>
              <View style={s.col}>{c.services.map((x) => <Text key={x}>{x}</Text>)}</View>
            </View>
          )}
        </View>

        <View style={s.total}>
          <Text style={s.totalLabel}>Project quote</Text>
          <View style={s.amount}><Rupees n={c.total} /></View>
        </View>
        <View style={s.foot}>
          <Text style={{ maxWidth: px(420) }}>One round of revisions included. Usage beyond this period can be renewed for a fee.</Text>
          <Text>Made with FlowGC · flowgc.co</Text>
        </View>
      </Page>
    </Document>
  );
}


export async function downloadRateCard(c: Card) {
  const blob = await pdf(<CardDoc c={c} />).toBlob();
  const filename = 'flowgc-ugc-rate-card.pdf';
  const file = new File([blob], filename, { type: 'application/pdf' });
  // Phones: the share sheet can save the file or send it to WhatsApp, and in-app browsers often block plain downloads
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // they closed the share sheet
    }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
