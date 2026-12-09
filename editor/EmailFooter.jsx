import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  ElementNode,
  TextNode,
  $applyNodeReplacement,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getNodeByKey,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $parseSerializedNode,
} from 'lexical';
import { $createLinkNode, $isLinkNode } from '@lexical/link';
import { VariableNode, $createVariableNode, $isVariableNode } from './nodes/VariableNode';

/*
 * Outreach email footer: a required block at the end of the message.
 * - It is real editor text: select it and style it with the main toolbar (font, size, colour,
 *   bold, alignment…).
 * - It can't be removed or rewritten: any change to its text is undone.
 * - Floating controls (shown while the caret is in it): language, recipient line on/off,
 *   reset to the default style, set as my default.
 * Structure: ["This email was sent to {{recipient_email}}"], address, "Unsubscribe": three lines
 * that can be joined into one with the keyboard (see JOIN).
 */

// Anonymised sample data (prototype)
export const FOOTER_ORG = 'Acme Communications';
export const FOOTER_ADDRESS = '123 Example Street, San Francisco, CA 94105, United States';
export const RECIPIENT_VAR = '{{recipient_email}}';

// Limited to languages the footer is already translated into
export const FOOTER_LANGS = [
  { key: 'en', label: 'English', sentTo: 'This email was sent to', unsubscribe: 'Unsubscribe' },
  { key: 'es', label: 'Español', sentTo: 'Este correo se envió a', unsubscribe: 'Cancelar suscripción' },
  { key: 'fr', label: 'Français', sentTo: 'Cet e-mail a été envoyé à', unsubscribe: 'Se désabonner' },
  { key: 'de', label: 'Deutsch', sentTo: 'Diese E-Mail wurde gesendet an', unsubscribe: 'Abmelden' },
  { key: 'pt', label: 'Português', sentTo: 'Este e-mail foi enviado para', unsubscribe: 'Cancelar inscrição' },
  { key: 'ja', label: '日本語', sentTo: 'このメールの送信先:', unsubscribe: '配信停止' },
];
export const ACCOUNT_LANG = 'en';
const langOf = (key) => FOOTER_LANGS.find((l) => l.key === key) || FOOTER_LANGS[0];

// Default style (today's footer): grey #555555, 13px, centred
const DEFAULT_TEXT_STYLE = 'font-size: 13px; color: #555555;';
const FOOTER_SYNC = 'te-footer-sync'; // updates made by the footer itself (allowed to change its text)
const MY_DEFAULT_KEY = 'te-footer-default-v2';
const FOOTER_GAP = 64; // message → footer, leaves room for "Add Element" (matches .te-ftr margin-top)

/* ---------- node ---------- */

export class FooterNode extends ElementNode {
  static getType() {
    return 'email-footer';
  }

  static clone(node) {
    return new FooterNode(node.__lang, node.__key);
  }

  static importJSON(json) {
    return $createFooterNode(json.lang).updateFromJSON(json);
  }

  exportJSON() {
    return { ...super.exportJSON(), lang: this.__lang };
  }

  constructor(lang = ACCOUNT_LANG, key) {
    super(key);
    this.__lang = lang;
  }

  getLang() {
    return this.getLatest().__lang;
  }

  setLang(lang) {
    this.getWritable().__lang = lang;
    return this;
  }

  createDOM() {
    const dom = document.createElement('div');
    dom.className = 'te-ftr';
    dom.setAttribute('data-footer', '');
    dom.setAttribute('aria-label', 'Email footer (required)');
    return dom;
  }

  updateDOM() {
    return false;
  }

  exportDOM() {
    const el = document.createElement('div');
    el.className = 'te-mail-footer';
    el.setAttribute('style', 'margin-top:40px;padding-top:16px;font-family:Arial, Helvetica, sans-serif;line-height:1.5');
    return { element: el };
  }

  // Behaves like its own root: Backspace at its start doesn't merge it into the message, and
  // blocks can't be dragged or pasted into it.
  isShadowRoot() {
    return true;
  }

