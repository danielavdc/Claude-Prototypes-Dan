/*
 * "Describe it" path: Mira asks a few contextual questions (kind of outreach, goal, details,
 * language), then builds a full email from the brief. Sample brand kit (fictional Acme Corp)
 * that can be added to the preview: logo header + styled footer with the unsubscribe link.
 */

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const low = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const trimEnd = (s) => s.replace(/[\s.,;:!?]+$/, '');

/* ---------- questions ---------- */

export const OUTREACH_TYPES = [
  { id: 'event', label: 'Event invitation', hint: 'Premiere, launch event, briefing, screening' },
  { id: 'announcement', label: 'Announcement / press release', hint: 'News you want covered' },
  { id: 'product', label: 'Product or launch pitch', hint: 'A new product, feature or release' },
  { id: 'interview', label: 'Interview or expert offer', hint: 'A spokesperson available to talk' },
  { id: 'partnership', label: 'Partnership or collaboration', hint: 'Co-marketing, sponsorships, joint projects' },
];

export const GOALS = [
  { id: 'coverage', label: 'Get coverage', hint: 'An article, review or mention' },
  { id: 'attendance', label: 'Secure attendance', hint: 'Get them to come' },
  { id: 'interviews', label: 'Land interviews', hint: 'Conversations with your spokesperson' },
  { id: 'relationship', label: 'Build the relationship', hint: 'Introduce yourself, keep them posted' },
];

export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Spanish (Español)' },
];

export const inferType = (text) => {
  const t = text.toLowerCase();
  if (/\b(premiere|invite|invitation|inviting|event|screening|briefing|webinar|conference|opening night|gala|estreno|invitar|evento|presentaci[oó]n)\b/.test(t)) return 'event';
  if (/\b(interview|spokesperson|expert|available to talk|entrevista|portavoz|experto)\b/.test(t)) return 'interview';
  if (/\b(partner|partnership|collaboration|collab|sponsor|alianza|colaboraci[oó]n)\b/.test(t)) return 'partnership';
  if (/\b(launch|launching|release|new (product|app|feature|version)|introducing|lanzamiento|lanzamos|nuevo producto)\b/.test(t)) return 'product';
  if (/\b(announce|announcing|announcement|press release|results|report|funding|raised|anunci|comunicado)\b/.test(t)) return 'announcement';
  return null;
};

export const inferGoal = (text, type) => {
  const t = text.toLowerCase();
  if (/\b(interview|entrevista)\b/.test(t)) return 'interviews';
  if (/\b(attend|come|join us|rsvp|asist|vengan)\b/.test(t) || type === 'event') return 'attendance';
  if (/\b(relationship|introduce|intro|conocer|presentarme)\b/.test(t)) return 'relationship';
  return 'coverage';
};

export const inferLang = (text) => {
  const hits = (text.toLowerCase().match(/\b(el|la|los|las|un|una|para|con|que|de|del|mi|nuevo|nueva|pel[ií]cula|evento|invitar|periodistas|sobre|quiero|escribir|lanzamiento|empresa|estreno)\b/g) || []).length;
  return hits >= 3 ? 'es' : 'en';
};

/* ---------- extraction from the description + details ---------- */

const MONTHS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';
export const findWhen = (text) =>
  text.match(
    new RegExp(
      `\\b(?:(?:${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?(?:\\s+at\\s+\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|h)?)?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+|de\\s+)?(?:${MONTHS})[a-z]*(?:,?\\s+(?:de\\s+)?\\d{4})?|(?:next|this|el pr[oó]ximo|este)\\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|semana|mes)|\\d{1,2}/\\d{1,2}/\\d{2,4})\\b`,
      'gi',
    ),
  ) || [];

