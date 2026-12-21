import { BRAND_KIT, OUTREACH_TYPES, fromBrief, withBrandKit } from './brief';
/*
 * Mira's "brain" for the prototype: no model behind it. It deduces the starting point from
 * what the user writes (and whether a file is attached), then builds the email from the
 * user's own words / document, using the editor's capabilities (headings, lists, quotes,
 * tables, dividers, merge fields).
 *
 * Starting points (PRD): prompt · uploaded document · Template + reference · existing Outreach.
 */

/* ---------- sample data (anonymised) ---------- */

// An account usually has many Templates. Each one follows one of four structures (press release,
// product pitch, event invitation, interview offer) that Mira knows how to fill.
export const TEMPLATES = [
  { id: 'press-release', name: 'Press Release Announcement', structure: 'press-release' },
  { id: 'product-launch', name: 'Product Launch Pitch', structure: 'product-launch' },
  { id: 'event-invite', name: 'Event Invitation', structure: 'event-invite' },
  { id: 'interview-offer', name: 'Executive Interview Offer', structure: 'interview-offer' },
  { id: 'earnings-alert', name: 'Quarterly Earnings Media Alert', structure: 'press-release' },
  { id: 'funding-news', name: 'Funding Announcement', structure: 'press-release' },
  { id: 'partnership-news', name: 'Partnership Announcement', structure: 'press-release' },
  { id: 'hire-announcement', name: 'Executive Hire Announcement', structure: 'press-release' },
  { id: 'report-launch', name: 'Research Report Launch', structure: 'product-launch' },
  { id: 'feature-update', name: 'Feature Update Pitch', structure: 'product-launch' },
  { id: 'webinar-invite', name: 'Webinar Invitation', structure: 'event-invite' },
  { id: 'press-briefing', name: 'Press Briefing Invitation', structure: 'event-invite' },
  { id: 'trade-show', name: 'Trade Show Meeting Request', structure: 'event-invite' },
  { id: 'expert-commentary', name: 'Expert Commentary Offer', structure: 'interview-offer' },
  { id: 'podcast-pitch', name: 'Podcast Guest Pitch', structure: 'interview-offer' },
  { id: 'award-news', name: 'Award Win Announcement', structure: 'press-release' },
];

const GREETING = '<p>Hi {{first_name}},</p>';
const SIGNOFF = '<p>Best regards,</p>';

export const PAST_OUTREACH = [
  {
    id: 'q3-earnings',
    name: 'Q3 Earnings Media Alert',
    hint: 'Sent Oct 14, 2026 · 38 recipients',
    subject: 'Acme Corp Q3 results: revenue up 18% year over year',
    dates: ['Oct 14, 2026', 'October 14'],
    topic: 'Acme Corp Q3 results',
    html: `<h2>Acme Corp reports Q3 revenue growth of 18%</h2>
${GREETING}
<p>Ahead of tomorrow's call, I wanted to give you an early look at Acme Corp's third-quarter results, published today, <strong>October 14</strong>.</p>
<h3>Key figures</h3>
<table><tbody>
<tr><th>Metric</th><th>Q3 2026</th><th>Change</th></tr>
<tr><td>Revenue</td><td>$412M</td><td>+18% YoY</td></tr>
<tr><td>Operating margin</td><td>24%</td><td>+3 pts</td></tr>
<tr><td>New enterprise customers</td><td>127</td><td>+41% YoY</td></tr>
</tbody></table>
<blockquote>"Demand for our platform kept accelerating this quarter, and we're investing to keep up with it." — Jordan Lee, CEO</blockquote>
<p>The CEO is available for interviews on Oct 14, 2026 between 2 and 5 pm ET. Happy to set one up or send the full report.</p>
${SIGNOFF}`,
  },
  {
    id: 'series-b',
    name: 'Series B Funding Announcement',
    hint: 'Sent Sep 2, 2026 · 54 recipients',
    subject: 'Acme Corp raises $60M Series B to expand in Europe',
    dates: ['Sep 2, 2026', 'September 2'],
    topic: 'Acme Corp $60M Series B',
    html: `<h2>Acme Corp raises $60M Series B led by Northwind Ventures</h2>
${GREETING}
<p>I'm reaching out with news I think fits your coverage of {{outlet}}: Acme Corp has closed a <strong>$60M Series B</strong>, announced today, September 2.</p>
<h3>Highlights</h3>
<ul>
<li>Round led by Northwind Ventures, with existing investors participating</li>
<li>Funds go to opening offices in Berlin and Madrid in early 2027</li>
<li>Headcount expected to double to 400 by the end of next year</li>
</ul>
<blockquote>"This round lets us bring the platform to the European mid-market, where we already see strong demand." — Jordan Lee, CEO</blockquote>
<p>Would you be interested in an interview with Jordan? I can also share the deck and customer references under embargo until Sep 2, 2026 at 9 am ET.</p>
${SIGNOFF}`,
  },
  {
    id: 'sustainability',
    name: 'Sustainability Report Launch',
    hint: 'Sent Jun 18, 2026 · 72 recipients',
    subject: 'Acme Corp 2026 Sustainability Report: net zero by 2035',
    dates: ['Jun 18, 2026', 'June 18'],
    topic: 'Acme Corp 2026 Sustainability Report',
    html: `<h2>Acme Corp commits to net zero by 2035</h2>
${GREETING}
<p>Acme Corp publishes its 2026 Sustainability Report on <strong>June 18</strong>, with a new commitment to reach net-zero emissions across operations and supply chain by 2035.</p>
<h3>What's in the report</h3>
<ul>
<li>Scope 1–3 emissions down 22% since 2023</li>
<li>100% renewable electricity across all offices and data centres</li>
<li>Supplier programme covering 80% of spend by 2028</li>
</ul>
<hr>
<p>I can arrange a briefing with Sam Rivera, Head of Sustainability, the week of Jun 18, 2026, or send the embargoed PDF now.</p>
${SIGNOFF}`,
  },
  {
    id: 'partnership',
    name: 'Partnership with Globex Logistics',
    hint: 'Sent Mar 5, 2026 · 26 recipients',
    subject: 'Acme Corp and Globex Logistics partner on same-day delivery',
    dates: ['Mar 5, 2026', 'March 5'],
    topic: 'Acme Corp and Globex Logistics partnership',
    html: `<h2>Acme Corp partners with Globex Logistics</h2>
${GREETING}
<p>Quick heads-up on a partnership we're announcing on <strong>March 5</strong>: Acme Corp and Globex Logistics are launching same-day delivery for Acme customers in 12 metro areas.</p>
<table><tbody>
<tr><th>Launch markets</th><th>Go-live</th></tr>
<tr><td>New York, Chicago, Los Angeles</td><td>Mar 5, 2026</td></tr>
<tr><td>Nine additional metros</td><td>Q2 2026</td></tr>
</tbody></table>
<p>Both CEOs are available for a joint interview. Let me know if you'd like a slot.</p>
${SIGNOFF}`,
  },
];