  canBeEmpty() {
    return false;
  }

  canIndent() {
    return false;
  }

  canReplaceWith() {
    return false;
  }

  canInsertTextBefore() {
    return false;
  }
}

export function $createFooterNode(lang = ACCOUNT_LANG) {
  return $applyNodeReplacement(new FooterNode(lang));
}

export function $isFooterNode(node) {
  return node instanceof FooterNode;
}

export const $getFooter = () => $getRoot().getChildren().find($isFooterNode) || null;

if (import.meta.hot) import.meta.hot.decline(); // node classes can't be hot-swapped

/* ---------- building / editing the footer ---------- */

const styledText = (text, from) => {
  const t = $createTextNode(text);
  if (from) {
    t.setFormat(from.getFormat());
    t.setStyle(from.getStyle());
  } else t.setStyle(DEFAULT_TEXT_STYLE);
  return t;
};

const styledVariable = (from) => {
  const v = $createVariableNode(RECIPIENT_VAR);
  v.setStyle(from ? from.getStyle() : DEFAULT_TEXT_STYLE);
  if (from) v.setFormat(from.getFormat());
  return v;
};

const firstText = (node) => (node ? node.getAllTextNodes().find((n) => !$isVariableNode(n)) || null : null);

function $recipientLine(lang, from, align = 'center') {
  const p = $createParagraphNode().setFormat(align);
  p.append(styledText(`${langOf(lang).sentTo} `, from), styledVariable(from));
  return p;
}

function $buildDefaultFooter(lang = ACCOUNT_LANG) {
  const footer = $createFooterNode(lang);
  const address = $createParagraphNode().setFormat('center');
  address.append(styledText(`${FOOTER_ORG}, ${FOOTER_ADDRESS}`));
  const unsub = $createParagraphNode().setFormat('center');
  // Explicitly underlined (the toolbar's U shows active), so removing it can be blocked
  unsub.append($createLinkNode('#').append(styledText(langOf(lang).unsubscribe).toggleFormat('underline')));
  footer.append($recipientLine(lang), address, unsub);
  return footer;
}

// The footer's lines, identified by content (users can restyle but not restructure them)
function $lines(footer) {
  const paras = footer.getChildren().filter($isElementNode);
  const recipient = paras.find((p) => p.getAllTextNodes().some($isVariableNode)) || null;
  const unsub = paras.find((p) => p.getChildren().some($isLinkNode)) || null;
  const address = paras.find((p) => p !== recipient && p !== unsub) || null;
  return { recipient, address, unsub };
}

function $setLang(footer, lang) {
  const { recipient, unsub } = $lines(footer);
  if (recipient) {
    // Replace the text before the variable, keeping the style of its first piece
    const texts = recipient.getAllTextNodes();
    const vi = texts.findIndex($isVariableNode);
    const before = texts.slice(0, vi);
    if (before[0]) {
      before[0].setTextContent(`${langOf(lang).sentTo} `);
      before.slice(1).forEach((n) => n.remove());
    }
  }
  if (unsub) {
    const texts = unsub.getAllTextNodes();
    if (texts[0]) {
      texts[0].setTextContent(langOf(lang).unsubscribe);
      texts.slice(1).forEach((n) => n.remove());
    }
  }
  footer.setLang(lang);
}

/* One line: any footer lines can be joined (Backspace at the start of a line / Delete at the end
   of one) and split again (Enter splits at the nearest join). Nothing is deleted: joined lines
   are separated with " · ". */
const JOIN = ' · ';

// The recipient line has more content after the variable (joined with the next line)
const $isJoined = (recipient) => {
  if (!recipient) return false;
  const kids = recipient.getChildren();
  const vi = kids.findIndex($isVariableNode);
  return vi >= 0 && kids.slice(vi + 1).some((n) => n.getTextContent().replace(JOIN, '').trim() !== '');
};