export const findWhere = (text) => {
  const m = /\b(?:in|at|en)\s+((?:the\s+|el\s+|la\s+)?\p{Lu}[\p{L}\d'’-]+(?:\s+(?:de\s+|of\s+)?\p{Lu}[\p{L}\d'’-]+){0,4}(?:,?\s+(?:in|en)\s+\p{Lu}[\p{L}\d'’-]+(?:\s+\p{Lu}[\p{L}\d'’-]+)?)?)/u.exec(text);
  if (!m) return null;
  const place = m[1].replace(/\s+(?:on|with|for|and|that|where|con|para|y|que|donde)\b.*$/, '').trim();
  return /^(?:I|We|My|Our|The|Mi|Nuestro|El|La)$/i.test(place) ? null : place;
};

// "my new movie Doomsday" → { thing: 'movie', title: 'Doomsday' }; also quoted titles
export const findSubject = (text) => {
  const q = /["“]([^"”]{2,60})["”]/.exec(text);
  const m = /\b(movie|film|documentary|series|show|album|book|novel|game|app|product|platform|feature|collection|campaign|exhibition|festival|report|study|pel[ií]cula|documental|serie|libro|disco|producto|app|campa[ñn]a|informe|estudio)\s+(?:called\s+|titled\s+|named\s+|llamad[oa]\s+|titulad[oa]\s+)?((?:[A-Z][\w'’:!?-]*)(?:\s+(?:[A-Z][\w'’:!?-]*|of|the|and|de|la|el|y)){0,5})/.exec(text);
  const title = q?.[1] || m?.[2] || null;
  return { thing: m?.[1]?.toLowerCase() || null, title: title && !/^(I|We|My|Our|Mi)$/.test(title) ? title.replace(/\s+(of|the|and|de|la|el|y)$/, '') : null };
};

export const findAudience = (text) => {
  const m = /\b((?:[a-z-]+\s+){0,2}(?:journalists?|reporters?|editors?|critics?|bloggers?|influencers?|media|press|analysts?|periodistas|reporteros|editores|cr[ií]ticos|medios|prensa|analistas))\b(?!\s+(?:kit|release|materials|pack|office|contact|room))((?:\s+(?:de|del|de la)\s+[a-záéíóúñ]+)?)/i.exec(text);
  if (!m) return null;
  // keep only descriptive words before the noun ("film critics", "tech journalists"), not verbs, articles or names
  const words = m[1].trim().split(/\s+/);
  const noun = words.pop();
  const mods = words.filter((w) => /^[a-z-]+$/.test(w) && !/(?:ing|ed)$/i.test(w) && !/^(?:to|the|a|an|my|our|for|with|at|los|las|para|con|y|de)$/.test(w));
  return [...mods, noun].join(' ') + (m[2] || '');
};

export const findCompany = (text) => /\b([A-Z][\w&.-]+(?:\s+[A-Z][\w&.-]+){0,2})\s+(?:is|are|has|have|announces?|launches?|presents?|invites?|opens?|anuncia|lanza|presenta|invita)\b/.exec(text)?.[1] || null;

