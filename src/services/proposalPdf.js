import { readFile } from 'node:fs/promises';
import {
  PDFDocument,
  StandardFonts,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSqueeze,
} from 'pdf-lib';

const asset = (name) => readFile(new URL(`../assets/proposal/${name}`, import.meta.url));

// colours, sizes and positions are measured from the sample proposal
const NAVY = rgb(0.137, 0.2, 0.325);
const INK = rgb(0.122, 0.161, 0.216);
const RED = rgb(0.639, 0.196, 0.298);
const TEAL = rgb(0.29, 0.506, 0.565);
const SLATE = rgb(0.357, 0.459, 0.565);
const GREY = rgb(0.42, 0.447, 0.502);
const LINE = rgb(0.867, 0.894, 0.918);
const TINT = rgb(0.965, 0.976, 0.984);
const BLUE_TINT = rgb(0.933, 0.953, 0.969);
const PAGE_TINT = rgb(0.937, 0.957, 0.973);
const WHITE = rgb(1, 1, 1);
const BLACK = rgb(0.067, 0.067, 0.067);

const COMPANY = {
  name: 'SYNERGY GLOBAL PRIVATE LIMITED',
  tags: 'INTERACTIVE DISPLAY  |  EDUCATION TECHNOLOGY  |  AV SOLUTIONS',
  address: '12 Ring Road, Delhi, Delhi, 110001, India | GSTIN: 09AAACQ7899Q1Z6',
  contact: '9811000001  |  business@synergy-global.io  |  https://qonevo.in/',
};
const ABOUT = [
  'A Technology Hardware Solution & Business Consulting that delivers quality services directly and as partner for organizations to connect with their customers. With a range of holistic offerings along with specializations in Technology Solution, EdTech Solution, Training solutions, ERP & Automation, Service Centre and Helpdesk, Qonevo is adaptable to the everchanging needs of consumers in the digital landscape.',
  'With our deep industry knowledge, technology and services capability, we are a group of professionals and performers. We believe in our people and are working to build a company where everything and every day is worth celebrating.',
];
const ADVANCE = 0.81;
const VALID_DAYS = 30;

// The built-in PDF fonts only cover Latin characters; anything else would throw.
const clean = (s) =>
  String(s ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022]/g, '?')
    .trim();

const inr = (n) =>
  Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (d) =>
  d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, label] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) {
    if (n >= size) return `${words(Math.floor(n / size))} ${label} ${words(n % size)}`.trim();
  }
  return '';
}
function amountInWords(value) {
  const total = Math.round(value * 100);
  const paise = total % 100;
  const rupees = words(Math.floor(total / 100)) || 'Zero';
  return `Rupees ${rupees}${paise ? ` and ${words(paise)} Paise` : ''} Only`;
}

function quoteLines(quote) {
  const lines = [];
  for (const m of quote.modules) {
    for (const l of m.lines) lines.push([l.label, l.kits, m.kit_unit_price ?? 0, l.amount]);
    if (m.faculty_amount > 0)
      lines.push([`${m.name} - On-site faculty training`, 1, m.faculty_amount, m.faculty_amount]);
  }
  const off = quote.faculty_offsite;
  if (off?.amount > 0) lines.push(['Off-site faculty training', off.teachers, off.unit_price, off.amount]);
  for (const l of quote.infrastructure.lines)
    lines.push([`${l.label} (Room ${l.room})`, 1, l.amount, l.amount]);
  return lines;
}