// Append line `b` to line `a`
function $joinLines(a, b) {
  const sep = styledText(JOIN, firstText(b) || firstText(a));
  a.append(sep, ...b.getChildren());
  b.remove();
  sep.select(JOIN.length, JOIN.length);
}

// Split `para` at the join separator nearest to `caretOffset` (offset within the line's text)
function $splitLine(para, caretOffset) {
  const joins = [];
  let pos = 0;
  para.getChildren().forEach((child) => {
    const text = child.getTextContent();
    if ($isTextNode(child)) {
      for (let i = text.indexOf(JOIN); i !== -1; i = text.indexOf(JOIN, i + 1)) joins.push({ node: child, at: i, pos: pos + i });
    }
    pos += text.length;
  });
  if (!joins.length) return false;
  const { node, at } = joins.reduce((best, j) => (Math.abs(j.pos - caretOffset) < Math.abs(best.pos - caretOffset) ? j : best));
  const parts = node.splitText(at, at + JOIN.length);
  const sep = parts[at === 0 ? 0 : 1];
  const moved = [];
  for (let n = sep.getNextSibling(); n; n = n.getNextSibling()) moved.push(n);
  sep.remove();
  const line = $createParagraphNode().setFormat(para.getFormatType() || 'center');
  line.append(...moved);
  para.insertAfter(line);
  line.selectStart();
  return true;
}

function $setRecipientLine(footer, show) {
  const { recipient } = $lines(footer);
  if (!show && recipient && $isJoined(recipient)) {
    // Joined: drop "sent to {{recipient}} · " and keep the address
    const kids = recipient.getChildren();
    kids.slice(0, kids.findIndex($isVariableNode) + 1).forEach((n) => n.remove());
    const first = recipient.getFirstChild();
    if ($isTextNode(first) && first.getTextContent().startsWith(JOIN)) {
      const left = first.getTextContent().slice(JOIN.length);
      if (left) first.setTextContent(left);
      else first.remove();
    }
    return;
  }
  if (!show && recipient) recipient.remove();
  const first = footer.getFirstChild();
  if (show && !recipient && first) {
    // Back on top, matching the first line's look
    first.insertBefore($recipientLine(footer.getLang(), firstText(first), first.getFormatType() || 'center'));
  }
}

// The text a footer must have for its language and recipient-line setting
function $buildDefaultFooterText(footer) {
  const ref = $buildDefaultFooter(footer.getLang());
  if (!$lines(footer).recipient) $lines(ref).recipient?.remove();
  return normText(ref.getTextContent());
}
// Wording without line breaks / join separators (joining lines doesn't change the wording)
const normText = (t) => t.split(JOIN).join(' ').replace(/\s+/g, ' ').trim();

const $toJSON = (node) => {
  const json = node.exportJSON();
  if ($isElementNode(node)) json.children = node.getChildren().map($toJSON);
  return json;
};