/* ---------- text helpers ---------- */

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const trimEnd = (s) => s.replace(/[\s.,;:!]+$/, '');

// "write me an email about X" → "X"
function cleanRequest(text) {
  return stripInstructions(text)
    .replace(/^\s*(hi|hello|hey)\s+mira[,!.\s]*/i, '')
    .replace(/^\s*(please\s+)?(can you\s+|could you\s+|i (want|need|would like) (you )?to\s+|i('d| would) like (an?|to)\s+|help me\s+(to\s+)?)?/i, '')
    .replace(/^\s*(write|draft|create|make|prepare|compose|build|generate)\s+(me\s+)?(an?\s+|the\s+)?(short\s+|quick\s+|formal\s+|casual\s+|friendly\s+)?(email|outreach|pitch|message|note|press release|announcement)?\s*(about|for|on|announcing|to announce|regarding|covering|that|saying|to say|to pitch|pitching)?\s*/i, '')
    .replace(/^\s*(an?\s+)?(email|outreach|pitch|message)\s+(about|for|on|announcing|regarding)\s+/i, '')
    .replace(/^\s*(that|how|the fact that)\s+/i, '')
    .trim();
}

// Sentences that tell Mira what to do (which Template / Outreach / file to use) aren't email content
const isInstruction = (s) =>
  /\b(template|outreach|attached|attachment|document|file|docx|pdf)\b/i.test(s) && /\b(use|follow|based? on|with|from|attach|upload|take|reuse|point|start)\b/i.test(s) && s.length < 140;
export const stripInstructions = (text) =>
  text
    .replace(/\s+/g, ' ')
    // "Use the X template: <content>" / "With the attached doc, <content>" → keep the content after the colon/comma
    .replace(/^[^.!?:]{0,80}\b(template|outreach|document|file|docx|pdf)\b[^.!?:,]{0,40}[:,]\s*/i, '')
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !isInstruction(s))
    .join(' ')
    .trim();

const splitSentences = (text) =>
  text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

const findQuote = (text) => {
  const m = /["“]([^"”]{15,})["”]\s*(?:[-—–,]\s*)?(?:(?:said|says|according to)\s+)?([A-Z][\w.'-]+(?:\s+[A-Z][\w.'-]+){0,3}(?:,\s*[^.]{3,40})?)?/.exec(text);
  if (!m) return null;
  return { text: m[1].trim(), by: m[2] ? m[2].replace(/\.$/, '').trim() : null };
};

const findDates = (text) =>
  text.match(
    /\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?:,?\s+\d{4})?|(?:next|this)\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|quarter)|Q[1-4]\s+\d{4})\b/gi,
  ) || [];

const toneOf = (text) => (/\b(formal|professional|corporate)\b/i.test(text) ? 'formal' : /\b(casual|friendly|informal|relaxed|warm)\b/i.test(text) ? 'casual' : 'neutral');
const greetingFor = (tone) => (tone === 'formal' ? '<p>Dear {{first_name}},</p>' : tone === 'casual' ? '<p>Hi {{first_name}}!</p>' : GREETING);
const signoffFor = (tone) => (tone === 'formal' ? '<p>Kind regards,</p>' : tone === 'casual' ? '<p>Thanks,</p>' : SIGNOFF);

const subjectFrom = (text, max = 100) => {
  let s = trimEnd(cap(splitSentences(cleanRequest(text))[0] || text.trim()));
  s = s.replace(/^(we|our company|the company|my company)\s+(are|is|will be|have|has)\s+/i, (m) => m); // keep natural
  if (s.length > max) s = `${s.slice(0, max).replace(/\s+\S*$/, '')}…`;
  return s;
};

/* ---------- document → parts (for Template filling) ---------- */

