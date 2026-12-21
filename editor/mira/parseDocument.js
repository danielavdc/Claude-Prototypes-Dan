/*
 * Reads an uploaded Word (.docx) or PDF file in the browser and turns it into HTML the editor
 * imports faithfully: nothing is reworded, nothing is added.
 *
 * .docx — two readers working together:
 *   • mammoth gives the structure: headings, paragraphs, bold/italic/underline/strike, lists,
 *     links, tables and images (as data URIs). A document transform tags paragraphs and runs
 *     with the formatting mammoth knows but can't emit (alignment, indent, font size, font,
 *     highlight); those tags become inline CSS the editor's paste import already understands.
 *   • a tiny zip + XML scan of word/document.xml adds what mammoth doesn't model (text colours,
 *     run shading, cell backgrounds and vertical alignment, header rows, Word's bordered "quote"
 *     paragraphs → the Quote element, fonts) and detects what the email editor can't recreate
 *     (columns, text boxes, footnotes, headers/footers, charts, accent borders…) so Mira can say
 *     what was kept, what was adjusted and what was lost instead of silently dropping it.
 * PDF — pdf.js text with font sizes/weights: paragraphs, guessed headings, bold runs, bullets.
 *
 * Both libraries load on first use so they don't weigh on the main bundle.
 */

import { FONT_FAMILIES } from '../toolbar/TextToolbarPlugin';

export const ACCEPT = '.docx,.pdf';

export const fileKind = (file) => {
  const name = (file?.name || '').toLowerCase();
  if (name.endsWith('.docx')) return 'docx';
  if (name.endsWith('.pdf') || file?.type === 'application/pdf') return 'pdf';
  return null;
};

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/* ---------- minimal zip reader (docx = zip of XML parts) ---------- */

async function unzip(buf) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let i = buf.byteLength - 22;
  while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--; // end of central directory
  if (i < 0) return {};
  const count = dv.getUint16(i + 10, true);
  let off = dv.getUint32(i + 16, true);
  const td = new TextDecoder();
  const entries = {};
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const csize = dv.getUint32(off + 20, true);
    const nlen = dv.getUint16(off + 28, true);
    const elen = dv.getUint16(off + 30, true);
    const clen = dv.getUint16(off + 32, true);
    const lho = dv.getUint32(off + 42, true);
    const name = td.decode(u8.subarray(off + 46, off + 46 + nlen));
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    entries[name] = { method, data: u8.subarray(start, start + csize) };
    off += 46 + nlen + elen + clen;
  }
  return entries;
}