// The description without the "I want to write a pitch about…" wrapper
export const gistOf = (text) =>
  trimEnd(
    text
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:hi|hello|hola|mira|hey)[,!.\s]+/i, '')
      .replace(/^(?:i want to|i need to|i'd like to|i would like to|help me|can you|could you|please|quiero|necesito|me gustar[ií]a|ay[uú]dame a|puedes|podr[ií]as|por favor)\s+/i, '')
      .replace(/^(?:write|draft|create|make|prepare|send|do|escribir|redactar|crear|hacer|preparar|enviar)\s+(?:me\s+|up\s+)?(?:a |an |the |un |una |el |la )?(?:pitch|email|e-mail|outreach|message|press release|invitation|note|correo|mensaje|comunicado|invitaci[oó]n|texto)?\s*(?:about|for|on|to|that|sobre|para|de|que)?\s*/i, '')
      .replace(/^(?:that|how|the fact that|que)\s+/i, ''),
  );

/* ---------- strings (EN / ES) ---------- */

const S = {
  en: {
    hi: 'Hi {{first_name}},',
    invited: (what) => `You're invited: ${what}`,
    premiereOf: (t) => `the premiere of ${t}`,
    launchOf: (t) => `the launch of ${t}`,
    theEvent: 'the event',
    introducing: (t) => `Introducing ${t}`,
    announce: (c, g) => `${c || 'We'} announce${c ? 's' : ''} ${g}`,
    interviewOpp: (g) => `Interview opportunity: ${g}`,
    partnership: (g) => `Partnership announcement: ${g}`,
    reachingOut: `I'm reaching out because I think this fits your coverage at {{outlet}}:`,
    loveToHave: `We'd love to have you with us.`,
    details: 'Event details',
    what: 'What',
    when: 'When',
    where: 'Where',
    rsvp: 'RSVP',
    addDate: 'Add the date and time',
    addVenue: 'Add the venue or link',
    addRsvp: 'Add the RSVP deadline or link',
    expect: 'What to expect',
    firstLook: (t) => `A first look at ${t}`,
    qa: 'Q&A with [add the spokesperson or director]',
    photoOps: 'Interviews and photo opportunities on request',
    keyFacts: 'Key facts',
    highlights: 'Highlights',
    talkingPoints: 'Talking points',
    whyMatters: 'Why it matters for your readers',
    aimed: (a) => `This is aimed at ${a}.`,
    angle: 'Add the angle: what changes for readers, and why now',
    quoteGap: 'Add a short quote from your spokesperson',
    aboutUs: (c) => `About ${c || 'us'}`,
    boilerplate: 'Add a two-line boilerplate: what you do and who you serve',
    available: 'Availability',
    availGap: 'Add the dates and formats available (call, video, in person)',
    cta: {
      coverage: 'Would you like to cover it? I can share the press kit, images and interview slots, under embargo if useful.',
      attendance: "Can I count you in? Reply to this email and I'll add you to the guest list.",
      interviews: 'Would you be interested in an interview? I can set it up at a time that works for you.',
      relationship: "I'd love to keep you posted on what's coming. Happy to set up a quick intro call whenever suits you.",
    },
    ps: 'P.S. Press materials and high-resolution images are available on request.',
    bye: 'Best regards,',
    sentTo: 'This email was sent to {{recipient_email}}',
    unsub: 'Unsubscribe',
    prefs: 'Update preferences',
  },
  es: {
    hi: 'Hola {{first_name}}:',
    invited: (what) => `Te invitamos a ${what}`,
    premiereOf: (t) => `el estreno de ${t}`,
    launchOf: (t) => `el lanzamiento de ${t}`,
    theEvent: 'nuestro evento',
    introducing: (t) => `Presentamos ${t}`,
    announce: (c, g) => `${c || 'Anunciamos'}${c ? ' anuncia' : ''} ${g}`,
    interviewOpp: (g) => `Oportunidad de entrevista: ${g}`,
    partnership: (g) => `Anuncio de alianza: ${g}`,
    reachingOut: 'Te escribo porque creo que encaja con tu cobertura en {{outlet}}:',
    loveToHave: 'Nos encantaría contar contigo.',
    details: 'Detalles del evento',
    what: 'Qué',
    when: 'Cuándo',
    where: 'Dónde',
    rsvp: 'Confirmación',
    addDate: 'Añade la fecha y la hora',
    addVenue: 'Añade el lugar o el enlace',
    addRsvp: 'Añade la fecha límite o el enlace para confirmar',
    expect: 'Qué puedes esperar',
    firstLook: (t) => `Un primer vistazo a ${t}`,
    qa: 'Sesión de preguntas con [añade el portavoz o director]',
    photoOps: 'Entrevistas y fotos bajo petición',
    keyFacts: 'Datos clave',
    highlights: 'Lo más destacado',
    talkingPoints: 'Temas de conversación',
    whyMatters: 'Por qué importa a tus lectores',
    aimed: (a) => `Está pensado para ${a}.`,
    angle: 'Añade el ángulo: qué cambia para los lectores y por qué ahora',
    quoteGap: 'Añade una cita breve de tu portavoz',
    aboutUs: (c) => `Sobre ${c || 'nosotros'}`,
    boilerplate: 'Añade dos líneas de presentación: qué hacéis y para quién',
    available: 'Disponibilidad',
    availGap: 'Añade fechas y formatos disponibles (llamada, vídeo, presencial)',
    cta: {
      coverage: '¿Te interesaría cubrirlo? Puedo enviarte el dosier de prensa, imágenes y huecos para entrevistas, bajo embargo si lo prefieres.',
      attendance: '¿Cuento contigo? Responde a este correo y te añado a la lista de invitados.',
      interviews: '¿Te interesaría una entrevista? La organizo en el horario que mejor te venga.',
      relationship: 'Me encantaría mantenerte al tanto de lo que viene. Si te apetece, organizamos una breve llamada de presentación.',
    },
    ps: 'P. D. Los materiales de prensa y las imágenes en alta resolución están disponibles bajo petición.',
    bye: 'Un saludo,',
    sentTo: 'Este correo se envió a {{recipient_email}}',
    unsub: 'Darse de baja',
    prefs: 'Actualizar preferencias',
  },
};

/* ---------- blocks ---------- */

const h2 = (t) => `<h2>${t}</h2>`;
const h3 = (t) => `<h3>${t}</h3>`;
const p = (t) => `<p>${t}</p>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const gap = (t) => `<em>[${esc(t)}]</em>`;
const table = (rows) => `<table><tbody>${rows.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${v}</td></tr>`).join('')}</tbody></table>`;
const sentences = (t) =>
  t
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

/* ---------- the email ---------- */

// brief: { text, type, goal, details, lang }
export function fromBrief({ text, type = 'announcement', goal = 'coverage', details = '', lang = 'en', short = false, tone = null }) {
  const L = S[lang] || S.en;
  const all = `${text} ${details}`;
  const gist = gistOf(text);
  const subj = findSubject(all);
  const when = findWhen(all)[0] || null;
  const where = findWhere(details) || findWhere(text);
  const audience = findAudience(details) || findAudience(text);
  const company = findCompany(all);
  // Sentences from the details that say more than the date / place / audience already placed in the table
  const extra = sentences(details).filter((s) => {
    let rest = s;
    [when, where, audience].filter(Boolean).forEach((x) => {
      rest = rest.replace(x, '');
    });
    rest = rest.replace(/\b(it is|it's|it takes place|it will be|aimed at|for|on|at|in|the|es el|será|está dirigido a|tendrá lugar)\b/gi, '').replace(/[^\w]+/g, ' ').trim();
    return rest.split(' ').filter(Boolean).length >= 4;
  });
  const thingName = subj.title ? esc(subj.title) : null;

  let headline;
  const isPremiere = /\b(premiere|estreno)\b/i.test(all);
  if (type === 'event') {
    const what = thingName ? (isPremiere ? L.premiereOf(thingName) : L.launchOf(thingName)) : L.theEvent;
    headline = L.invited(what);
  } else if (type === 'product') headline = L.introducing(thingName || low(gist));
  else if (type === 'interview') headline = L.interviewOpp(thingName || low(gist));
  else if (type === 'partnership') headline = L.partnership(thingName || low(gist));
  else headline = L.announce(company && esc(company), thingName && !company ? thingName : low(gist));
  headline = cap(headline);

  const hi = tone === 'formal' ? (lang === 'es' ? 'Estimado/a {{first_name}}:' : 'Dear {{first_name}},') : L.hi;
  const bye = tone === 'formal' ? (lang === 'es' ? 'Atentamente,' : 'Kind regards,') : L.bye;
  const blocks = [h2(headline), p(hi)];
  blocks.push(p(`${L.reachingOut} ${esc(low(gist))}.${type === 'event' ? ` ${L.loveToHave}` : ''}`));

  if (type === 'event') {
    blocks.push(h3(L.details));
    blocks.push(
      table([
        [L.what, thingName ? (isPremiere ? cap(L.premiereOf(thingName)) : cap(L.launchOf(thingName))) : esc(cap(gist))],
        [L.when, when ? esc(when) : gap(L.addDate)],
        [L.where, where ? esc(where) : gap(L.addVenue)],
        [L.rsvp, gap(L.addRsvp)],
      ]),
    );
    blocks.push(h3(L.expect));
    const defaults = [L.firstLook(thingName || low(gist)), !/\b(q&a|q & a|preguntas|panel|talk|charla)\b/i.test(details) && L.qa.replace(/\[(.*?)\]/, (_, g) => gap(g)), L.photoOps].filter(Boolean);
    blocks.push(ul([...extra.map((s) => esc(trimEnd(s))), ...defaults].slice(0, Math.max(3, extra.length))));
  } else if (type === 'announcement') {
    blocks.push(h3(L.keyFacts));
    blocks.push(
      table([
        [L.what, thingName || esc(cap(gist))],
        [L.when, when ? esc(when) : gap(L.addDate)],
        ...(where ? [[L.where, esc(where)]] : []),
      ]),
    );
    if (extra.length) blocks.push(h3(L.highlights), ul(extra.map((s) => esc(trimEnd(s)))));
    blocks.push(`<blockquote>${gap(L.quoteGap)}</blockquote>`);
  } else if (type === 'product') {
    blocks.push(h3(L.highlights));
    blocks.push(ul(extra.length ? extra.map((s) => esc(trimEnd(s))) : [gap(lang === 'es' ? 'Añade la primera ventaja para el usuario' : 'Add the first benefit for users'), gap(lang === 'es' ? 'Añade qué lo hace diferente' : "Add what's different about it"), when ? esc(when) : gap(lang === 'es' ? 'Añade disponibilidad y precio' : 'Add availability and pricing')]));
  } else if (type === 'interview') {
    blocks.push(h3(L.talkingPoints));
    blocks.push(ul(extra.length ? extra.map((s) => esc(trimEnd(s))) : [gap(lang === 'es' ? 'Añade el primer tema' : 'Add the first topic'), gap(lang === 'es' ? 'Añade el segundo tema' : 'Add the second topic')]));
    blocks.push(h3(L.available), p(when ? esc(when) : gap(L.availGap)));
  } else if (type === 'partnership') {
    blocks.push(h3(L.keyFacts));
    blocks.push(table([[L.what, esc(cap(gist))], [L.when, when ? esc(when) : gap(L.addDate)]]));
    if (extra.length) blocks.push(h3(L.highlights), ul(extra.map((s) => esc(trimEnd(s)))));
  }

  if (!short) {
    blocks.push(h3(L.whyMatters));
    blocks.push(p(`${audience ? `${L.aimed(esc(audience))} ` : ''}${gap(L.angle)}`));
    if (type === 'announcement' || type === 'partnership') blocks.push(h3(L.aboutUs(company && esc(company))), p(gap(L.boilerplate)));
  }
  blocks.push(p(L.cta[goal] || L.cta.coverage));
  blocks.push(p(bye));
  if (!short) blocks.push(p(`<em>${L.ps}</em>`));

  const subject = headline.replace(/<[^>]+>/g, '');
  return { subject, html: blocks.join('\n'), found: { title: subj.title, when, where, audience, company } };
}

/* ---------- sample brand kit (fictional) ---------- */

const svg = (s) => `data:image/svg+xml;utf8,${encodeURIComponent(s.replace(/\s*\n\s*/g, ' ').trim())}`;

export const BRAND_KIT = {
  company: 'Acme Corp',
  font: 'Georgia, serif',
  color: '#5b2d86',
  bg: '#f4eff9',
  address: 'Acme Corp, 500 Market Street, San Francisco, CA 94105, United States',
  assets: [
    { id: 'logo', label: 'Logo', hint: 'Acme Corp wordmark (SVG)' },
    { id: 'header', label: 'Email header', hint: 'Purple banner with logo and tagline, full width' },
    { id: 'footer', label: 'Unsubscribe link style', hint: 'Georgia 12px, brand purple, centred' },
  ],
  header: svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="200" viewBox="0 0 1200 200">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b1660"/><stop offset="0.55" stop-color="#5b2d86"/><stop offset="1" stop-color="#9b4ea3"/></linearGradient>
        <linearGradient id="glow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.22"/></linearGradient>
        <linearGradient id="accent" x1="0" x2="1"><stop offset="0" stop-color="#2bbbad"/><stop offset="1" stop-color="#8fe3da"/></linearGradient>
        <clipPath id="r"><rect width="1200" height="200" rx="16"/></clipPath>
      </defs>
      <g clip-path="url(#r)">
        <rect width="1200" height="200" fill="url(#bg)"/>
        <circle cx="1040" cy="20" r="200" fill="url(#glow)"/>
        <circle cx="1180" cy="200" r="110" fill="#ffffff" opacity="0.07"/>
        <circle cx="860" cy="-60" r="140" fill="#ffffff" opacity="0.05"/>
        <path d="M0 158 C 280 118, 600 200, 1200 140 L1200 200 L0 200 Z" fill="#ffffff" opacity="0.06"/>
        <rect x="0" y="194" width="1200" height="6" fill="url(#accent)"/>
      </g>
      <rect x="64" y="56" width="88" height="88" rx="22" fill="#ffffff"/>
      <path d="M86 123 L108 76 L130 123 L118.5 123 L108 99.5 L97.5 123 Z" fill="#5b2d86"/>
      <rect x="98" y="112" width="20" height="5.5" rx="2.75" fill="#2bbbad"/>
      <text x="178" y="104" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="44" font-weight="700" fill="#ffffff" letter-spacing="-0.8">Acme Corp</text>
      <text x="180" y="136" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="17" font-weight="600" fill="#e9dcf3" letter-spacing="3.4">PRESS &amp; MEDIA RELATIONS</text>
      <g transform="translate(980 79)">
        <rect width="150" height="42" rx="21" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.5"/>
        <circle cx="26" cy="21" r="6" fill="#2bbbad"/>
        <text x="44" y="26.5" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="15" font-weight="600" fill="#ffffff" letter-spacing="0.9">NEWSROOM</text>
      </g>
    </svg>`,
  ),
  logo: svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="36" viewBox="0 0 150 36">
      <rect x="0" y="0" width="36" height="36" rx="9" fill="#5b2d86"/>
      <path d="M9 28 L18 8 L27 28 L22.2 28 L18 18.2 L13.8 28 Z" fill="#ffffff"/>
      <rect x="14" y="23.5" width="8" height="2.4" rx="1.2" fill="#2bbbad"/>
      <text x="46" y="24" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="17" font-weight="700" fill="#5b2d86" letter-spacing="-0.3">Acme Corp</text>
    </svg>`,
  ),
};

// Adds the brand header on top and the styled footer (with the unsubscribe link) at the end.
export function withBrandKit(html, lang = 'en') {
  const L = S[lang] || S.en;
  const k = BRAND_KIT;
  const line = (inner) => `<p style="text-align: center"><span style="font-family: ${k.font}; font-size: 12px; color: ${k.color}">${inner}</span></p>`;
  // Full available width by default (6:1 banner); the user can shrink it in the editor afterwards
  const header = `<p><img src="${k.header}" alt="${k.company}" style="width: 100%; height: auto"></p>`;
  const footer = [
    '<hr>',
    `<p style="text-align: center"><img src="${k.logo}" alt="${k.company}" width="150" height="36"></p>`,
    line(L.sentTo),
    line(esc(k.address)),
    line(`<u><a href="https://example.com/unsubscribe">${L.unsub}</a></u> · <u><a href="https://example.com/preferences">${L.prefs}</a></u>`),
  ].join('\n');
  return `${header}\n${html}\n${footer}`;
}

export const stripBrandKit = (html) => html.replace(/^<p><img src="data:image\/svg\+xml[^]*?<\/p>\n/, '').replace(/\n<hr>\n<p style="text-align: center"><img src="data:image\/svg\+xml[^]*$/, '');