function partsFromDocument(doc) {
  const dom = new DOMParser().parseFromString(doc.html, 'text/html');
  const q = (sel) => [...dom.querySelectorAll(sel)];
  const plain = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  const titleCase = (s) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|For|De|La|El|Y)\b/g, (w) => w.toLowerCase());
  const consumed = new Set();
  const use = (...els) => els.forEach((e) => e && consumed.add(e));
  const isUsed = (el) => {
    for (let n = el; n; n = n.parentElement) if (consumed.has(n)) return true;
    return false;
  };
  const NAME_IS = /^\p{Lu}[\p{L}\d&.'’-]+(?:\s+\p{Lu}[\p{L}\d&.'’-]+){0,3}\s+(?:is|are|es|son)\s+(?:a|an|the|una?|el|la)\b/u;

  // 1. Figures in a one-row table ("22% | would consider…") → Key facts rows
  const facts = [];
  q('table').forEach((t) => {
    const rows = t.querySelectorAll('tr');
    if (rows.length !== 1 || t.querySelector('th')) return;
    const cells = [...rows[0].querySelectorAll('td')].filter((c) => plain(c));
    if (cells.length >= 2 && cells.every((c) => /^[\d$€£]/.test(plain(c)))) {
      cells.forEach((c) => {
        const ps = [...c.querySelectorAll('p')].map(plain).filter(Boolean);
        const [num, ...rest] = ps.length > 1 ? ps : plain(c).split(/\s+(?=\p{Ll})/u);
        facts.push([num, esc(rest.join(' '))]);
      });
      use(t);
    }
  });
  // 2. Layout tables (one row, cells holding blocks) → their content flows in order
  q('table').forEach((t) => {
    if (isUsed(t)) return;
    const rows = t.querySelectorAll('tr');
    if (rows.length !== 1 || t.querySelector('th')) return;
    const cells = [...rows[0].querySelectorAll('td')].filter((c) => plain(c) || c.querySelector('img'));
    if (!cells.length) return;
    const hasBlocks = cells.some((c) => c.querySelector('ul, ol, img, table') || c.querySelectorAll('p').length > 1);
    if (!hasBlocks) return;
    const frag = dom.createDocumentFragment();
    cells.forEach((c) => {
      const d = dom.createElement('div');
      d.className = 'te-cell';
      while (c.firstChild) d.appendChild(c.firstChild);
      frag.appendChild(d);
    });
    t.replaceWith(frag);
  });
  // 3. A single-cell table holding just a link (call to action) → a paragraph with the link
  q('table').forEach((t) => {
    if (isUsed(t)) return;
    const cells = t.querySelectorAll('td, th');
    const a = cells.length === 1 && cells[0].querySelector('a');
    if (a && plain(cells[0]).length < 80) {
      const pEl = dom.createElement('p');
      pEl.innerHTML = a.outerHTML;
      t.replaceWith(pEl);
    }
  });
  // 4. "About <company>" and "Media contact" blocks (headings or label paragraphs, also inside cells)
  let about = null;
  let company = null;
  let contact = null;
  q('p, h1, h2, h3, h4').forEach((el) => {
    const t = plain(el);
    if (!about && /^(about|acerca de|sobre)\b/i.test(t) && t.length < 80 && !/[.!?]$/.test(t)) {
      const name = t.replace(/^(about|acerca de|sobre)\s+(the\s+)?/i, '').replace(/[.:]$/, '').trim();
      company = name ? (name === name.toUpperCase() ? titleCase(name) : name) : null;
      let n = el.nextElementSibling;
      while (n && n.tagName !== 'P') n = n.nextElementSibling;
      if (n && plain(n).length > 40) {
        about = n.innerHTML.trim();
        use(el, n);
      }
    } else if (!contact && /^(media|press) contacts?\b/i.test(t) && t.length < 40) {
      const ps = [];
      for (let n = el.nextElementSibling; n && n.tagName === 'P' && ps.length < 5; n = n.nextElementSibling) ps.push(n);
      const vals = ps.map(plain).filter(Boolean);
      const words = vals.filter((v) => !/@|\d{3}/.test(v));
      contact = { name: words[0] || null, role: words[1] || null, email: vals.find((v) => /@/.test(v)) || null, phone: vals.find((v) => /\d{3}/.test(v) && !/@/.test(v)) || null };
      use(el, ...ps);
    }
  });

  // 5. Title, dateline, sub-headline, greeting, quotes, notes; the rest is body
  const titleEl = dom.querySelector('h1, h2, h3');
  let title = titleEl ? plain(titleEl) : null;
  if (titleEl) use(titleEl);
  const firstImg = dom.querySelector('img');
  if (firstImg && titleEl && firstImg.compareDocumentPosition(titleEl) & Node.DOCUMENT_POSITION_FOLLOWING) use(firstImg.closest('p') || firstImg); // banner: the Template brings its own header
  let dateline = null;
  let subtitle = null;
  let greeting = null;
  let signoff = false;
  const notes = [];
  const quotes = [];
  const body = [];
  q('blockquote').forEach((bq) => {
    const lines = bq.innerHTML
      .split(/<br\s*\/?>/i)
      .map((h) => new DOMParser().parseFromString(h, 'text/html').body.textContent.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (!lines.length) return;
    const m = /^[“"]?(.+?)[”"]?\s*(?:[—–-]\s*(.{0,90}))?$/.exec(lines[0]);
    const by = m?.[2]?.trim() || lines.slice(1, 3).join(', ') || null;
    quotes.push({ text: (m?.[1] || lines[0]).replace(/^[“"]|[”"]$/g, ''), by });
    use(bq);
  });
  const paras = q('p').filter((p) => !p.closest('li, blockquote, table') && plain(p).length > 0 && !isUsed(p));
  for (let i = 0; i < paras.length; i++) {
    const pEl = paras[i];
    if (isUsed(pEl)) continue;
    const t = plain(pEl);
    const html = pEl.innerHTML.trim();
    if (/^(for immediate release|embargoed|press release|news release|media alert|comunicado de prensa)\b/i.test(t) && t.length < 90) {
      dateline = t;
      use(pEl);
      continue;
    }
    if (!title && body.length === 0 && t.length < 140 && !/[.!?]$/.test(t)) {
      title = t;
      use(pEl);
      continue;
    }
    if (title && !subtitle && body.length === 0 && t.length < 220 && !/^(hi|hello|dear|hey|hola|estimad)/i.test(t) && !/:\s/.test(t) && (/^<em>/.test(html) || splitSentences(t).length <= 1)) {
      subtitle = html;
      use(pEl);
      continue;
    }
    if (/^(hi|hello|dear|hey|hola|estimad)/i.test(t) && t.length < 60) {
      greeting = html;
      use(pEl);
      continue;
    }
    if (/^(best regards|kind regards|regards|sincerely|thanks|thank you|cheers|un saludo|atentamente)\b/i.test(t) && t.length < 60) {
      signoff = true;
      use(pEl);
      continue;
    }
    if (/^(table|figure|chart|image|photo|source|illustrative|fuente|tabla|figura)\b\s*\d*[.:]?/i.test(t) && t.length < 160) {
      use(pEl); // caption
      continue;
    }
    if (t.length <= 40 && t === t.toUpperCase() && /\p{L}/u.test(t) && !/[.!?]$/.test(t)) {
      use(pEl); // an all-caps label ("KEY FINDINGS") above a list or block
      continue;
    }
    if (/^(methodology|metodología|note|notes|disclaimer)\b[.:]/i.test(t)) {
      notes.push(html);
      use(pEl);
      continue;
    }
    const fact = /^(What|When|Where|Who|Why it matters|Why|How|Cost|Price|Contact|Qué|Cuándo|Dónde|Quién|Por qué)\s*:\s*(.+)$/i.exec(t);
    if (fact) {
      facts.push([cap(fact[1]), esc(trimEnd(fact[2]))]);
      use(pEl);
      continue;
    }
    // A full quotation on its own: attribution inline (— Name) or in the next short paragraphs (name, role)
    const quote = /^[“"](.{15,}?)[”"]\s*(?:[—–-]\s*(.{0,90}))?$/.exec(t);
    if (quote) {
      let by = quote[2]?.replace(/^(said|says|dijo)\s+/i, '').trim() || null;
      if (!by) {
        const n1 = paras[i + 1];
        const n2 = paras[i + 2];
        if (n1 && plain(n1).length < 60 && !/[.!?]$/.test(plain(n1)) && !/^(hi|hello|dear)/i.test(plain(n1))) {
          by = plain(n1);
          use(n1);
          if (n2 && plain(n2).length < 90 && /^(director|head|ceo|cfo|cto|coo|founder|co-founder|president|vp|vice|chief|manager|lead|partner|professor|dr\.|senior|general|chair|spokesperson|analyst|editor)/i.test(plain(n2))) {
            by += `, ${plain(n2)}`;
            use(n2);
          }
        }
      }
      quotes.push({ text: quote[1], by });
      use(pEl);
      continue;
    }
    if (!about && NAME_IS.test(t) && i >= paras.length - 2) {
      about = html;
      use(pEl);
      continue;
    }
    body.push({ el: pEl, html, text: t });
  }

  // 6. Lists: the first one carries the highlights; others stay in their section
  const firstList = q('ul, ol').find((l) => !isUsed(l));
  const bullets = firstList ? [...firstList.querySelectorAll('li')].map((li) => li.innerHTML.trim()).filter(Boolean) : [];
  if (firstList) use(firstList);

  // 7. Sections: each heading after the title with what follows it (paragraphs, lists, tables, images), in order
  const sections = [];
  const collect = (n, blocks) => {
    if (isUsed(n)) return;
    if (n.classList?.contains('te-cell')) {
      [...n.children].forEach((c) => collect(c, blocks));
      return;
    }
    if (n.tagName === 'P') {
      const b = body.find((x) => x.el === n);
      if (b) {
        blocks.push(`<p>${b.html}</p>`);
        b.inSection = true;
      } else if (n.querySelector('img')) {
        blocks.push(n.outerHTML);
        use(n);
      }
      return;
    }
    if (n.tagName === 'IMG') {
      blocks.push(`<p>${n.outerHTML}</p>`);
      use(n);
      return;
    }
    if (/^(UL|OL|TABLE)$/.test(n.tagName)) {
      blocks.push(n.outerHTML);
      use(n);
    }
  };
  q('h1, h2, h3, h4')
    .filter((h) => h !== titleEl && !isUsed(h))
    .forEach((h) => {
      const blocks = [];
      for (let n = h.nextElementSibling; n && !/^H[1-4]$/.test(n.tagName); n = n.nextElementSibling) collect(n, blocks);
      use(h);
      if (blocks.length) sections.push({ heading: plain(h), blocks });
    });

  const free = body.filter((b) => !b.inSection); // paragraphs outside any section (lead-in)
  const intro = free[0]?.html || null;
  // In unstructured documents, short standalone statements after the intro read as highlights
  const highlights = sections.length ? [] : free.slice(1).filter((b) => b.text.length <= 220 && splitSentences(b.text).length <= 2).map((b) => esc(trimEnd(b.text)));
  const table = q('table').find((t) => !isUsed(t))?.outerHTML || null;
  const images = q('img')
    .filter((img) => !isUsed(img))
    .map((img) => img.outerHTML);
  return {
    title,
    subtitle,
    dateline,
    greeting,
    signoff,
    intro,
    facts,
    highlights,
    paragraphs: free.map((b) => b.html),
    bullets,
    sections,
    notes,
    quote: quotes[0] || findQuote(doc.text),
    table,
    images,
    about,
    company,
    contact,
    sentences: splitSentences(doc.text),
  };
}