async function readEntry(entry) {
  if (!entry) return null;
  if (entry.method === 0) return new TextDecoder().decode(entry.data);
  const stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

/* ---------- what Word has that the email can't carry (document.xml scan) ---------- */

const HIGHLIGHTS = {
  yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', blue: '#0000ff', red: '#ff0000', darkBlue: '#000080', darkCyan: '#008080',
  darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0', black: '#000000',
};

function scanDocx(xml, entries) {
  // Same view of the document as mammoth: tracked deletions out, mc:Choice (modern drawing markup) out, mc:Fallback in
  const body = xml.replace(/<w:del\b[\s\S]*?<\/w:del>/g, '').replace(/<mc:Choice\b[\s\S]*?<\/mc:Choice>/g, '');
  const count = (re) => (body.match(re) || []).length;
  // Runs in document order, same as mammoth's model: a run wrapping a drawing counts as an empty run,
  // runs in tracked deletions and in mc:Choice (modern drawing markup) don't count.
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const xdoc = new DOMParser().parseFromString(xml, 'application/xml');
  const inside = (el, local, ns) => {
    for (let n = el.parentNode; n && n.nodeType === 1; n = n.parentNode) if (n.localName === local && (!ns || n.namespaceURI === ns)) return true;
    return false;
  };
  const runs = [];
  [...xdoc.getElementsByTagNameNS(W, 'r')].forEach((r) => {
    if (inside(r, 'del', W) || inside(r, 'Choice', null)) return;
    const kids = [...r.children];
    const text = kids.filter((k) => k.localName === 't' && k.namespaceURI === W).map((k) => k.textContent).join('');
    const pr = kids.find((k) => k.localName === 'rPr');
    const val = (local, attr) => pr && [...pr.children].find((k) => k.localName === local)?.getAttributeNS(W, attr);
    const color = val('color', 'val');
    const shade = val('shd', 'fill');
    runs.push({
      text,
      color: color && /^[0-9A-Fa-f]{6}$/.test(color) && !/^000000$/i.test(color) ? `#${color}` : null,
      shade: shade && /^[0-9A-Fa-f]{6}$/.test(shade) ? `#${shade}` : null,
    });
  });
  // Paragraphs in document order (inside tables too): borders, shading, alignment — the Word
  // "quote block" is a shaded paragraph with a left border, not a Quote style.
  const hex = (v) => (v && /^[0-9A-Fa-f]{6}$/.test(v) ? `#${v}` : null);
  const borderOf = (bdr, side) => {
    const b = bdr && [...bdr.children].find((k) => k.localName === side);
    if (!b) return null;
    const val = b.getAttributeNS(W, 'val');
    if (!val || val === 'none' || val === 'nil') return null;
    return { color: hex(b.getAttributeNS(W, 'color')), size: parseInt(b.getAttributeNS(W, 'sz') || '0', 10) };
  };
  const paras = [];
  [...xdoc.getElementsByTagNameNS(W, 'p')].forEach((pEl) => {
    if (inside(pEl, 'del', W) || inside(pEl, 'Choice', null)) return;
    const pr = [...pEl.children].find((k) => k.localName === 'pPr');
    const child = (local) => pr && [...pr.children].find((k) => k.localName === local);
    const bdr = child('pBdr');
    const text = [...pEl.getElementsByTagNameNS(W, 't')].filter((t) => !inside(t, 'del', W)).map((t) => t.textContent).join('');
    const sp = child('spacing');
    paras.push({
      text,
      left: borderOf(bdr, 'left'),
      bottom: borderOf(bdr, 'bottom'),
      top: borderOf(bdr, 'top'),
      shade: hex(child('shd')?.getAttributeNS(W, 'fill')),
      jc: child('jc')?.getAttributeNS(W, 'val') || null,
      spacing: !!(sp && (sp.getAttributeNS(W, 'before') || sp.getAttributeNS(W, 'after'))),
      inTable: inside(pEl, 'tc', W),
    });
  });
  // Table cells in document order: fill, accent borders, vertical alignment, width; and per table whether
  // Word draws grid lines at all.
  const cells = [];
  const tables = [];
  [...xdoc.getElementsByTagNameNS(W, 'tbl')].forEach((tbl) => {
    if (inside(tbl, 'del', W) || inside(tbl, 'Choice', null)) return;
    const tblPr = [...tbl.children].find((k) => k.localName === 'tblPr');
    const tb = tblPr && [...tblPr.children].find((k) => k.localName === 'tblBorders');
    const borderless = !!tb && ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].every((side) => !borderOf(tb, side));
    const t = { index: tables.length, borderless, accents: 0, padding: false, widths: false, nested: inside(tbl, 'tbl', W) };
    tables.push(t);
    [...tbl.children].filter((k) => k.localName === 'tr').forEach((tr, ri) => {
      [...tr.children].filter((k) => k.localName === 'tc').forEach((tc, ci) => {
        const tcPr = [...tc.children].find((k) => k.localName === 'tcPr');
        const child = (local) => tcPr && [...tcPr.children].find((k) => k.localName === local);
        const tcb = child('tcBorders');
        const accent = ['top', 'left', 'bottom', 'right'].map((side) => borderOf(tcb, side)).find((b) => b && b.size >= 12 && b.color && !/^#(000000|auto)$/i.test(b.color));
        if (accent) t.accents++;
        if (child('tcMar')) t.padding = true;
        if (child('tcW')) t.widths = true;
        const ps = [...tc.children].filter((k) => k.localName === 'p');
        const runs = ps.flatMap((pEl) => [...pEl.getElementsByTagNameNS(W, 'r')]);
        const bold = runs.length > 0 && runs.every((r) => {
          const rPr = [...r.children].find((k) => k.localName === 'rPr');
          const b = rPr && [...rPr.children].find((k) => k.localName === 'b');
          return !!b && b.getAttributeNS(W, 'val') !== 'false' && b.getAttributeNS(W, 'val') !== '0';
        });
        cells.push({
          table: t.index,
          row: ri,
          col: ci,
          text: [...tc.getElementsByTagNameNS(W, 't')].map((k) => k.textContent).join(''),
          fill: hex(child('shd')?.getAttributeNS(W, 'fill')),
          vAlign: child('vAlign')?.getAttributeNS(W, 'val') || null,
          width: parseInt(child('tcW')?.getAttributeNS(W, 'w') || '0', 10) || 0,
          bold,
          accent: accent || null,
        });
      });
    });
  });
  const fonts = new Set();
  [...xdoc.getElementsByTagNameNS(W, 'rFonts')].forEach((f) => {
    const r = f.parentNode?.parentNode;
    if (r && r.localName === 'r' && [...r.getElementsByTagNameNS(W, 't')].some((t) => t.textContent.trim())) {
      const name = f.getAttributeNS(W, 'ascii') || f.getAttributeNS(W, 'hAnsi');
      if (name) fonts.add(name);
    }
  });
  const colNum = [...body.matchAll(/<w:cols\b[^>]*w:num="(\d+)"/g)].map((x) => parseInt(x[1], 10)).filter((n) => n > 1);
  const names = Object.keys(entries);
  const has = (re) => names.some((n) => re.test(n));
  return {
    runs,
    paras,
    cells,
    tables,
    fonts: [...fonts],
    textBoxes: count(/<w:txbxContent\b/g),
    shapes: Math.max(0, count(/<wps:wsp\b/g) + count(/<v:(?:rect|oval|roundrect|line)\b/g) - count(/<w:txbxContent\b/g)),
    columns: colNum.length ? Math.max(...colNum) : 0,
    footnotes: count(/<w:footnoteReference\b/g),
    endnotes: count(/<w:endnoteReference\b/g),
    comments: count(/<w:commentReference\b/g),
    headersFooters: has(/^word\/(header|footer)\d*\.xml$/),
    charts: count(/<c:chart\b/g),
    smartArt: has(/^word\/diagrams\//),
    pageBreaks: count(/<w:br\b[^>]*w:type="page"/g),
    toc: /<w:instrText[^>]*>[^<]*TOC\b/.test(body) || /docPartGallery[^>]*w:val="Table of Contents"/.test(body),
    anchoredImages: count(/<wp:anchor\b/g),
    tabs: count(/<w:tab\/>/g),
    lineSpacing: [...body.matchAll(/<w:spacing\b[^>]*w:line="(\d+)"/g)].some((x) => ![0, 240].includes(parseInt(x[1], 10))),
    equations: count(/<m:oMath\b/g),
  };
}

/* ---------- .docx → HTML ---------- */

const PARA_TAG = (styleName) => {
  const s = (styleName || '').toLowerCase();
  if (s === 'title') return 'h1';
  if (s === 'subtitle') return 'h3';
  if (s === 'heading 1') return 'h2';
  if (s === 'heading 2') return 'h3';
  if (/^heading [3-9]$/.test(s)) return 'h4';
  if (/quote/.test(s)) return 'blockquote';
  return 'p';
};

const BASE_STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h3:fresh",
  "p[style-name='Heading 1'] => h2:fresh",
  "p[style-name='heading 1'] => h2:fresh",
  "p[style-name='Heading 2'] => h3:fresh",
  "p[style-name='heading 2'] => h3:fresh",
  "p[style-name='Heading 3'] => h4:fresh",
  "p[style-name='heading 3'] => h4:fresh",
  "p[style-name='Quote'] => blockquote:fresh",
  "p[style-name='Intense Quote'] => blockquote:fresh",
  'u => u',
  'strike => s',
];

const DEFAULT_FONTS = /^(calibri|calibri light|arial|cambria|times new roman|aptos|aptos display|helvetica)$/i;

async function readDocx(file) {
  const buf = await file.arrayBuffer();
  const mammoth = await import('mammoth/mammoth.browser');
  const entries = await unzip(buf.slice(0));
  const xml = (await readEntry(entries['word/document.xml'])) || '';
  const scan = scanDocx(xml, entries);

  // One pass over the document model to decide the tag names, a second to apply them.
  const paraNames = new Map(); // name → html path
  const runNames = new Map();
  const fonts = [];
  let runMismatch = false;
  let paraMismatch = false;
  let quotesMade = 0;
  const squash = (t) => t.replace(/\s+/g, '');
  const textOf = (el) => (el.type === 'text' ? el.value : (el.children || []).map(textOf).join(''));

  const makeTransform = (assign) => {
    let runIndex = 0;
    let paraIndex = 0;
    runMismatch = false;
    paraMismatch = false;
    quotesMade = 0;
    const onParagraph = (p) => {
      const xp = scan.paras[paraIndex++];
      if (xp && squash(xp.text) !== squash(textOf(p))) paraMismatch = true; // stop trusting paragraph borders from the XML scan
      if (p.numbering) return p; // list items keep mammoth's list handling
      // Word's "quote block": a paragraph with a left border (and usually shading) → the editor's Quote element
      const quote = !paraMismatch && !!xp?.left && !xp.inTable;
      if (quote) quotesMade++;
      const align = ['center', 'right', 'both'].includes(p.alignment) ? p.alignment : null;
      const start = parseInt(p.indent?.start || p.indent?.left || '0', 10) || 0;
      const level = quote ? 0 : Math.min(6, Math.round(start / 720));
      if (!align && !level && !quote) return p;
      const name = `MiraP|${p.styleName || ''}|${align || ''}|${level}|${quote ? 'q' : ''}`;
      const cls = [align ? `.ta-${align}` : '', level ? `.ind-${level}` : ''].join('');
      paraNames.set(name, `${quote ? 'blockquote' : PARA_TAG(p.styleName)}${cls}:fresh`);
      return assign ? { ...p, styleId: name, styleName: name } : p;
    };
    const onRun = (r) => {
      const text = (r.children || []).filter((c) => c.type === 'text').map((c) => c.value).join('');
      const x = scan.runs[runIndex++];
      if (x && x.text !== text) runMismatch = true; // stop trusting colours from the XML scan
      const cls = [];
      if (r.fontSize && r.fontSize !== 11 && r.fontSize !== 12) cls.push(`sz-${Math.round(r.fontSize)}`);
      if (r.highlight && HIGHLIGHTS[r.highlight]) cls.push(`hl-${r.highlight}`);
      if (r.font && !DEFAULT_FONTS.test(r.font)) {
        let fi = fonts.indexOf(r.font);
        if (fi < 0) fi = fonts.push(r.font) - 1;
        cls.push(`ff-${fi}`);
      }
      if (!runMismatch && x) {
        if (x.color) cls.push(`c-${x.color.slice(1)}`);
        if (x.shade) cls.push(`bg-${x.shade.slice(1)}`);
      }
      if (!cls.length) return r;
      const name = `MiraR|${cls.join('|')}`;
      runNames.set(name, `span.${cls.join('.')}`);
      return assign ? { ...r, styleId: name, styleName: name } : r;
    };
    return mammoth.transforms._elements((el) => (el.type === 'paragraph' ? onParagraph(el) : el.type === 'run' ? onRun(el) : el));
  };

  await mammoth.convertToHtml({ arrayBuffer: buf.slice(0) }, { styleMap: BASE_STYLE_MAP, transformDocument: makeTransform(false) });
  const colorsLost = runMismatch && scan.runs.some((r) => r.color || r.shade);
  const styleMap = [
    ...BASE_STYLE_MAP,
    ...[...paraNames].map(([n, path]) => `p[style-name='${n}'] => ${path}`),
    ...[...runNames].map(([n, path]) => `r[style-name='${n}'] => ${path}`),
  ];
  const { value } = await mammoth.convertToHtml({ arrayBuffer: buf.slice(0) }, { styleMap, transformDocument: makeTransform(true) });

  // Classes → inline CSS the editor's import understands
  const dom = new DOMParser().parseFromString(value, 'text/html');
  dom.querySelectorAll('[class]').forEach((el) => {
    const style = [];
    el.className.split(/\s+/).forEach((c) => {
      let m;
      if ((m = /^ta-(center|right|both)$/.exec(c))) style.push(`text-align: ${m[1] === 'both' ? 'justify' : m[1]}`);
      else if ((m = /^ind-(\d)$/.exec(c))) style.push(`margin-left: ${parseInt(m[1], 10) * 48}px`);
      else if ((m = /^sz-(\d+)$/.exec(c))) style.push(`font-size: ${Math.round((parseInt(m[1], 10) * 4) / 3)}px`);
      else if ((m = /^hl-(\w+)$/.exec(c))) style.push(`background-color: ${HIGHLIGHTS[m[1]]}`);
      else if ((m = /^c-([0-9A-Fa-f]{6})$/.exec(c))) style.push(`color: #${m[1]}`);
      else if ((m = /^bg-([0-9A-Fa-f]{6})$/.exec(c))) style.push(`background-color: #${m[1]}`);
      else if ((m = /^ff-(\d+)$/.exec(c))) style.push(`font-family: ${fonts[parseInt(m[1], 10)]}`);
    });
    el.removeAttribute('class');
    if (style.length) el.setAttribute('style', style.join('; '));
  });
  // Consecutive quote paragraphs (the quotation, the name, the role) → one Quote element with line breaks
  dom.querySelectorAll('blockquote').forEach((bq) => {
    if (!bq.isConnected) return;
    let next = bq.nextSibling;
    while (next && ((next.nodeType === 3 && !next.textContent.trim()) || next.nodeName === 'BLOCKQUOTE')) {
      const after = next.nextSibling;
      if (next.nodeName === 'BLOCKQUOTE') {
        bq.append(dom.createElement('br'), ...next.childNodes);
        next.remove();
      }
      next = after;
    }
  });

  // Table cells: backgrounds, vertical alignment, header rows and spacer columns from the XML scan,
  // matched to mammoth's cells by position and text.
  const tds = [...dom.querySelectorAll('td, th')];
  const cellsMatch = tds.length === scan.cells.length && tds.every((td, i) => squash(td.textContent) === squash(scan.cells[i].text));
  let spacersRemoved = 0;
  let cellBackgrounds = false;
  if (cellsMatch) {
    const byTable = new Map(); // scan table index → { el, cells: [{ td, x }] }
    tds.forEach((td, i) => {
      const x = scan.cells[i];
      const entry = byTable.get(x.table) || { el: td.closest('table'), cells: [] };
      entry.cells.push({ td, x });
      byTable.set(x.table, entry);
      if (x.fill && !/^#ffffff$/i.test(x.fill)) {
        td.style.backgroundColor = x.fill;
        cellBackgrounds = true;
      }
      if (x.vAlign === 'center') td.style.verticalAlign = 'middle';
      else if (x.vAlign === 'bottom') td.style.verticalAlign = 'bottom';
    });
    byTable.forEach(({ el, cells }) => {
      if (!el || cells.some(({ td }) => td.hasAttribute('colspan') || td.hasAttribute('rowspan'))) return;
      // Header row: every cell bold and shaded differently from the row below
      const row0 = cells.filter((c) => c.x.row === 0);
      const row1 = cells.filter((c) => c.x.row === 1);
      if (row0.length > 1 && row1.length && row0.every((c) => c.x.bold && c.x.fill) && row0[0].x.fill !== row1[0].x.fill) {
        row0.forEach(({ td }) => {
          if (td.nodeName === 'TH') return;
          const th = dom.createElement('th');
          [...td.attributes].forEach((a) => th.setAttribute(a.name, a.value));
          th.append(...td.childNodes);
          td.replaceWith(th);
        });
      }
      // Narrow empty columns only there to space cards apart: drop them (cells sit side by side)
      const cols = Math.max(...cells.map((c) => c.x.col)) + 1;
      for (let c = 0; c < cols; c++) {
        const col = cells.filter((k) => k.x.col === c);
        if (col.length && col.every((k) => !k.x.text.trim() && !k.x.fill && k.x.width > 0 && k.x.width < 500)) {
          col.forEach(({ td }) => td.remove());
          spacersRemoved++;
        }
      }
    });
  }

  // mammoth puts table cell text in <p>; the editor's cells hold inline content (an aligned paragraph keeps its tag)
  dom.querySelectorAll('td > p:only-child, th > p:only-child').forEach((p) => {
    if (!p.getAttribute('style')) p.replaceWith(...p.childNodes);
  });

  const html = dom.body.innerHTML;
  // Fonts: the editor offers a fixed list; Word's defaults map to the editor's default font
  const fontNames = scan.fonts.filter((f) => !DEFAULT_FONTS.test(f));
  const fontsKept = fontNames.filter((f) => FONT_FAMILIES.some((k) => k.value && k.label.toLowerCase() === f.toLowerCase()));
  const fontsMissing = fontNames.filter((f) => !fontsKept.includes(f));
  const used = {
    cellBackgrounds,
    quotes: quotesMade > 0 && !!dom.querySelector('blockquote'),
    fontsKept,
    bold: !!dom.querySelector('strong, b'),
    italic: !!dom.querySelector('em, i'),
    underline: !!dom.querySelector('u'),
    strikethrough: !!dom.querySelector('s, del'),
    highlight: /background-color/.test(html),
    colours: !colorsLost && /color: #/.test(html),
    sizes: /font-size/.test(html),
    fonts: /font-family/.test(html),
    alignment: /text-align/.test(html),
    indentation: /margin-left/.test(html),
    links: !!dom.querySelector('a[href]'),
  };
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const lost = [];
  if (scan.columns) lost.push({ what: `${scan.columns}-column layout`, how: 'flowed into a single column (email clients can’t do columns)' });
  if (scan.textBoxes) lost.push({ what: plural(scan.textBoxes, 'text box').replace('boxs', 'boxes'), how: 'text placed in the reading flow as regular paragraphs' });
  if (scan.shapes) lost.push({ what: 'drawn shapes', how: 'not included; paste them as an image if you need them' });
  if (scan.charts || scan.smartArt) lost.push({ what: scan.smartArt ? 'SmartArt / charts' : 'charts', how: 'not included; export them as an image and add it' });
  if (scan.footnotes || scan.endnotes) lost.push({ what: plural(scan.footnotes + scan.endnotes, 'footnote'), how: 'listed at the end of the email' });
  if (scan.headersFooters) lost.push({ what: 'page header / footer', how: 'not included (an email has no pages)' });
  if (scan.comments) lost.push({ what: plural(scan.comments, 'comment'), how: 'not included' });
  if (scan.toc) lost.push({ what: 'table of contents', how: 'removed; links to sections don’t work in email' });
  if (scan.pageBreaks) lost.push({ what: 'page breaks', how: 'removed' });
  if (scan.anchoredImages) lost.push({ what: 'images wrapped by text', how: 'each image sits on its own line' });
  if (scan.equations) lost.push({ what: 'equations', how: 'not included' });
  if (scan.lineSpacing) lost.push({ what: 'custom line spacing', how: 'editor spacing applies', kind: 'approx' });
  if (scan.tabs) lost.push({ what: 'tab stops', how: 'spacing may differ', kind: 'approx' });
  if (colorsLost) lost.push({ what: 'text colours', how: 'couldn’t be matched reliably; add them with the Text color tool' });
  // Adjusted rather than lost: recreated with the editor's own elements, so they look a little different
  const approx = (what, how) => lost.push({ what, how, kind: 'approx' });
  const quoteParas = scan.paras.filter((x) => x.left && !x.inTable);
  if (quotesMade) approx('quote block', 'placed in the editor’s Quote element: its grey bar, italics and spacing replace Word’s coloured bar and tinted background');
  else if (quoteParas.length) lost.push({ what: 'quote block styling', how: 'came through as regular paragraphs; turn them into a Quote element from Add Element' });
  const tablesSeen = scan.tables.filter((t) => !t.nested);
  if (tablesSeen.some((t) => t.borderless)) approx('tables without grid lines', `cell backgrounds and row shading are kept, but the editor draws its standard cell borders`);
  if (tablesSeen.some((t) => t.widths || t.padding)) approx('column widths and cell padding', 'editor defaults apply; columns share the width evenly');
  if (spacersRemoved) approx('empty spacer columns between cards', 'removed, so the cards sit side by side');
  if (!cellsMatch && scan.cells.some((c) => c.fill)) lost.push({ what: 'cell backgrounds', how: 'couldn’t be matched reliably; add them with the cell colour tool' });
  if (scan.tables.some((t) => t.accents)) lost.push({ what: 'coloured accent lines on cells', how: 'not recreated (the editor has one border style for all cells)' });
  if (scan.paras.some((x) => !x.inTable && !x.left && (x.bottom || x.top))) lost.push({ what: 'rule lines above/below paragraphs', how: 'not recreated; a Divider from Add Element is the closest match' });
  if (scan.paras.some((x) => !x.inTable && x.shade && !x.left)) lost.push({ what: 'shaded paragraphs', how: 'background not recreated outside tables' });
  if (!scan.lineSpacing && scan.paras.some((x) => x.spacing)) approx('custom paragraph spacing', 'editor spacing applies');
  fontsMissing.forEach((f) => lost.push({ what: `the ${f} font`, how: 'not in the editor’s font list; shown in the default font' }));
  return { html, used, lost, fonts: { kept: fontsKept, missing: fontsMissing, defaulted: scan.fonts.filter((f) => DEFAULT_FONTS.test(f)) } };
}

/* ---------- PDF → HTML ---------- */

async function readPdf(file) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const paragraphs = []; // { segs: [{text,bold,italic}], size }
  const heights = [];
  let images = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    try {
      const ops = await page.getOperatorList();
      images += ops.fnArray.filter((f) => f === pdfjs.OPS.paintImageXObject || f === pdfjs.OPS.paintJpegXObject).length;
    } catch {
      /* image count is informative only */
    }
    const items = content.items.filter((it) => 'str' in it);
    let current = null;
    let lastY = null;
    let lastH = 0;
    const flush = () => {
      if (current && current.segs.some((s) => s.text.trim())) paragraphs.push(current);
      current = null;
    };
    items.forEach((it) => {
      const y = it.transform[5];
      const h = it.height || lastH || 12;
      const fam = (content.styles[it.fontName]?.fontFamily || it.fontName || '').toLowerCase();
      const bold = /bold|black|heavy|semibold/.test(fam) || /[-,]b(old)?\b/.test(it.fontName.toLowerCase());
      const italic = /italic|oblique/.test(fam);
      if (lastY !== null && Math.abs(lastY - y) > h * 1.6) flush();
      if (!current) current = { segs: [], size: h };
      else if (lastY !== null && Math.abs(lastY - y) > h * 0.4) current.segs.push({ text: ' ', bold, italic });
      current.segs.push({ text: it.str + (it.hasEOL ? ' ' : ''), bold, italic });
      current.size = Math.max(current.size, h);
      if (h && it.str.trim()) heights.push(h);
      lastY = y;
      lastH = h;
    });
    flush();
  }
  const sorted = [...heights].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 12;
  const render = (segs) => {
    const out = [];
    segs.forEach((s) => {
      const last = out[out.length - 1];
      if (last && last.bold === s.bold && last.italic === s.italic) last.text += s.text;
      else out.push({ ...s });
    });
    return out
      .map((s) => {
        let t = esc(s.text.replace(/\s+/g, ' '));
        if (s.bold) t = `<strong>${t}</strong>`;
        if (s.italic) t = `<em>${t}</em>`;
        return t;
      })
      .join('')
      .trim();
  };
  const blocks = [];
  let list = null;
  paragraphs.forEach((para) => {
    const plain = para.segs.map((s) => s.text).join('').replace(/\s+/g, ' ').trim();
    if (/^[•·\-–▪◦*]\s+/.test(plain)) {
      const segs = [...para.segs];
      segs[0] = { ...segs[0], text: segs[0].text.replace(/^\s*[•·\-–▪◦*]\s+/, '') };
      (list ||= []).push(`<li>${render(segs)}</li>`);
      return;
    }
    if (list) {
      blocks.push(`<ul>${list.join('')}</ul>`);
      list = null;
    }
    const allBold = para.segs.every((s) => s.bold || !s.text.trim());
    const big = para.size >= median * 1.25;
    const tag = plain.length < 120 && (big || allBold) ? (para.size >= median * 1.5 ? 'h2' : 'h3') : 'p';
    blocks.push(`<${tag}>${tag === 'p' ? render(para.segs) : esc(plain)}</${tag}>`);
  });
  if (list) blocks.push(`<ul>${list.join('')}</ul>`);
  // A PDF with one text size: a short first line that isn't a sentence is its title
  if (blocks.length > 1 && !blocks.some((b) => /^<h[23]>/.test(b))) {
    const first = blocks[0].replace(/<[^>]+>/g, '');
    if (first.length < 90 && !/[.!?]$/.test(first)) blocks[0] = `<h2>${esc(first)}</h2>`;
  }
  const html = blocks.join('\n');
  const lost = [{ what: 'page layout', how: 'PDFs carry text only: columns, spacing and tables come through as paragraphs' }];
  if (images) lost.push({ what: `${images} image${images > 1 ? 's' : ''}`, how: 'not extracted from the PDF; add them with the image tool' });
  return {
    html,
    used: { bold: /<strong>/.test(html), italic: /<em>/.test(html) },
    lost,
    pages: doc.numPages,
  };
}

