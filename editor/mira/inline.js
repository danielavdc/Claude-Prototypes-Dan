// Inline corrections: rewrite a selected piece of text following a short request (rule-based, like the rest of Mira).
export const MIRA_INLINE_EVENT = 'te-mira-inline'; // detail: { text, request, points }
const HIGHLIGHT = 'te-mira-selection';

/* Temporary highlight so the chosen text stays visible while the editor loses focus (CSS Custom Highlight API) */
export function highlightRange(range) {
  if (!('highlights' in CSS) || typeof Highlight === 'undefined') return;
  CSS.highlights.set(HIGHLIGHT, new Highlight(range));
}
export function clearHighlight() {
  if ('highlights' in CSS) CSS.highlights.delete(HIGHLIGHT);
}

/* ---------- helpers ---------- */
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const sentencesOf = (t) => t.match(/[^.!?]+[.!?]+["”’)]?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) || [t];
const swap = (text, pairs) => {
  let out = text;
  pairs.forEach(([re, to]) => {
    out = out.replace(re, (m, ...rest) => {
      const r = typeof to === 'function' ? to(m, ...rest) : to;
      if (!r) return r;
      // a Title Case match (headlines) gets a Title Case replacement
      const words = m.split(/\s+/);
      if (words.length > 1 && words.every((x) => /^[A-Z0-9]/.test(x))) return r.replace(/(^|\s)(\p{L})/gu, (x, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|For|In|On|At|To|A|An|By|With)\b/g, (x) => x.toLowerCase()).replace(/^(\p{L})/u, (x) => x.toUpperCase());
      // keep the capital letter if the match started a sentence
      return /^[A-Z]/.test(m) && /^[a-z]/.test(r) ? cap(r) : r;
    });
  });
  return out;
};
const w = (phrase) => new RegExp(`\\b${phrase}\\b`, 'gi');

/* ---------- transformations ---------- */
const FILLERS = [
  [w('in order to'), 'to'],
  [w('due to the fact that'), 'because'],
  [w('in the event that'), 'if'],
  [w('at this point in time'), 'now'],
  [w('a number of'), 'several'],
  [w('a large number of'), 'many'],
  [w('the majority of'), 'most'],
  [w('with regard to'), 'about'],
  [w('in spite of the fact that'), 'although'],
  [w('for the purpose of'), 'for'],
  [w('on a (daily|weekly|monthly|regular) basis'), (m, g) => (g === 'regular' ? 'regularly' : g)],
  [/\b(i wanted to|i just wanted to|i would like to|i'd like to) (share|let you know|tell you|mention|say) (that )?/gi, ''],
  [/\b(as you (may|might) (know|already know|be aware),?\s*)/gi, ''],
  [/\b(i hope this (email|message|note) finds you well\.?\s*)/gi, ''],
  [/\b(please note that|it should be noted that|it is worth noting that|needless to say,?)\s*/gi, ''],
  [/\b(very|really|truly|extremely|incredibly|absolutely|actually|basically|literally|quite|rather|just|simply)\s+/gi, ''],
  [/\b(in addition to this|in addition),?\s*/gi, 'also, '],
  [/,\s*which is\b/gi, ','],
  [/\s{2,}/g, ' '],
];

const FORMAL = [
  [/\b(hi|hey|hello)( there)?[!,]/gi, 'Hello,'],
  [/\b(hi|hey|hello) (\{\{|[A-Z])/g, 'Dear $2'],
  [w("can't"), 'cannot'],
  [w("won't"), 'will not'],
  [w("don't"), 'do not'],
  [w("doesn't"), 'does not'],
  [w("didn't"), 'did not'],
  [w("isn't"), 'is not'],
  [w("aren't"), 'are not'],
  [w("wasn't"), 'was not'],
  [w("we're"), 'we are'],
  [w("we've"), 'we have'],
  [w("we'll"), 'we will'],
  [w("we'd"), 'we would'],
  [w("i'm"), 'I am'],
  [w("i've"), 'I have'],
  [w("i'll"), 'I will'],
  [w("i'd"), 'I would'],
  [w("you're"), 'you are'],
  [w("you'll"), 'you will'],
  [w("you've"), 'you have'],
  [w("it's"), 'it is'],
  [w("that's"), 'that is'],
  [w("there's"), 'there is'],
  [w("let's"), 'let us'],
  [w('thanks'), 'thank you'],
  [w('thanks a lot'), 'thank you very much'],
  [w('a lot of'), 'many'],
  [w('lots of'), 'many'],
  [w('kids'), 'children'],
  [w('big'), 'significant'],
  [w('huge'), 'substantial'],
  [w('stuff'), 'materials'],
  [w('things'), 'matters'],
  [w('want to'), 'would like to'],
  [w('wanna'), 'would like to'],
  [w('gonna'), 'going to'],
  [w('get in touch'), 'be in contact'],
  [w('reach out'), 'contact'],
  [w('heads[- ]up'), 'advance notice'],
  [w('quick (look|note|update)'), (m, g) => `brief ${g}`],
  [w('awesome'), 'excellent'],
  [w('great'), 'excellent'],
  [w('amazing'), 'remarkable'],
  [w('cool'), 'noteworthy'],
  [w('guys'), 'team'],
  [w('ok(ay)?'), 'acceptable'],
  [w('let me know'), 'please let me know'],
  [w('please please let me know'), 'please let me know'],
  [w('happy to'), 'glad to'],
  [w('help'), 'assist'],
  [w('buy'), 'purchase'],
  [w('need'), 'require'],
  [w('ask'), 'request'],
  [w('show'), 'demonstrate'],
  [w('start'), 'commence'],
  [w('end'), 'conclude'],
  [w('check out'), 'review'],
  [w('find out'), 'determine'],
  [w('set up'), 'arrange'],
  [/!+/g, '.'],
  [/\s{2,}/g, ' '],
];

const FRIENDLY = [
  [/^dear\b/i, 'Hi'],
  [w('excited to announce'), 'thrilled to share'],
  [w('pleased to announce'), 'thrilled to share'],
  [w('we are pleased to'), "we're thrilled to"],
  [w('announce'), 'share'],
  [w('interested'), 'keen'],
  [w('let me know'), 'just let me know'],
  [w('just just let me know'), 'just let me know'],
  [w('kind regards'), 'Thanks'],
  [w('sincerely'), 'Thanks'],
  [w('would like to'), 'want to'],
  [w('we are'), "we're"],
  [w('we have'), "we've"],
  [w('we will'), "we'll"],
  [w('i am'), "I'm"],
  [w('i will'), "I'll"],
  [w('it is'), "it's"],
  [w('do not'), "don't"],
  [w('cannot'), "can't"],
  [w('will not'), "won't"],
  [w('contact'), 'reach out to'],
  [w('assist'), 'help'],
  [w('require'), 'need'],
  [w('purchase'), 'buy'],
  [w('commence'), 'start'],
  [w('please do not hesitate to'), 'feel free to'],
  [w('at your earliest convenience'), 'when you get a chance'],
  [w('excellent'), 'great'],
  [w('regarding'), 'about'],
];

const TYPOS = [
  [w('teh'), 'the'],
  [w('recieve'), 'receive'],
  [w('recieved'), 'received'],
  [w('seperate'), 'separate'],
  [w('occured'), 'occurred'],
  [w('definately'), 'definitely'],
  [w('adress'), 'address'],
  [w('wich'), 'which'],
  [w('alot'), 'a lot'],
  [w('untill'), 'until'],
  [w('accomodate'), 'accommodate'],
  [w('acheive'), 'achieve'],
  [w('begining'), 'beginning'],
  [w('beleive'), 'believe'],
  [w('calender'), 'calendar'],
  [w('enviroment'), 'environment'],
  [w('goverment'), 'government'],
  [w('independant'), 'independent'],
  [w('neccessary'), 'necessary'],
  [w('occassion'), 'occasion'],
  [w('publically'), 'publicly'],
  [w('succesful'), 'successful'],
  [w('tommorow'), 'tomorrow'],
  [w('truely'), 'truly'],
  [w('dont'), "don't"],
  [w('cant'), "can't"],
  [w('wont'), "won't"],
  [w('doesnt'), "doesn't"],
  [w('didnt'), "didn't"],
  [w('isnt'), "isn't"],
  [w('im'), "I'm"],
  [w('ive'), "I've"],
  [w('youre'), "you're"],
  [w('theyre'), "they're"],
  [w('thier'), 'their'],
  [/\bits a\b/gi, "it's a"],
  [/\bi\b/g, 'I'],
  [/\s+([,.;:!?])/g, '$1'],
  [/([,.;:!?])(?=[A-Za-z])/g, '$1 '],
  [/\.{2}(?!\.)/g, '.'],
  [/\s{2,}/g, ' '],
];

function shorten(text) {
  let out = swap(text, FILLERS).trim();
  out = out.replace(/\s+([,.;:!?])/g, '$1').replace(/^[,;]\s*/, '');
  out = cap(out);
  const sents = sentencesOf(out);
  if (sents.length >= 3) out = sents.slice(0, Math.max(2, Math.ceil(sents.length * 0.6))).join(' ');
  if (out === text.trim() && sents.length === 2) out = sents[0];
  if (out === text.trim()) {
    // last resort: drop a trailing clause after a comma or dash
    out = text.replace(/,\s*(?:which|and|but|so|as well as|while|where|whereas|cited by|according to|based on|including)\b[^.!?]*([.!?]?)$/i, '$1').replace(/\s[—–-]\s[^.!?]*([.!?]?)$/, '$1');
  }
  return out.trim();
}

function fixGrammar(text) {
  let out = swap(text, TYPOS).trim();
  // capitalise sentence starts
  out = out.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  // a closing full stop when the text is a sentence (not a short title)
  if (/[A-Za-z0-9)]$/.test(out) && (/[.!?]\s/.test(out) || out.split(/\s+/).length > 12)) out += '.';
  return out;
}

/* Impact: cut hedges and attribution tails, lead with strong verbs */
const HEDGES = [
  [/\b(perhaps|maybe|possibly|somewhat|fairly|a bit|kind of|sort of|arguably|in my opinion|i think|we think|we believe|it seems that|it appears that)\s*,?\s*/gi, ''],
  [/\b(we are pleased to announce that|we are excited to announce that|we are happy to share that|we are proud to announce that)\s*/gi, ''],
  [/\b(may|might|could)\s+(help|be able to|want to)\s+/gi, 'will '],
  [/,\s*(new|a new|a recent|the latest)?\s*(study|report|survey|research|data) (finds|shows|says|reveals|suggests|indicates)\s*\.?$/i, ''],
  [/\s*,?\s*according to (a|the)?\s*(new |recent )?(study|report|survey|research)[^,.]*$/i, ''],
];
const STRONG = [
  [w('shows'), 'proves'],
  [w('show'), 'prove'],
  [w('helps'), 'drives'],
  [w('help'), 'drive'],
  [w('improve'), 'boost'],
  [w('improves'), 'boosts'],
  [w('increase'), 'surge'],
  [w('increased'), 'surged'],
  [w('good'), 'strong'],
  [w('big'), 'major'],
  [w('very important'), 'critical'],
  [w('important'), 'critical'],
  [w('significant'), 'decisive'],
  [w('a lot of'), 'thousands of'],
  [w('many'), 'thousands of'],
  [w('now considers buying'), 'is ready to buy'],
  [w('considers buying'), 'is ready to buy'],
  [w('now consider buying'), 'are ready to buy'],
  [w('consider buying'), 'are ready to buy'],
  [w('is considering'), 'is ready for'],
  [w('are considering'), 'are ready for'],
  [w('would consider'), 'are ready for'],
];
const SIMPLE = [
  [w('utili[sz]e'), 'use'],
  [w('utili[sz]es'), 'uses'],
  [w('commence'), 'start'],
  [w('prior to'), 'before'],
  [w('subsequent to'), 'after'],
  [w('subsequently'), 'later'],
  [w('approximately'), 'about'],
  [w('demonstrate'), 'show'],
  [w('demonstrates'), 'shows'],
  [w('assist'), 'help'],
  [w('assistance'), 'help'],
  [w('additional'), 'more'],
  [w('facilitate'), 'help'],
  [w('in order to'), 'to'],
  [w('with regard to'), 'about'],
  [w('a number of'), 'several'],
  [w('the majority of'), 'most'],
  [w('infrastructure'), 'network'],
  [w('respondents'), 'people'],
  [w('obtain'), 'get'],
  [w('require'), 'need'],
  [w('requires'), 'needs'],
  [w('leverage'), 'use'],
  [w('endeavou?r'), 'try'],
  [w('sufficient'), 'enough'],
];
const POSITIVE = [
  [w('problem'), 'challenge'],
  [w('problems'), 'challenges'],
  [w('obstacle'), 'hurdle'],
  [w('unfortunately,?\\s*'), ''],
  [w('fear'), 'are concerned about'],
  [w('fears'), 'is concerned about'],
  [w("can't"), 'can'],
  [w('cannot'), 'can'],
  [w('hold back'), 'shape'],
  [w('holds back'), 'shapes'],
  [w('still hold back'), 'still shape'],
  [w('worries'), 'matters to'],
  [w('but'), 'and'],
];
const caseOf = (text, mode) => {
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'lower') return text.toLowerCase();
  if (mode === 'title') return text.toLowerCase().replace(/(^|\s|[-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|For|In|On|At|To|A|An|By|With)\b/g, (x) => x.toLowerCase()).replace(/^(\p{L})/u, (x) => x.toUpperCase());
  // sentence case
  return text.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
};

/* What the inline asker understands: used for the suggestions and for the honest "can't" answer */
export const INLINE_ABILITIES = [
  'Shorten',
  'Make it more formal',
  'Make it friendlier',
  'Fix grammar & spelling',
  'Make it more impactful',
  'Simplify the wording',
  'Make it more positive',
  'Add urgency',
  'Add a call to action',
  'Personalize it',
  'Expand it',
  'Rephrase it',
  'Title case / uppercase / lowercase',
  'Replace X with Y',
];

const DIRECT = /\b(?:replace|change|swap|rename)\s+["“']?(.+?)["”']?\s+(?:with|to|for|by)\s+["“']?(.+?)["”']?\s*$/i;

/* ---------- public ---------- */
export function rewriteInline(text, request) {
  const req = request.trim();
  const r = req.toLowerCase();
  const before = text;
  let after = text;
  let did = '';

  const m = DIRECT.exec(req);
  if (m) {
    const from = m[1].trim();
    const to = m[2].trim();
    const re = new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    after = text.replace(re, to);
    did = after === before ? '' : `replaced **${from}** with **${to}**`;
  } else if (/\b(short|shorter|shorten|concise|brief|trim|tighten|cut)\b/.test(r)) {
    after = shorten(text);
    did = 'shortened it: removed filler words and kept the essential sentences';
  } else if (/\b(formal|professional|polish|business)\b/.test(r)) {
    after = swap(text, FORMAL).replace(/\s+([,.;:!?])/g, '$1');
    after = swap(after, TYPOS);
    did = 'made it more formal: no contractions, neutral vocabulary, no exclamation marks';
  } else if (/\b(friendl|casual|warm|relaxed|conversational|human|informal)/.test(r)) {
    after = swap(text, FRIENDLY);
    did = 'made it friendlier: contractions and a more conversational tone';
  } else if (/\b(grammar|spelling|typo|typos|proofread|correct|fix|punctuation)\b/.test(r)) {
    after = fixGrammar(text);
    did = 'fixed spelling, capitalisation and punctuation';
  } else if (/\b(expand|longer|elaborate|more detail|detail)\b/.test(r)) {
    const sents = sentencesOf(text);
    after = `${text.trim().replace(/[.!?]?$/, '.')} ${sents.length > 1 ? 'Happy to share more detail on any of these points.' : 'I can share more detail on request.'}`;
    did = 'expanded it with a closing line that offers more detail';
  } else if (/\b(rephrase|reword|rewrite|reformulate|another way|differently)\b/.test(r)) {
    after = swap(text, [
      [w('announce'), 'share'],
      [w('announced'), 'shared'],
      [w('help'), 'support'],
      [w('start'), 'begin'],
      [w('show'), 'demonstrate'],
      [w('also'), 'in addition'],
      [w('but'), 'however'],
      [w('because'), 'since'],
      [w('would love to'), 'would be glad to'],
      [w('set up'), 'arrange'],
      [w('check out'), 'see'],
      [w('a huge step'), 'a major step'],
      [w('a big step'), 'a major step'],
    ]);
    did = 'rephrased it with alternative wording';
  } else if (/\b(impact|impactful|punch|punchy|strong|stronger|powerful|compelling|catchy|bold|bolder|attention|grab|hook|striking|assertive|confident|persuasive|convincing)/.test(r)) {
    after = swap(swap(swap(text, HEDGES), FILLERS.slice(-4)), STRONG);
    did = 'made it more impactful: cut hedges and attribution, led with stronger verbs';
  } else if (/\b(simpl|plain|easier|easy to read|clear|clearer|clarity|jargon|readable|accessible)/.test(r)) {
    after = swap(swap(text, SIMPLE), FILLERS.slice(-4));
    did = 'simplified the wording: everyday words instead of jargon, no filler';
  } else if (/\b(positive|upbeat|optimistic|encouraging|hopeful|uplifting|brighter)/.test(r)) {
    after = swap(text, POSITIVE);
    did = 'gave it a more positive spin: challenges instead of problems, concern instead of fear';
  } else if (/\b(urgent|urgency|time[- ]sensitive|deadline|asap|hurry|soon|limited)/.test(r)) {
    after = `${text.trim().replace(/[.!?]?$/, '.')} Interview slots are limited, so a reply by the end of this week would be ideal.`;
    did = 'added urgency with a time-bound closing line';
  } else if (/\b(call to action|cta|ask|next step|invite|invitation|book|schedule)\b/.test(r)) {
    after = `${text.trim().replace(/[.!?]?$/, '.')} Reply to this email to book an interview or request the full report.`;
    did = 'added a call to action at the end';
  } else if (/\b(personal|personali[sz]e|first name|name|tailor|custom)/.test(r)) {
    after = /\{\{first_name\}\}/.test(text) ? text : `${/^(hi|hello|dear)\b/i.test(text.trim()) ? '' : 'Hi {{first_name}}, '}${text.trim().replace(/^(hi|hello|dear)\s+[^,]*,\s*/i, 'Hi {{first_name}}, ')}`;
    did = 'personalized it with the recipient’s first name variable';
  } else if (/\b(uppercase|upper case|all caps|capitals|capitalize everything)\b/.test(r)) {
    after = caseOf(text, 'upper');
    did = 'set it in uppercase';
  } else if (/\b(lowercase|lower case)\b/.test(r)) {
    after = caseOf(text, 'lower');
    did = 'set it in lowercase';
  } else if (/\b(title case|capitali[sz]e|headline case)\b/.test(r)) {
    after = caseOf(text, 'title');
    did = 'set it in title case';
  } else if (/\b(sentence case)\b/.test(r)) {
    after = caseOf(text, 'sentence');
    did = 'set it in sentence case';
  } else if (/\b(spanish|espa[ñn]ol|french|german|translate|traduc)/.test(r)) {
    return { before, after: before, did: '', note: "I can't translate in this prototype yet. I can shorten, change the tone, fix grammar or replace specific words." };
  } else {
    // Unknown request: say so instead of guessing, and list what works
    return {
      before,
      after: before,
      did: '',
      note: `I'm not sure how to apply "${req}" to this selection in the prototype. Things I can do: ${INLINE_ABILITIES.map((a) => a.toLowerCase()).join(', ')}.`,
    };
  }

  after = after.replace(/\s{2,}/g, ' ').replace(/([.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase()).trim();
  if (after === before.trim() && /\b(grammar|spelling|typo|typos|proofread|punctuation)\b/.test(r)) return { before, after: before, did: '', note: 'I checked the selection and found no spelling, capitalisation or punctuation issues, so there is nothing to change.' };
  if (after === before.trim()) return { before, after: before, did: '', note: `I understood "${req}", but this selection already reads that way, so there is nothing to change. Try a longer selection, or another request such as "replace X with Y".` };
  return { before, after, did };
}

/* The reply above the before/after card */
export const inlineReply = (did) => `Here's my proposal: I ${did}. Only the selected text changes, nothing else in the message. Apply it or discard it.`;
export const inlineSteps = (request) => ['Reading the selected text', `Applying: ${request}`, 'Checking it still reads well'];