function readMyDefault() {
  try {
    const raw = localStorage.getItem(MY_DEFAULT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function $newFooter() {
  const saved = readMyDefault();
  if (saved) {
    try {
      const node = $parseSerializedNode(saved);
      // Only reuse a saved footer whose wording is intact (style can differ, text can't)
      if ($isFooterNode(node) && normText(node.getTextContent()) === $buildDefaultFooterText(node) && !$footerStyleProblem(node))
        return node;
    } catch {
      /* fall back to the default */
    }
  }
  return $buildDefaultFooter();
}

/* ---------- readability rules ----------
   Footer text must stay readable: text colour vs. its background (highlight, else the white
   email background) needs at least MIN_CONTRAST. The colour controls have no transparency
   and sizes start at 8px, so only colour pairs are checked. */

export const READABILITY_MSG = "You can't combine colors that introduce readability problems";
export const UNDERLINE_MSG = 'The unsubscribe link must stay underlined';
// 3:1 (WCAG minimum for large text / UI): blocks hiding tricks (white, pale greys, yellows)
// without rejecting ordinary readable colours the way 4.5:1 does (e.g. pure red is 4.0:1).
const MIN_CONTRAST = 3;
const EMAIL_BG = '#ffffff';
const TEXT_DEFAULT = '#1f1f1f'; // editor text colour when none is set
const LINK_DEFAULT = '#1155cc';

let ctx;
function toRgb(css) {
  ctx = ctx || document.createElement('canvas').getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillStyle = css; // normalises any CSS colour to #rrggbb / rgba()
  const v = ctx.fillStyle;
  if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  return v.match(/[\d.]+/g).slice(0, 3).map(Number);
}
const luminance = (rgb) =>
  rgb
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a, b) {
  const [l1, l2] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
const styleValue = (style, prop) => style.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`))?.[1].trim() || null;

// Would this style make the text (in or out of a link) hard to read?
function $styleProblem(style, node) {
  const inLink = node.getParents().some($isLinkNode);
  const fg = styleValue(style || '', 'color') || (inLink ? LINK_DEFAULT : TEXT_DEFAULT);
  let bg = styleValue(style || '', 'background-color');
  if (!bg || /^(transparent|none|inherit|initial|unset)$/i.test(bg)) bg = EMAIL_BG; // "no highlight"
  return contrast(fg, bg) < MIN_CONTRAST;
}

const stripColors = (style) =>
  (style || '')
    .split(';')
    .filter((d) => d.trim() && !/^\s*(color|background-color)\s*:/i.test(d))
    .map((d) => `${d.trim()};`)
    .join(' ');

function $textStyleProblem(t) {
  if (t.getParents().some($isLinkNode) && !t.hasFormat('underline')) return UNDERLINE_MSG;
  if (t.getTextContent().trim() && $styleProblem(t.getStyle(), t)) return READABILITY_MSG;
  return null;
}

// First rule the footer breaks, as a message for the snackbar (or null)
function $footerStyleProblem(footer = $getFooter()) {
  if (!footer) return null;
  for (const t of footer.getAllTextNodes()) {
    const p = $textStyleProblem(t);
    if (p) return p;
  }
  return null;
}

/* ---------- floating controls ---------- */

function Menu({ label, ariaLabel, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <span className="te-ftr-menu-wrap" ref={ref}>
      <button type="button" className={`te-ftr-trigger${open ? ' is-open' : ''}`} aria-haspopup="menu" aria-expanded={open} aria-label={ariaLabel} title={ariaLabel} onClick={() => setOpen((v) => !v)}>
        {label}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </button>
      {open && (
        <div className="te-ftr-menu" role="menu" onClick={(e) => e.target.closest('[data-close]') && setOpen(false)}>
          {children}
        </div>
      )}
    </span>
  );
}

/* ---------- plugin ---------- */

export default function FooterPlugin({ enabled, anchorElem, onToast }) {
  const [editor] = useLexicalComposerContext();
  const [state, setState] = useState(null); // { key, lang, recipient, active, isMyDefault }
  const [pos, setPos] = useState(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const sync = (fn) => editor.update(fn, { tag: FOOTER_SYNC });

  // Add the footer in Outreach, remove it elsewhere
  useEffect(() => {
    editor.update(
      () => {
        const footer = $getFooter();
        if (enabled && !footer) $getRoot().append($newFooter());
        if (!enabled && footer) footer.remove();
      },
      { tag: [FOOTER_SYNC, 'history-merge'] },
    );
  }, [editor, enabled]);

  // Guard: the footer's text may only change through its own controls (language, recipient line,
  // reset). Anything else (typing, deleting, removing the block) restores the last valid state.
  // Compared against the last known-good text, not just the previous update, so batched updates
  // can't slip through.
  useEffect(() => {
    let expected = null;
    let good = null;
    // Restyling is allowed unless it makes footer text hard to read or un-underlines Unsubscribe.
    // Checked in a transform (inside the same update), so the change never lands: the node gets
    // its last valid style back.
    let pendingMsg = null;
    const checkStyle = (node) => {
      if (!enabledRef.current) return;
      const footer = node.getParents().find($isFooterNode);
      if (!footer) return;
      const problem = $textStyleProblem(node);
      if (!problem) return;
      const prev = good?._nodeMap.get(node.getKey());
      if (problem === UNDERLINE_MSG) node.toggleFormat('underline');
      else if (prev && prev.__style !== node.getStyle() && !$styleProblem(prev.__style, node)) node.setStyle(prev.__style);
      else node.setStyle(stripColors(node.getStyle()));
      if (!pendingMsg) queueMicrotask(() => {
        onToast?.(pendingMsg);
        pendingMsg = null;
      });
      pendingMsg = problem;
    };
    // Variables are a TextNode subclass, which needs its own transform
    const offT1 = editor.registerNodeTransform(TextNode, checkStyle);
    const offT2 = editor.registerNodeTransform(VariableNode, checkStyle);
    const offTransform = () => {
      offT1();
      offT2();
    };
    const offListener = editor.registerUpdateListener(({ editorState, tags }) => {
      const text = editorState.read(() => $getFooter()?.getTextContent() ?? null);
      if (!enabledRef.current) {
        expected = null;
        good = null;
        return;
      }
      if (tags.has(FOOTER_SYNC) || expected === null) {
        expected = text;
        good = editorState;
      } else if (text === expected) {
        good = editorState;
      } else {
        editor.setEditorState(good, { tag: FOOTER_SYNC });
        onToast?.("The footer can't be removed or edited, only restyled");
        return;
      }
      const misplaced = editorState.read(() => {
        const f = $getFooter();
        return !!f && f.getNextSibling() !== null;
      });
      if (misplaced) sync(() => $getRoot().append($getFooter()));
      if (text === null) sync(() => !$getFooter() && $getRoot().append($newFooter()));
    });
    return () => {
      offTransform();
      offListener();
    };
  }, [editor, onToast]);

  // First line of defence: stop edits inside the footer before the browser or Lexical apply them
  // (native typing can bypass the state check above). A delete that spans message + footer
  // only removes the message part. Formatting input (bold, italic…) is still allowed.
  useEffect(() => {
    if (!anchorElem) return undefined;
    // Where the selection touches the footer: 'none' | 'inside' (both ends) | 'partial'
    const where = () =>
      editor.getEditorState().read(() => {
        const footer = $getFooter();
        const sel = $getSelection();
        if (!footer || !$isRangeSelection(sel)) return 'none';
        const inF = (pt) => pt.getNode() === footer || pt.getNode().getParents().includes(footer);
        const a = inF(sel.anchor);
        const f = inF(sel.focus);
        return a && f ? 'inside' : a || f ? 'partial' : 'none';
      });
    const block = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const warn = () => onToast?.("The footer can't be removed or edited, only restyled");
    const onBeforeInput = (e) => {
      if (!enabledRef.current || e.inputType.startsWith('format') || e.inputType.startsWith('history')) return;
      const w = where();
      if (w === 'none') return;
      block(e);
      if (w === 'partial' && e.inputType.startsWith('delete')) {
        // Delete just the message part of the selection
        editor.update(() => {
          const sel = $getSelection();
          const footer = $getFooter();
          const prev = footer?.getPreviousSibling();
          if (!$isRangeSelection(sel) || !prev) return;
          const pt = sel.isBackward() ? sel.anchor : sel.focus;
          const last = prev.getLastDescendant() || prev;
          if ($isElementNode(last)) pt.set(last.getKey(), last.getChildrenSize(), 'element');
          else pt.set(last.getKey(), last.getTextContentSize(), 'text');
          sel.removeText();
        });
      } else warn();
    };
    const onClipboard = (e) => {
      if (!enabledRef.current) return;
      if (where() !== 'none') {
        block(e);
        warn();
      }
    };
    const onKeyDown = (e) => {
      // Enter / Backspace / Delete inside the footer (some arrive as keydown commands, not input)
      if (!enabledRef.current || !['Enter', 'Backspace', 'Delete'].includes(e.key)) return;
      if (where() !== 'inside') return;
      block(e);
      // What the key would do at the caret: join with the line before/after, split, or nothing
      const action = editor.getEditorState().read(() => {
        const sel = $getSelection();
        const footer = $getFooter();
        if (!$isRangeSelection(sel) || !sel.isCollapsed() || !footer) return null;
        const pt = sel.anchor;
        const node = pt.getNode();
        const para = node.getParent() === footer ? node : node.getParents().find((n) => n.getParent() === footer);
        if (!para) return null;
        const atStart = pt.offset === 0 && (pt.type === 'element' || para.getFirstDescendant()?.is(node));
        const atEnd =
          pt.type === 'element'
            ? pt.offset === node.getChildrenSize()
            : pt.offset === node.getTextContentSize() && para.getLastDescendant()?.is(node);
        if (e.key === 'Backspace' && atStart && para.getPreviousSibling()) return { type: 'join', a: para.getPreviousSibling().getKey(), b: para.getKey() };
        if (e.key === 'Delete' && atEnd && para.getNextSibling()) return { type: 'join', a: para.getKey(), b: para.getNextSibling().getKey() };
        if (e.key === 'Enter' && para.getTextContent().includes(JOIN)) {
          // caret position within the line's text
          let offset = 0;
          for (const t of para.getAllTextNodes()) {
            if (t.is(node)) {
              offset += pt.type === 'text' ? pt.offset : 0;
              break;
            }
            offset += t.getTextContentSize();
          }
          return { type: 'split', para: para.getKey(), offset };
        }
        return null;
      });
      if (action?.type === 'join')
        sync(() => {
          const a = $getNodeByKey(action.a);
          const b = $getNodeByKey(action.b);
          if (a && b) $joinLines(a, b);
        });
      else if (action?.type === 'split')
        sync(() => {
          const p = $getNodeByKey(action.para);
          if (p) $splitLine(p, action.offset);
        });
      else warn();
    };
    anchorElem.addEventListener('beforeinput', onBeforeInput, true);
    anchorElem.addEventListener('paste', onClipboard, true);
    anchorElem.addEventListener('cut', onClipboard, true);
    anchorElem.addEventListener('drop', onClipboard, true);
    anchorElem.addEventListener('keydown', onKeyDown, true);
    return () => {
      anchorElem.removeEventListener('beforeinput', onBeforeInput, true);
      anchorElem.removeEventListener('paste', onClipboard, true);
      anchorElem.removeEventListener('cut', onClipboard, true);
      anchorElem.removeEventListener('drop', onClipboard, true);
      anchorElem.removeEventListener('keydown', onKeyDown, true);
    };
  }, [editor, anchorElem, onToast]);

  // "Add Element" sits between the message and the footer (it's rendered after the editable area)
  useEffect(() => {
    if (!anchorElem) return undefined;
    const placeAdd = () => {
      const wrap = anchorElem.querySelector(':scope > .te-add-wrap');
      if (!wrap) return;
      const el = enabledRef.current && editor.getRootElement()?.querySelector(':scope > [data-footer]');
      if (!el) {
        wrap.style.removeProperty('position');
        wrap.style.removeProperty('top');
        return;
      }
      const top = el.getBoundingClientRect().top - anchorElem.getBoundingClientRect().top - FOOTER_GAP + 10;
      wrap.style.position = 'absolute';
      wrap.style.top = `${top}px`;
    };
    placeAdd();
    const ro = new ResizeObserver(placeAdd);
    ro.observe(anchorElem);
    const off = editor.registerUpdateListener(() => requestAnimationFrame(placeAdd));
    return () => {
      ro.disconnect();
      off();
    };
  }, [editor, anchorElem, enabled]);

  // Track the caret: controls show while it's inside the footer
  useEffect(() => {
    const read = (editorState) =>
      editorState.read(() => {
        const footer = $getFooter();
        if (!footer) return setState(null);
        const sel = $getSelection();
        const active =
          editor.isEditable() &&
          $isRangeSelection(sel) &&
          (sel.anchor.getNode() === footer || sel.anchor.getNode().getParents().includes(footer));
        let mine = false;
        try {
          mine = localStorage.getItem(MY_DEFAULT_KEY) === JSON.stringify($toJSON(footer));
        } catch {
          /* ignore */
        }
        setState({ key: footer.getKey(), lang: footer.getLang(), recipient: !!$lines(footer).recipient, active, isMyDefault: mine });
      });
    read(editor.getEditorState());
    return editor.registerUpdateListener(({ editorState }) => read(editorState));
  }, [editor]);

  const place = useCallback(() => {
    if (!state?.active) return setPos(null);
    const el = editor.getElementByKey(state.key);
    if (!el || !anchorElem) return setPos(null);
    const a = anchorElem.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setPos({ top: r.bottom - a.top + 8, left: r.left - a.left + r.width / 2 });
  }, [editor, anchorElem, state?.active, state?.key]);

  // Highlight the footer while the caret is in it
  useEffect(() => {
    const el = state && editor.getElementByKey(state.key);
    el?.classList.toggle('is-active', !!state?.active);
  }, [editor, state]);

  useEffect(() => {
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [place, state]);

  if (!enabled || !state || !pos || !anchorElem) return null;
  const lang = langOf(state.lang);

  return createPortal(
    <div
      className="te-ftr-toolbar"
      role="toolbar"
      aria-label="Footer options"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => !e.target.closest('.te-ftr-menu') && e.preventDefault()}
    >
      <span className="te-ftr-lock" title="Required footer: you can restyle it with the toolbar, but not remove or edit it">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        Footer
      </span>
      <span className="te-ftr-sep" aria-hidden="true" />
      <Menu
        ariaLabel={`Footer language: ${lang.label}`}
        label={
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
            {lang.label}
          </>
        }
      >
        <div className="te-ftr-menu-title">Footer language</div>
        {FOOTER_LANGS.map((o) => (
          <button
            key={o.key}
            type="button"
            role="menuitemradio"
            aria-checked={state.lang === o.key}
            data-close
            className={`te-ftr-option${state.lang === o.key ? ' is-selected' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => sync(() => $getFooter() && $setLang($getFooter(), o.key))}
          >
            <span className="te-ftr-check" aria-hidden="true">{state.lang === o.key ? '✓' : ''}</span>
            <span className="te-ftr-option-text">
              {o.label}
              {o.key === ACCOUNT_LANG && <span className="te-ftr-option-hint">Account language</span>}
            </span>
          </button>
        ))}
      </Menu>
      <label className="te-ftr-switch" title="Legal to confirm this line can be hidden">
        <input type="checkbox" role="switch" checked={state.recipient} onChange={(e) => sync(() => $getFooter() && $setRecipientLine($getFooter(), e.target.checked))} />
        <span className="te-ftr-switch-track" aria-hidden="true" />
        Recipient line
      </label>
      <span className="te-ftr-sep" aria-hidden="true" />
      <button
        type="button"
        className="te-bimg-action"
        onClick={() => {
          sync(() => {
            const old = $getFooter();
            if (old) old.replace($buildDefaultFooter()).selectStart();
          });
          onToast?.('Footer reset to default style');
        }}
      >
        Reset
      </button>
      <button
        type="button"
        className="te-bimg-action"
        disabled={state.isMyDefault}
        onClick={() => {
          editor.getEditorState().read(() => {
            const footer = $getFooter();
            try {
              if (footer) localStorage.setItem(MY_DEFAULT_KEY, JSON.stringify($toJSON(footer)));
            } catch {
              /* storage unavailable */
            }
          });
          setState((s) => ({ ...s, isMyDefault: true }));
          onToast?.('Footer set as your default');
        }}
      >
        {state.isMyDefault ? '✓ My Default' : 'Set as My Default'}
      </button>
    </div>,
    anchorElem,
  );
}