/* ---------- public ---------- */

// → { html, text, title, kind, report }
export async function parseDocument(file) {
  const kind = fileKind(file);
  if (!kind) throw new Error('Unsupported file. Upload a Word (.docx) or PDF file.');
  const r = kind === 'docx' ? await readDocx(file) : await readPdf(file);
  const dom = new DOMParser().parseFromString(r.html, 'text/html');
  const heading = dom.querySelector('h1, h2, h3');
  const title = heading?.textContent.trim() || file.name.replace(/\.(docx|pdf)$/i, '');
  // Block elements separated by spaces so sentences from different paragraphs don't run together
  dom.querySelectorAll('p, h1, h2, h3, h4, li, td, th, blockquote').forEach((el) => el.append(' '));
  const text = dom.body.textContent.replace(/\s+/g, ' ').trim();
  const q = (sel) => dom.querySelectorAll(sel).length;
  const report = {
    kind,
    pages: r.pages || null,
    words: text ? text.split(/\s+/).length : 0,
    headings: q('h1, h2, h3, h4'),
    paragraphs: q('p'),
    lists: q('ul, ol') - q('ol:has(li[id^="footnote"])'),
    listItems: q('li') - q('li[id^="footnote"]'),
    footnotes: q('li[id^="footnote"]'),
    tables: [...dom.querySelectorAll('table')].map((t) => ({ rows: t.querySelectorAll('tr').length, cols: Math.max(0, ...[...t.querySelectorAll('tr')].map((row) => row.children.length)) })),
    images: q('img'),
    links: q('a[href]'),
    quotes: q('blockquote'),
    used: r.used,
    fonts: r.fonts || null,
    lost: r.lost,
  };
  return { html: r.html, text, title, kind, report };
}