export async function buildProposalPdf({ reference, issuedAt, config, preparedBy }) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const coverLogo = await doc.embedPng(await asset('logo-cover.png'));
  const headerLogo = await doc.embedPng(await asset('logo-header.png'));
  const cover = await doc.embedJpg(await asset('cover.jpg'));
  const issued = new Date(issuedAt);
  const validUntil = new Date(issued.getTime() + VALID_DAYS * 86400000);
  const { quote } = config;

  let page = doc.addPage([595, 842]);
  let y = 0; // distance from the top of the page

  const text = (value, x, top, { size = 9, f = font, color = INK, right = false, center = false } = {}) => {
    const s = clean(value);
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: right ? x - w : center ? x - w / 2 : x, y: 842 - top, size, font: f, color });
  };
  const rect = (x, top, width, height, color, borderColor) =>
    page.drawRectangle({ x, y: 842 - top - height, width, height, color, borderColor, borderWidth: borderColor ? 0.7 : 0 });
  const wrap = (value, width, size, f = font) => {
    const out = [''];
    for (const word of clean(value).split(/\s+/)) {
      let rest = word;
      const joined = out[out.length - 1] ? `${out[out.length - 1]} ${rest}` : rest;
      if (f.widthOfTextAtSize(joined, size) <= width) {
        out[out.length - 1] = joined;
        continue;
      }
      if (out[out.length - 1]) out.push('');
      // break a single word that is wider than the column
      while (f.widthOfTextAtSize(rest, size) > width) {
        let n = rest.length - 1;
        while (n > 1 && f.widthOfTextAtSize(rest.slice(0, n), size) > width) n -= 1;
        out[out.length - 1] = rest.slice(0, n);
        out.push('');
        rest = rest.slice(n);
      }
      out[out.length - 1] = rest;
    }
    return out;
  };
  const para = (value, x, top, width, { size = 9, leading = size * 1.5, ...rest } = {}) => {
    const rows = wrap(value, width, size, rest.f);
    rows.forEach((r, i) => text(r, x, top + i * leading, { size, ...rest }));
    return top + rows.length * leading;
  };

  // text whose lines are stretched to the full width, except the last one
  const justified = (value, x, top, width, size, leading) => {
    const rows = wrap(value, width, size);
    rows.forEach((row, i) => {
      const parts = row.split(' ');
      if (i === rows.length - 1 || parts.length < 2) return text(row, x, top + i * leading, { size });
      const used = parts.reduce((sum, w) => sum + font.widthOfTextAtSize(w, size), 0);
      const gap = (width - used) / (parts.length - 1);
      let at = x;
      for (const w of parts) {
        text(w, at, top + i * leading, { size });
        at += font.widthOfTextAtSize(w, size) + gap;
      }
    });
    return top + rows.length * leading;
  };
  const hline = (top, color = LINE, thickness = 0.5, x1 = 37, x2 = 559) =>
    page.drawLine({ start: { x: x1, y: 842 - top }, end: { x: x2, y: 842 - top }, color, thickness });
  const vline = (x, top, bottom) =>
    page.drawLine({ start: { x, y: 842 - top }, end: { x, y: 842 - bottom }, color: LINE, thickness: 0.5 });

  // ---- cover ----
  page.drawImage(cover, { x: 0, y: 842 - 476, width: 595, height: 476 });
  for (let i = 0; i < 40; i += 1) {
    page.drawRectangle({ x: 0, y: 842 - (409 + (i + 1) * 1.675), width: 595, height: 1.75, color: WHITE, opacity: (i + 1) / 40 });
  }
  page.drawImage(coverLogo, { x: 187.1, y: 842 - 77.3, width: 221.1, height: 31.9 });

  // the sample's title is horizontally condensed
  page.pushOperators(pushGraphicsState(), setCharacterSqueeze(85.4));
  text('PROPOSAL', 198, 456.5, { size: 41.5, f: bold, color: BLACK });
  page.pushOperators(popGraphicsState());

  text('About Synergy', 28, 497.5, { size: 15.5, f: bold });
  justified(ABOUT[0], 28, 518.8, 539, 9.8, 15.97);
  justified(ABOUT[1], 28, 588.7, 539, 9.8, 15.97);
  text('Smarter Displays. Better Decisions.', 28, 641.3, { size: 10.3, f: bold });

  rect(354, 658, 204, 78, BLUE_TINT, LINE);
  text('DOCUMENT DETAILS', 369, 684.2, { size: 7.4, f: bold, color: NAVY });
  [['Proposal No.', reference], ['Issue Date', date(issued)], ['Valid Until', date(validUntil)]].forEach(
    ([k, v], i) => {
      text(k, 369, 696 + i * 10.4, { size: 8.2, f: bold, color: SLATE });
      text(v, 431, 696 + i * 10.4, { size: 8.2 });
    },
  );
  text('For order confirmation and advance payment processing', 37, 733.4, { size: 9.4 });

  // rows are laid out first so the box can grow with a long address
  const column = (name, rows) => {
    const out = [];
    let top = 776;
    for (const r of wrap(name, 236, 11.2, bold)) {
      out.push([r, top, { size: 11.2, f: bold, color: NAVY }]);
      top += 11;
    }
    top -= 1;
    for (const [value, strong] of rows.filter(([value]) => value)) {
      for (const r of wrap(value, 236, 7.8, strong ? bold : font)) {
        out.push([r, top, { size: 7.8, f: strong ? bold : font, color: strong ? NAVY : INK }]);
        top += 9.6;
      }
    }
    return out;
  };
  const billTo = column(config.institution, [
    [`Attn: ${[config.first_name, config.last_name].filter(Boolean).join(' ')}`, true],
    [config.location],
    [[config.phone, config.email].filter(Boolean).join(' | ')],
  ]);
  const prepared = column(preparedBy.name || COMPANY.name, [
    [preparedBy.name && COMPANY.name, true],
    [preparedBy.email],
  ]);
  const boxBottom = Math.max(814, ...[...billTo, ...prepared].map((r) => r[1] + 9));
  rect(37, 749, 521, boxBottom - 749, TINT, LINE);
  vline(298, 749, boxBottom);
  text('BILL TO', 50, 762.8, { size: 7, f: bold, color: RED });
  text('PREPARED BY', 310, 762.8, { size: 7, f: bold, color: RED });
  billTo.forEach(([value, top, o]) => text(value, 50, top, o));
  prepared.forEach(([value, top, o]) => text(value, 310, top, o));

  // ---- supply summary ----
  const newPage = () => {
    page = doc.addPage([595, 842]);
    rect(0, 0, 595, 842, PAGE_TINT);
    page.drawImage(headerLogo, { x: 42.5, y: 842 - 62.2, width: 104.9, height: 32.4 });
    text(COMPANY.name, 558, 46.9, { size: 9.6, f: bold, color: NAVY, right: true });
    text(COMPANY.tags, 307, 58.2, { size: 7.3, color: GREY });
    hline(75, RED, 1.2);
    text(COMPANY.address.replace('|', ' | '), 297.5, 798.1, { size: 7.3, color: GREY, center: true });
    text(COMPANY.contact, 297.5, 815.1, { size: 10.5, f: bold, color: NAVY, center: true });
    y = 96.6;
  };

  // # | product | qty | unit price | GST | line amount
  const COLS = [37, 62, 309, 339, 407, 440, 558];
  const tableHead = () => {
    rect(37, y, 521, 27, NAVY);
    const o = { size: 7, f: bold, color: WHITE, center: true };
    text('#', 49.5, y + 16, o);
    text('PRODUCT / MODEL', 185.5, y + 16, o);
    text('QTY', 324, y + 16, o);
    text('UNIT PRICE', 373, y + 11.5, o);
    text('(INR)', 373, y + 20.5, o);
    text('GST', 423.5, y + 16, o);
    text('LINE AMOUNT', 499, y + 11.5, o);
    text('(INR)', 499, y + 20.5, o);
    COLS.forEach((x) => vline(x, y, y + 27));
    y += 27;
  };

  newPage();
  text('SUPPLY SUMMARY', 37, y, { size: 8.6, f: bold, color: NAVY });
  y = 104;
  tableHead();
  quoteLines(quote).forEach(([label, qty, unit, amount], i) => {
    const rows = wrap(label, 235, 7.8, bold);
    const h = Math.max(33, rows.length * 9.6 + 20);
    if (y + h > 775) {
      newPage();
      tableHead();
    }
    rect(37, y, 521, h, WHITE);
    COLS.forEach((x) => vline(x, y, y + h));
    hline(y + h);
    const mid = y + h / 2 + 2.9;
    text(i + 1, 49.5, mid, { size: 7.8, center: true });
    rows.forEach((r, n) => text(r, 68, mid - (rows.length - 1) * 4.8 + n * 9.6, { size: 7.8, f: bold }));
    text(qty, 324, mid, { size: 7.8, center: true });
    text(unit > 0 ? inr(unit) : 'On request', 401, mid, { size: 7.8, right: true });
    text(`${quote.gst_percent}%`, 423.5, mid, { size: 7.8, center: true });
    text(amount > 0 ? inr(amount) : 'On request', 552, mid, { size: 7.8, right: true });
    y += h;
  });

  const total = Number(quote.total);
  const advance = Math.round(total * ADVANCE * 100) / 100;

  if (y + 98 > 775) newPage();
  else y += 13;
  const sumTop = y;
  const sumRow = (label, value, height, baseline, { fill, color = INK, labelColor = color, size = 8.4, f = font }) => {
    rect(37, y, 521, height, fill);
    text(label, 47, y + baseline, { size, f, color: labelColor });
    text(`INR ${inr(value)}`, 550, y + baseline, { size, f, color, right: true });
    vline(397, y, y + height);
    y += height;
    hline(y);
  };
  sumRow('Taxable Subtotal', quote.subtotal, 16, 11.1, { fill: TINT, labelColor: GREY });
  sumRow(`GST @ ${quote.gst_percent}%`, quote.gst_amount, 15, 10.8, { fill: TINT, labelColor: GREY });
  sumRow('GRAND TOTAL', total, 17, 11.9, { fill: NAVY, color: WHITE, size: 8.8, f: bold });
  sumRow(`${ADVANCE * 100}% Advance Due with Purchase Order`, advance, 15, 10.7, { fill: BLUE_TINT, color: NAVY, f: bold });
  rect(37, y, 521, 22, WHITE);
  text('AMOUNT IN WORDS', 47, y + 14.5, { size: 7.4, f: bold, color: RED });
  wrap(amountInWords(total), 425, 8.8, bold).forEach((r, n) =>
    text(r, 124, y + 14.5 + n * 9, { size: 8.8, f: bold, color: NAVY }),
  );
  y += 22;
  hline(sumTop);
  hline(y);
  vline(37, sumTop, y);
  vline(558, sumTop, y);

  if (y + 200 > 775) newPage();
  else y += 19;
  text('PAYMENT & COMMERCIAL TERMS', 37, y, { size: 8.6, f: bold, color: NAVY });
  const top = y + 7;
  const terms = [
    `Offer valid through ${date(validUntil)}; reconfirm thereafter.`,
    'Taxes & Duties: Prices indicated are exclusive of GST. Prevailing GST (18% / 28%) will be charged at actual rate on date of invoice.',
    `Offer Validity: This Proposal remains firm for ${VALID_DAYS} calendar days from issue date. Subject to reconfirmation thereafter.`,
    'Inspection & FAT: Factory Acceptance Testing (FAT) to be conducted by client engineers at our works prior to dispatch.',
    'Liquidated Damages (LD): Penalty clause capped at 0.5% per week of delay, subject to an overall ceiling of 5% contract value.',
  ].map((term) => wrap(term, 238, 7.3));
  const bottom = top + Math.max(113, terms.flat().length * 9.4 + 37);
  rect(37, top, 521, bottom - top, TINT, LINE);
  vline(298, top, bottom);
  text('PAYMENT SCHEDULE', 47, top + 47.6, { size: 7.4, f: bold, color: TEAL });
  text(`81% with Purchase Order  -  INR ${inr(advance)}`, 47, top + 59.9, { size: 8.2, f: bold, color: NAVY });
  text(`19% against delivery  -  INR ${inr(total - advance)}`, 47, top + 70.9, { size: 8.2 });
  text('TERMS & CONDITIONS', 308, top + 16.3, { size: 7.4, f: bold, color: TEAL });
  let t = top + 27.7;
  for (const rows of terms) {
    text('\u2022', 308, t, { size: 7.3 });
    for (const r of rows) {
      text(r, 315, t, { size: 7.3 });
      t += 9.4;
    }
  }
  if (preparedBy.name) text(`Issued by: ${preparedBy.name}`, 37, bottom + 21.6, { size: 8.4, f: bold, color: NAVY });
  text('Authorised Signatory', 551, bottom + 48.2, { size: 8.4, f: bold, color: GREY, right: true });

  return Buffer.from(await doc.save());
}