function partsFromPrompt(text) {
  const clean = cleanRequest(text);
  const quote = findQuote(clean);
  const noQuote = quote ? clean.replace(/["“][^"”]{15,}["”][^.]*\.?/, '').trim() : clean;
  const sentences = splitSentences(noQuote);
  return { title: null, subtitle: null, dateline: null, greeting: null, signoff: false, intro: null, facts: [], highlights: [], paragraphs: [], bullets: [], sections: [], notes: [], quote, table: null, images: [], about: null, company: null, contact: null, sentences, dates: findDates(clean), raw: clean };
}

/* ---------- building blocks ---------- */

const h2 = (t) => `<h2>${esc(t)}</h2>`;
const h3 = (t) => `<h3>${t}</h3>`;
const p = (t) => `<p>${t}</p>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const quoteBlock = (q) => {
  if (!q) return '';
  const quoted = /^["“]/.test(q.text.trim()); // already carries its own quotation marks (and often the attribution)
  return `<blockquote>${quoted ? esc(q.text) : `“${esc(q.text)}”`}${q.by ? ` — ${esc(q.by)}` : ''}</blockquote>`;
};
const table = (rows, header) =>
  `<table><tbody>${header ? `<tr>${header.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>` : ''}${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// Something Mira couldn't fill from the content: marked for the user to complete
const gap = (what) => `<em>[${what}]</em>`;

const ASK = {
  neutral: 'Would this be of interest for a story? I can set up an interview, share more details or send materials under embargo.',
  formal: 'Should this be of interest, I would be glad to arrange an interview or provide further materials.',
  casual: "Think this could work for a story? Happy to set up a chat or send over more details.",
};

/* ---------- generators ---------- */

// From a description (semi-generic): headline, intro in the user's words, key points, quote, ask.
function fromPrompt(text, opts = {}) {
  const parts = partsFromPrompt(text);
  const tone = opts.tone || toneOf(text);
  const short = opts.length === 'short' || /\b(short|brief|quick|concise)\b/i.test(text);
  const sentences = parts.sentences.length ? parts.sentences : [parts.raw];
  const subject = subjectFrom(text);
  const [intro, ...rest] = sentences;
  const body = [
    h2(trimEnd(cap(intro))),
    greetingFor(tone),
    p(esc(cap(intro.replace(/^(we|our company|i)\b/i, (m) => m)))),
    !short && rest.length >= 2 ? h3('Key details') + ul(rest.map((s) => esc(trimEnd(s)))) : rest.length ? p(esc(rest.join(' '))) : '',
    quoteBlock(parts.quote),
    p(ASK[tone]),
    signoffFor(tone),
  ];
  return { subject, html: body.filter(Boolean).join('\n'), parts };
}

// From a document: a faithful transfer. Nothing is reworded or added; the formatting is mapped
// to the editor's elements and the parts that can't be recreated are reported.
function fromDocument(doc) {
  return { subject: subjectFrom(doc.title || doc.text), html: doc.html, parts: partsFromDocument(doc) };
}

const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || '');
const n = (count, word, plural = `${word}s`) => `${count} ${count === 1 ? word : plural}`;

// What Mira understood from the file, in her own words
export function describeDocument(doc, name) {
  const r = doc.report;
  if (!r) return `I moved **${name}** over as written.`;
  const found = [];
  if (r.pages) found.push(n(r.pages, 'page'));
  if (r.headings) found.push(n(r.headings, 'heading'));
  found.push(`${n(r.paragraphs, 'paragraph')} (≈${r.words} words)`);
  if (r.lists) found.push(`${n(r.lists, 'list')} with ${n(r.listItems, 'item')}`);
  r.tables.forEach((t) => found.push(`a ${t.rows}×${t.cols} table`));
  if (r.quotes) found.push(n(r.quotes, 'quote'));
  if (r.images) found.push(n(r.images, 'image'));
  if (r.links) found.push(n(r.links, 'link'));
  const u = r.used || {};
  const kept = [
    u.bold && 'bold',
    u.italic && 'italics',
    u.underline && 'underline',
    u.strikethrough && 'strikethrough',
    u.highlight && 'highlights',
    u.colours && 'text colours',
    u.sizes && 'text sizes',
    u.fontsKept?.length ? `the ${list(u.fontsKept)} font${u.fontsKept.length > 1 ? 's' : ''}` : u.fonts && 'fonts',
    u.alignment && 'alignment',
    u.indentation && 'indentation',
    u.cellBackgrounds && 'cell backgrounds',
    u.quotes && 'the quote as a Quote element',
  ].filter(Boolean);
  const lines = [`I read **${name}** and moved it over as written, nothing added or reworded.`];
  lines.push(`**What I found:** ${list(found)}.`);
  if (kept.length) lines.push(`**Kept from Word:** ${list(kept)}.`);
  const defaulted = r.fonts?.defaulted || [];
  if (defaulted.length && (u.fontsKept?.length || r.fonts?.missing?.length)) lines.push(`${list(defaulted)} text uses the editor's default font.`);
  const adjusted = (r.lost || []).filter((l) => l.kind === 'approx');
  const missing = (r.lost || []).filter((l) => l.kind !== 'approx');
  if (adjusted.length) {
    lines.push(`**Adjusted to the editor's elements:**`);
    adjusted.forEach((l) => lines.push(`- ${cap(l.what)} → ${l.how}`));
  }
  if (missing.length) {
    lines.push(`**Couldn't recreate here, so check the preview:**`);
    missing.forEach((l) => lines.push(`- ${cap(l.what)} → ${l.how}`));
  }
  lines.push('Want me to change anything in the content? Tell me.');
  return lines.join('\n');
}

// Follow-up edits on a transferred document: only what's asked, nothing else moves.
export function editDocument(doc, html, request) {
  const req = request.toLowerCase();
  const changes = [];
  const dom = new DOMParser().parseFromString(html, 'text/html');
  const drop = (sel, label) => {
    const els = dom.querySelectorAll(sel);
    if (els.length) {
      els.forEach((e) => e.remove());
      changes.push(`removed the ${label}`);
    }
  };
  const wantsRemove = /\b(remove|delete|drop|take out|without)\b/.test(req);
  if (wantsRemove) {
    if (/\btables?\b/.test(req)) drop('table', 'table');
    if (/\b(images?|pictures?|photos?)\b/.test(req)) drop('img', 'images');
    if (/\bquotes?\b/.test(req)) drop('blockquote', 'quote');
    if (/\bfootnotes?\b/.test(req)) {
      drop('ol:has(li[id^="footnote"]), li[id^="footnote"]', 'footnotes');
      dom.querySelectorAll('sup').forEach((sup) => sup.querySelector('a[href^="#footnote"]') && sup.remove());
    } else if (/\b(lists?|bullets?)\b/.test(req)) drop('ul, ol', 'list');
    if (/\blinks?\b/.test(req)) {
      dom.querySelectorAll('a').forEach((a) => a.replaceWith(...a.childNodes));
      changes.push('removed the links (kept their text)');
    }
    if (/\b(headings?|titles?)\b/.test(req)) drop('h1, h2, h3, h4', 'headings');
  }
  if (/\b(add|include|put)\b.*\bgreeting\b/.test(req) || /\bgreeting\b.*\b(add|include|please)\b/.test(req)) {
    const tone = toneOf(req);
    const first = dom.body.querySelector('h1, h2, h3');
    const g = dom.createElement('div');
    g.innerHTML = greetingFor(tone);
    (first ? first.after(g.firstChild) : dom.body.prepend(g.firstChild));
    changes.push('added a greeting');
  }
  if (/\b(add|include|put)\b.*\b(sign[- ]?off|closing|signature|regards)\b/.test(req)) {
    const tone = toneOf(req);
    const g = dom.createElement('div');
    g.innerHTML = p(ASK[tone]) + signoffFor(tone);
    dom.body.append(...g.childNodes);
    changes.push('added a closing ask and sign-off');
  }
  const newDate = findDates(req)[0];
  if (newDate && /\bdate\b|\bto\b/.test(req)) {
    const old = findDates(doc.text).filter((d) => d !== newDate);
    if (old.length) {
      let out = dom.body.innerHTML;
      old.forEach((d) => {
        out = out.split(d).join(esc(newDate));
      });
      dom.body.innerHTML = out;
      changes.push(`updated the date to **${newDate}**`);
    }
  }
  return { html: dom.body.innerHTML, changes };
}

// From a Template: the content (prompt or document) goes into the matching parts of the structure.
function fromTemplate(templateId, text, doc) {
  const parts = doc ? partsFromDocument(doc) : partsFromPrompt(text);
  const tone = toneOf(text);
  const src = doc ? doc.text : cleanRequest(text);
  const sentences = parts.sentences.length ? parts.sentences : [src];
  const headline = parts.title || trimEnd(cap(sentences[0]));
  const subject = subjectFrom(headline);
  const lead = parts.subtitle ? `<p><span style="font-size: 17px; color: #555555">${parts.subtitle}</span></p>` : '';
  const greeting = parts.greeting ? p(parts.greeting) : greetingFor(tone);
  const intro = parts.intro || parts.paragraphs[0] || esc(cap(sentences[0]));
  const points = parts.bullets.length ? parts.bullets : parts.highlights.length ? parts.highlights : doc ? [] : sentences.slice(1, 6).map((s) => esc(trimEnd(s)));
  const dates = findDates(src);
  const NAME_RE = /^(\p{Lu}[\p{L}\d&.'’-]+(?:\s+\p{Lu}[\p{L}\d&.'’-]+){0,3})\s+(?:is|are|es|son)\s+(?:a|an|the|una?|el|la)\b/u;
  const aboutText = parts.about ? parts.about.replace(/<[^>]+>/g, '').trim() : '';
  const company = parts.company
    || NAME_RE.exec(aboutText)?.[1]
    || /(?:^|[.!?”"»]\s+)(\p{Lu}[\p{L}\d&.'’-]+(?:\s+\p{Lu}[\p{L}\d&.'’-]+){0,2})\s+(?:is|are|has|have|announces?|launches?|raises?|partners?|opens?|reports?|opened|launched|introduces?)\b/u.exec(src)?.[1]
    || null;
  const secondary = parts.about || (!doc && parts.paragraphs[1]) || '';
  const factRows = parts.facts.length ? parts.facts.map(([k, v]) => [`<strong>${esc(k)}</strong>`, v]) : null;
  const usedHighlights = doc && !parts.bullets.length ? parts.highlights : [];
  const extraParas = doc ? parts.paragraphs.slice(1).filter((h) => !usedHighlights.includes(esc(trimEnd(h.replace(/<[^>]+>/g, ''))))) : [];
  // Structured documents keep their sections (heading + content, in order) after the Template's summary blocks
  const sectionBlocks = (parts.sections || []).flatMap((s) => [h3(esc(s.heading)), ...s.blocks]);
  const noteBlocks = (parts.notes || []).map((n) => `<p><span style="font-size: 12px; color: #6b6b6b">${n}</span></p>`);
  const sectionImages = parts.sections?.length ? [] : parts.images.slice(0, 1);

  let blocks;
  switch (TEMPLATES.find((t) => t.id === templateId)?.structure || templateId) {
    case 'press-release':
      blocks = [
        h2(headline),
        lead,
        greeting,
        p(intro),
        ...extraParas.map((h) => p(h)),
        h3('Key facts'),
        parts.table ||
          table(
            factRows || [
              ['<strong>What</strong>', esc(trimEnd(sentences[0]))],
              ['<strong>When</strong>', dates[0] ? esc(dates[0]) : gap('Add the date')],
              ...(points[0] ? [['<strong>Why it matters</strong>', points[0]]] : []),
            ],
            null,
          ),
        points.length > (factRows || parts.table ? 0 : 1) ? h3('Highlights') + ul(factRows || parts.table ? points : points.slice(1)) : '',
        ...sectionBlocks,
        quoteBlock(parts.quote),
        ...sectionImages,
        h3(`About ${company ? esc(company) : 'us'}`),
        p(secondary || gap(`Add a short boilerplate: what ${company ? esc(company) : 'the company'} does, when it was founded and who it serves`)),
        ...noteBlocks,
        '<hr>',
        p(ASK[tone]),
        signoffFor(tone),
      ];
      break;
    case 'product-launch':
      blocks = [
        h2(headline),
        lead,
        greeting,
        p(intro),
        ...extraParas.map((h) => p(h)),
        h3('Highlights'),
        ul(points.length ? points : [gap('Add the main highlights')]),
        ...sectionBlocks,
        quoteBlock(parts.quote),
        ...sectionImages,
        p(`<strong>Want to see it?</strong> I can arrange a 20-minute demo${dates[0] ? ` before ${esc(dates[0])}` : ' this week'}, or send a review unit and the press kit.`),
        signoffFor(tone),
      ];
      break;
    case 'event-invite':
      blocks = [
        h2(headline),
        lead,
        greeting,
        p(intro),
        ...extraParas.map((h) => p(h)),
        table(
          factRows || [
            ['<strong>Event</strong>', esc(subject)],
            ['<strong>Date</strong>', dates[0] ? esc(dates[0]) : gap('Add the date')],
            ['<strong>Where</strong>', /\b(online|virtual|webinar|zoom)\b/i.test(src) ? 'Online' : gap('Add the venue')],
            ['<strong>Format</strong>', /\b(panel|keynote|workshop|launch|briefing)\b/i.exec(src)?.[0] ? cap(/\b(panel|keynote|workshop|launch|briefing)\b/i.exec(src)[0]) : 'Briefing and Q&amp;A'],
          ],
          null,
        ),
        h3('Agenda'),
        ul(points.length ? points : [gap('Add the agenda')]),
        ...sectionBlocks,
        quoteBlock(parts.quote),
        p(`<strong>RSVP:</strong> reply to this email and I'll reserve your seat${dates[0] ? '' : ' and confirm the date'}.`),
        signoffFor(tone),
      ];
      break;
    case 'interview-offer':
    default:
      blocks = [
        h2(headline),
        lead,
        greeting,
        p(intro),
        ...extraParas.map((h) => p(h)),
        h3('Talking points'),
        ul(points.length ? points : [esc(trimEnd(sentences[0]))]),
        ...sectionBlocks,
        quoteBlock(parts.quote),
        h3('Availability'),
        table(
          [
            ['Interview', dates[0] ? esc(dates[0]) : gap('Add available dates')],
            ['Format', 'Video call, phone or written Q&amp;A'],
            ['Materials', 'Bio, headshot and background on request'],
          ],
          ['Option', 'Details'],
        ),
        p(ASK[tone]),
        signoffFor(tone),
      ];
  }
  // Every account Template carries the brand header/footer and a media-contact block
  blocks.push(contactBlock(parts.contact));
  return { subject, html: withBrandKit(blocks.filter(Boolean).join('\n')), parts };
}

const contactBlock = (c) =>
  `<p style="text-align: center"><span style="font-size: 12px; color: #6b6b6b"><strong>Media contact</strong> · ${c?.name ? esc(c.name) + (c.role ? `, ${esc(c.role)}` : '') : gap('Name')} · ${c?.email ? esc(c.email) : gap('Email')} · ${c?.phone ? esc(c.phone) : gap('Phone')}</span></p>`;

// The Template on its own, as it lives in the account: structure with guided placeholders.
export function templatePreview(templateId) {
  const t = TEMPLATES.find((x) => x.id === templateId) || TEMPLATES[0];
  const ph = (txt) => `<em>[${esc(txt)}]</em>`;
  const lead = (txt) => `<p><span style="font-size: 17px; color: #555555">${ph(txt)}</span></p>`;
  const common = (headline, sub) => [`<h2>${ph(headline)}</h2>`, lead(sub), GREETING];
  let blocks;
  switch (t.structure) {
    case 'press-release':
      blocks = [
        ...common(`${t.name}: headline in one line, present tense`, 'Sub-headline: the one fact that makes this news'),
        p(ph('Opening paragraph: who, what, when, where. Two or three sentences in your own words.')),
        h3('Key facts'),
        table([['<strong>What</strong>', ph('The announcement in one line')], ['<strong>When</strong>', ph('Date')], ['<strong>Where</strong>', ph('Market or location')], ['<strong>Why it matters</strong>', ph('The change for customers or the industry')]], null),
        h3('Highlights'),
        ul([ph('Key number or milestone'), ph('Second supporting fact'), ph('What comes next')]),
        `<blockquote>“${ph('Short quote from your spokesperson')}” — ${ph('Name, title')}</blockquote>`,
        h3('About the company'),
        p(ph('Two-line boilerplate: what you do, since when, and who you serve')),
        '<hr>',
        p(ASK.neutral),
        SIGNOFF,
      ];
      break;
    case 'product-launch':
      blocks = [
        ...common(`${t.name}: product name and what it does`, 'One-line promise for the user'),
        p(ph('Why now: the problem it solves and who it is for')),
        h3('Highlights'),
        ul([ph('Benefit 1, in the user’s words'), ph('Benefit 2: what is different'), ph('Availability and pricing')]),
        `<blockquote>“${ph('Quote from the product lead or a beta customer')}” — ${ph('Name, title')}</blockquote>`,
        p(`<strong>Want to see it?</strong> I can arrange a 20-minute demo this week, or send a review unit and the press kit.`),
        SIGNOFF,
      ];
      break;
    case 'event-invite':
      blocks = [
        ...common(`${t.name}: event name`, 'One line on why this is worth their time'),
        p(ph('Personal invitation: what they will see or learn, and who else will be there')),
        table([['<strong>Event</strong>', ph('Name and format')], ['<strong>Date</strong>', ph('Date and time, with time zone')], ['<strong>Where</strong>', ph('Venue and address, or link')], ['<strong>Format</strong>', ph('Briefing, panel, demo, Q&A')]], null),
        h3('Agenda'),
        ul([ph('Opening and speakers'), ph('Main session'), ph('Q&A and interviews')]),
        p(`<strong>RSVP:</strong> reply to this email and I'll reserve your seat.`),
        SIGNOFF,
      ];
      break;
    case 'interview-offer':
    default:
      blocks = [
        ...common(`${t.name}: topic and spokesperson`, 'Why this voice, why now'),
        p(ph('Who the spokesperson is and what they can speak to with authority')),
        h3('Talking points'),
        ul([ph('Angle 1 tied to a current story'), ph('Angle 2 with data or first-hand experience'), ph('Angle 3: what happens next')]),
        h3('Availability'),
        table([['Interview', ph('Dates and times')], ['Format', 'Video call, phone or written Q&A'], ['Materials', 'Bio, headshot and background on request']], ['Option', 'Details']),
        p(ASK.neutral),
        SIGNOFF,
      ];
  }
  blocks.push(contactBlock());
  return { subject: t.name, html: withBrandKit(blocks.join('\n')), template: t };
}

// What a change request asks for on a past Outreach. Only explicit changes are applied.
export function parseChanges(request) {
  const req = request.replace(/\s+/g, ' ').trim();
  const keep = !req || /\b(keep|leave) (it|everything|the rest|the same)|^(as is|no changes?|same|nothing)\b/i.test(req);
  const dates = findDates(req);
  const tone = toneOf(req);
  let announce = /\b(?:new announcement|announcement|announce|announcing|headline|topic|news|subject)\b\s*(?:is|:|should be|about|to|that|now|of)?\s*(?:that\s+)?(.{12,}?)(?:[.;]|$)/i.exec(req)?.[1] || null;
  if (announce && /^(the )?(date|tone)\b/i.test(announce)) announce = null;
  const mention = /\b(?:mention|add|include|say|note)\b\s*(?:that\s+)?(.{8,}?)(?:[.;]|$)/i.exec(req)?.[1] || null;
  const shorter = /\b(shorter|brief|concise|trim|cut it down|tighter)\b/i.test(req);
  return { keep, date: dates[0] || null, tone: tone === 'neutral' ? null : tone, announce, mention, shorter };
}
export const hasChanges = (request) => {
  const c = parseChanges(request);
  return !!(c.keep || c.date || c.tone || c.announce || c.mention || c.shorter);
};

// From a past Outreach: apply only the requested changes, keep the rest as it was.
function fromOutreach(outreach, request) {
  const c = parseChanges(request);
  let html = outreach.html;
  let subject = outreach.subject;
  const changes = [];
  if (c.date) {
    outreach.dates.forEach((old) => {
      html = html.split(old).join(esc(c.date));
    });
    changes.push(`updated the date to **${c.date}**`);
  }
  if (c.tone) {
    html = html.replace(GREETING, greetingFor(c.tone)).replace(SIGNOFF, signoffFor(c.tone));
    changes.push(`made the tone more ${c.tone}`);
  }
  if (c.announce) {
    const title = subjectFrom(c.announce);
    subject = title;
    const when = c.date || outreach.dates[0];
    html = html.replace(/<h2>[\s\S]*?<\/h2>/, h2(title));
    // Intro: the new story, keeping the reference's date unless a new one was given
    html = html.replace(/(<\/p>\s*)(<p>)([\s\S]*?)(<\/p>)/, (m, a, b, _old, d) => `${a}${b}I wanted to share news that may fit your coverage: ${esc(cap(trimEnd(c.announce)))}, announced on <strong>${esc(when)}</strong>.${d}`);
    // The reference's detail blocks (figures, quote) belong to the old story → replace with details for the new one
    const details = [c.mention ? esc(cap(trimEnd(c.mention))) : null, gap('Add a key figure or fact about this announcement'), gap('Add who it affects and from when')].filter(Boolean);
    const detailBlock = `<h3>Key details</h3>\n<ul>\n${details.map((d) => `<li>${d}</li>`).join('\n')}\n</ul>`;
    html = html.replace(/(<h3>[\s\S]*?<\/h3>\s*)?(<table>[\s\S]*?<\/table>|<ul>[\s\S]*?<\/ul>)\s*(<blockquote>[\s\S]*?<\/blockquote>\s*)?/, `${detailBlock}\n`);
    html = html.replace(/<blockquote>[\s\S]*?<\/blockquote>\s*/g, '');
    // Closing ask: generic for the new story
    html = html.replace(/(<p>)(?!(?:Hi|Dear|Best|Kind|Thanks)\b)([^<]*?)(<\/p>)(\s*<p>(?:Best regards|Kind regards|Thanks),<\/p>)/, `$1Would this be of interest for a story? I can set up an interview or share more details under embargo.$3$4`);
    changes.push(`changed the announcement to **${title}** (headline, subject and intro) and swapped the old figures and quote for details to fill in`);
  }
  if (c.mention && !c.announce) {
    const extra = p(esc(cap(trimEnd(c.mention))) + '.');
    html = html.replace(/(<\/p>\s*<p>[\s\S]*?<\/p>)/, `$1\n${extra}`);
    changes.push(`added a line about **${trimEnd(c.mention)}**`);
  } else if (c.mention) {
    changes.push(`added **${trimEnd(c.mention)}** to the key details`);
  }
  if (c.shorter) {
    html = html
      .replace(/<h3>[\s\S]*?<\/h3>\s*(?=<(?:ul|table)>)/g, '')
      .replace(/<ul>[\s\S]*?<\/ul>\s*/g, '')
      .replace(/<blockquote>[\s\S]*?<\/blockquote>\s*/g, '')
      .replace(/<table>[\s\S]*?<\/table>\s*/g, '')
      .replace(/<h3>[\s\S]*?<\/h3>\s*/g, '')
      .replace(/<hr>\s*/g, '');
    if (c.announce && c.mention) html = html.replace(/(<p>Would this be of interest)/, `${p(esc(cap(trimEnd(c.mention))) + '.')}\n$1`);
    changes.push('made it shorter (kept the intro and the ask, dropped the detail blocks)');
  }
  if (!changes.length) changes.push(c.keep ? 'kept it exactly as it was' : "couldn't find a change to apply, so I kept the reference as it was");
  return { subject, html, changes };
}

// A Template named in the text ("use the Event Invitation template") is preselected
export const templateMentioned = (text) => TEMPLATES.find((t) => text.toLowerCase().includes(t.name.toLowerCase()) || text.toLowerCase().includes(t.name.split(' ')[0].toLowerCase() + ' template'))?.id || null;
const STOP = new Set(['media', 'alert', 'announcement', 'report', 'launch', 'with', 'the', 'and', 'for', 'new']);
export const outreachMentioned = (text) => {
  const t = text.toLowerCase();
  return (
    PAST_OUTREACH.find((o) =>
      o.name
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => !STOP.has(w) && (w.length >= 5 || /\d/.test(w)))
        .some((w) => t.includes(w)),
    )?.id || null
  );
};

/* ---------- intent ---------- */

export function detectIntent(text, hasFile) {
  const t = text.toLowerCase();
  if (/\b(past|previous|existing|earlier|last|old|prior)\b[^.]*\boutreach\b|\boutreach\b[^.]*\b(i|we) (sent|did)\b|\b(reuse|re-use|base(d)? (it )?on|from) (a |an |the |my |our )?(past |previous |existing |last )?outreach\b/.test(t)) return 'outreach';
  if (outreachMentioned(text) && /\b(start(ing)? (from|with)|based on|reuse|re-use|like|same as|from (my|our|the)|use (my|our|the)|copy|repeat|again|version of)\b/.test(t)) return 'outreach';
  if (/\btemplate\b/.test(t)) return 'template';
  if (hasFile) return 'document';
  if (t.replace(/\s+/g, ' ').trim().length < 15) return 'tooShort';
  return 'prompt';
}

/* ---------- conversation steps (what the panel shows while "working") ---------- */

export const stepsFor = (kind, name) =>
  ({
    prompt: ['Reading your request', 'Structuring the email', 'Writing the subject and body'],
    brief: ['Reading your brief', `Structuring the email as ${name}`, 'Writing the subject and body', 'Marking what only you can fill in'],
    briefBrand: ['Reading your brief', `Structuring the email as ${name}`, 'Writing the subject and body', 'Marking what only you can fill in', 'Adding the brand kit (header and footer)'],
    document: [`Reading ${name}`, 'Identifying headings, lists, tables and images', 'Matching the formatting to the editor', "Checking what can't be recreated"],
    documentEdit: ['Reading your request', 'Applying only that change'],
    template: ['Reading your content', `Matching it to ${name}`, 'Filling the Template', 'Keeping the brand header and footer'],
    templatePreview: [`Opening ${name}`, 'Rendering the Template'],
    outreach: [`Opening ${name}`, 'Applying your changes', 'Keeping everything else as it was'],
  })[kind];

/* ---------- public API ---------- */

export function generate({ kind, text = '', doc = null, templateId = null, outreachId = null, opts = {} }) {
  if (kind === 'document') {
    const r = fromDocument(doc);
    if (opts.prevHtml && text) {
      const e = editDocument(doc, opts.prevHtml, text);
      return {
        subject: r.subject,
        html: e.html,
        reply: e.changes.length
          ? `Done, I ${e.changes.join(', ')}. Everything else stays as in your document. Anything else?`
          : "I kept your document as it is. Right now I can remove a block (table, image, list, quote, links or headings), add a greeting or a sign-off, or update a date. For wording changes, you'll be able to select the paragraph in the editor and ask me from there.",
      };
    }
    return { ...r, reply: describeDocument(doc, opts.name || doc.title) };
  }
  if (kind === 'brief') {
    const b = { ...opts.brief, text };
    const r = fromBrief({ ...b, short: opts.length === 'short', tone: opts.tone });
    const typeLabel = OUTREACH_TYPES.find((t) => t.id === b.type)?.label.toLowerCase() || 'email';
    const got = [r.found.title && `the title (**${r.found.title}**)`, r.found.when && `the date (**${r.found.when}**)`, r.found.where && `the place (**${r.found.where}**)`, r.found.audience && `the audience (**${r.found.audience}**)`].filter(Boolean);
    const gaps = (r.html.match(/<em>\[/g) || []).length;
    return {
      ...r,
      reply: `Here's your ${typeLabel}, written ${b.lang === 'es' ? 'in Spanish' : 'in English'} and built around your goal${got.length ? `. From your brief I used ${got.join(', ')}` : ''}.${gaps ? ` ${gaps === 1 ? 'The part in [brackets] is something' : `The ${gaps} parts in [brackets] are things`} only you know: fill ${gaps === 1 ? 'it' : 'them'} in the editor or tell me and I'll add ${gaps === 1 ? 'it' : 'them'}.` : ''} Review the preview and apply it, or tell me what to change.`,
    };
  }
  if (kind === 'templatePreview') {
    const r = templatePreview(templateId);
    return {
      ...r,
      reply: `This is your **${r.template.name}** Template, as it lives in your account (brand header and footer included). You can apply it as is and fill it in the editor, or send me a **document** or **describe the content** and I'll fit it into this Template.`,
    };
  }
  if (kind === 'template') {
    const t = TEMPLATES.find((x) => x.id === templateId) || TEMPLATES[0];
    const r = fromTemplate(t.id, text, doc);
    return {
      ...r,
      reply: `I followed the **${t.name}** Template and placed your content in its matching parts${doc ? ` from ${doc.name}` : ''}. Anything I couldn't fill from your content is marked so you can complete it. Review the preview and apply it, or tell me what to change.`,
    };
  }
  if (kind === 'outreach') {
    const o = PAST_OUTREACH.find((x) => x.id === outreachId) || PAST_OUTREACH[0];
    const r = fromOutreach(o, text);
    return {
      ...r,
      reply: `Based on **${o.name}**, I ${r.changes.join(', ')}. Everything you didn't ask to change stays as in the reference. Review the preview and apply it, or tell me what else to change.`,
    };
  }
  const r = fromPrompt(text, opts);
  return {
    ...r,
    reply: `Here's a draft from your description. I used your own words for the intro${r.parts.sentences.length > 2 ? ' and key details' : ''}${r.parts.quote ? ', kept the quote' : ''}, and added a headline, a greeting and a closing ask. Review the preview and apply it, or tell me what to change.`,
  };
}

// Follow-up on an existing draft: "shorter", "more formal", or extra details to work in.
export function refineOptions(text, prev) {
  const t = text.toLowerCase();
  const opts = { ...prev.opts };
  const notes = [];
  if (/\b(shorter|brief|concise|trim|cut)\b/.test(t)) {
    opts.length = 'short';
    notes.push('made it shorter');
  }
  if (/\b(longer|more detail|expand)\b/.test(t)) {
    opts.length = 'long';
    notes.push('added the details');
  }
  const tone = toneOf(t);
  if (tone !== 'neutral') {
    opts.tone = tone;
    notes.push(`made the tone more ${tone}`);
  }
  return { opts, notes };
}

export const GREETING_MESSAGE = `Hi! I can draft this Outreach with you. Tell me how you'd like to start:
- **Upload a document** — attach a Word or PDF file and I'll turn it into a formatted email, keeping your wording.
- **Describe it** — what's the story, who it's for and the key points. I'll write the subject and body.
- **Use a Template** — say which Template to follow and I'll fill it with your content or document.
- **Reuse a past Outreach** — point me to one and tell me what should change.`;
