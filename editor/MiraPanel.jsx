import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $generateNodesFromDOM } from '@lexical/html';
import { $createParagraphNode, $createRangeSelection, $getNodeByKey, $getRoot, $isDecoratorNode, $isElementNode, $setSelection } from 'lexical';
import { MIRA_INLINE_EVENT, clearHighlight, inlineReply, inlineSteps, rewriteInline } from './mira/inline';
import { ACCEPT, parseDocument } from './mira/parseDocument';
import { GREETING_MESSAGE, PAST_OUTREACH, TEMPLATES, detectIntent, generate, hasChanges, outreachMentioned, refineOptions, stepsFor, stripInstructions, templateMentioned } from './mira/brain';
import { BRAND_KIT, GOALS, LANGS, OUTREACH_TYPES, findAudience, findWhen, findWhere, inferGoal, inferLang, inferType, withBrandKit } from './mira/brief';

/*
 * Mira Companion side panel: drafts the Outreach from a description, an uploaded document,
 * a Template + reference or a past Outreach (see mira/brain.js). Opens from "Draft with AI"
 * beside the dialog, separated by a gap; closing it returns the dialog to full width.
 */

export const MIRA_PANEL_ID = 'te-mira-panel';
const PREVIEW_BASE_W = 600; // the email is laid out at this width and scaled to fit the card
const STEP_MS = 850;

export function MiraLogo({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect width="20" height="20" rx="10" fill="url(#te-mira-logo-bg)" />
      <path
        d="M10.0159 7.11438C11.8413 7.11438 13.3214 8.63006 13.3214 10.5009C13.3214 12.3716 11.8413 13.8876 10.0159 13.8876C8.18989 13.8876 6.7107 12.3716 6.7107 10.5009C6.7107 8.63006 8.18989 7.11438 10.0159 7.11438ZM10.0159 11.9525C10.7982 11.9525 11.4327 11.303 11.4327 10.5009C11.4327 9.69922 10.7982 9.0497 10.0159 9.0497C9.23312 9.0497 8.59977 9.69922 8.59977 10.5009C8.59977 11.303 9.23312 11.9525 10.0159 11.9525ZM16.104 10.6532C15.7611 11.1101 15.3473 11.5601 14.9336 11.9864C14.2151 12.7304 13.4003 13.3805 12.58 13.8876H14.9831C16.2271 12.9684 17.3261 11.7346 18.0428 10.5009C17.3261 9.26762 16.2271 8.03377 14.9831 7.11438H12.58C13.4003 7.62151 14.2151 8.27177 14.9336 9.0158C15.3473 9.44206 15.7611 9.89191 16.104 10.3489V10.3502C16.1363 10.3917 16.1563 10.4432 16.1563 10.5004C16.1563 10.5573 16.1363 10.609 16.104 10.6503V10.6532ZM3.92795 10.6532C4.27061 11.1101 4.68481 11.5601 5.09847 11.9864C5.81667 12.7304 6.63177 13.3805 7.45209 13.8876H5.04903C3.80481 12.9684 2.70566 11.7346 1.98926 10.5009C2.70566 9.26762 3.80481 8.03377 5.04903 7.11438H7.45209C6.63177 7.62151 5.81667 8.27177 5.09847 9.0158C4.68481 9.44206 4.27061 9.89191 3.92795 10.3489V10.3502C3.89559 10.3917 3.87582 10.4432 3.87582 10.5004C3.87582 10.5573 3.89559 10.609 3.92795 10.6503V10.6532Z"
        fillRule="evenodd"
        clipRule="evenodd"
        fill="#fff"
      />
      <defs>
        <radialGradient id="te-mira-logo-bg" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 0) rotate(135) scale(28.2843)">
          <stop stopColor="#28BBBB" />
          <stop offset="1" stopColor="#B627A1" />
        </radialGradient>
      </defs>
    </svg>
  );
}

// Small stroked icons (24px grid)
const ICONS = {
  newChat: 'M4 6h11M4 11h8M4 16h5M14.5 19.5l5.8-5.8a1.4 1.4 0 0 0-2-2l-5.8 5.8-.5 2.5z',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6M3 3.5V8h4.5M12 7.5V12l3 2',
  close: 'M6 6l12 12M18 6 6 18',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM21 21l-5.2-5.2',
  chevronRight: 'm9 6 6 6-6 6',
  chevronDown: 'm6 9 6 6 6-6',
  chevronUp: 'm6 15 6-6 6 6',
  thumbUp: 'M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 6.9a2 2 0 0 1-2 1.8H7',
  thumbDown: 'M7 13V4H4v9zM7 13l4 8a2 2 0 0 0 2-2v-4h5.5a2 2 0 0 0 2-2.3l-1.2-6.9a2 2 0 0 0-2-1.8H7',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  retry: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15',
  arrow: 'M12 19V5M6 11l6-6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  checkCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 12.5l2.5 2.5 4.5-5',
  open: 'M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
  clip: 'M20.5 11.5 12 20a5 5 0 0 1-7-7l9-9a3.3 3.3 0 0 1 4.7 4.7l-9 9a1.6 1.6 0 0 1-2.3-2.3l8.3-8.3',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  // four-point sparkle with a small companion star
  sparkle: 'M10 3.5c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6zM17.5 14.5c.3 1.6 1 2.3 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5z',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
  // envelope with a small eye in the corner: the Outreach preview
  mailEye: 'M12.5 18H4V6h16v6.5M4 7l8 6 8-6M14 18.5s1.6-2.5 4-2.5 4 2.5 4 2.5-1.6 2.5-4 2.5-4-2.5-4-2.5zM18 19.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
};

function I({ name, size = 18, stroke = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/* ---------- text rendering: **bold**, "- " bullets, line breaks ---------- */

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}
function RichText({ text, html }) {
  if (html) return <p dangerouslySetInnerHTML={{ __html: html }} />;
  const lines = text.split('\n');
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(<ul key={`ul${out.length}`}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((line, i) => {
    if (line.startsWith('- ')) list.push(line.slice(2));
    else {
      flush();
      if (line.trim()) out.push(<p key={i}>{inline(line)}</p>);
    }
  });
  flush();
  return <>{out}</>;
}

/* ---------- Processing Details: animated while working, collapsible after ---------- */

function ProcessingDetails({ steps, working, onDone }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!working) return undefined;
    if (i >= steps.length) {
      doneRef.current?.();
      return undefined;
    }
    const t = setTimeout(() => setI((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [working, i, steps.length]);

  if (working) {
    return (
      <div className="te-mira-details is-working" aria-live="polite">
        <span className="te-spinner te-mira-spinner" aria-hidden="true" />
        <span key={i} className="te-mira-step-live">
          {steps[Math.min(i, steps.length - 1)]}…
        </span>
      </div>
    );
  }
  return (
    <div className={`te-mira-details${open ? ' is-open' : ''}`}>
      <button type="button" className="te-mira-details-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <I name={open ? 'chevronDown' : 'chevronRight'} size={14} /> Processing Details
      </button>
      {open && (
        <ul className="te-mira-steps">
          {steps.map((s) => (
            <li key={s}>
              <I name="checkCircle" size={16} /> {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- decision box: radios + Submit; shows the choice once submitted ---------- */

function DecisionBox({ question, intro, options, selected, preselect, searchable, onSubmit }) {
  const [value, setValue] = useState(preselect || null);
  const [query, setQuery] = useState('');
  const done = selected != null;
  const chosen = options.find((o) => o.id === selected);
  const name = useRef(`dec-${Math.random().toString(36).slice(2, 8)}`).current;
  const shown = searchable && query.trim() ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())) : options;
  return (
    <div className={`te-mira-decision${done ? ' is-done' : ''}`}>
      <div className="te-mira-decision-q">
        {intro && <RichText text={intro} />}
        {question && <p className="te-mira-decision-title">{question}</p>}
      </div>
      {done ? (
        <div className="te-mira-decision-chosen">
          <I name="checkCircle" size={22} stroke={1.6} />
          <span>
            {chosen?.label}
            {chosen?.hint && <span className="te-mira-option-hint">{chosen.hint}</span>}
          </span>
        </div>
      ) : (
        <>
          {searchable && (
            <div className="te-mira-decision-search">
              <I name="search" size={16} stroke={1.8} />
              <input type="search" value={query} placeholder={`Search ${options.length} templates…`} aria-label="Search" onChange={(e) => setQuery(e.target.value)} />
            </div>
          )}
          {searchable && !shown.length && <div className="te-mira-decision-empty">No match for “{query.trim()}”.</div>}
          <div className={searchable ? 'te-mira-decision-list' : undefined}>
          {shown.map((o) => (
            <label key={o.id} className="te-mira-option">
              <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => setValue(o.id)} />
              <span className="te-mira-radio" aria-hidden="true" />
              <span>
                {o.label}
                {o.hint && <span className="te-mira-option-hint">{o.hint}</span>}
              </span>
            </label>
          ))}
          </div>
          <div className="te-mira-decision-actions">
            <button type="button" className="te-btn-outline te-mira-submit" disabled={value == null} onClick={() => onSubmit(value)}>
              Submit
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- email preview (scaled to fit) ---------- */

const withVariables = (html) => html.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, '<span class="te-variable">{{$1}}</span>');

function ScaledEmail({ html, maxHeight = 380 }) {
  const wrapRef = useRef(null);
  const innerRef = useRef(null);
  const [scale, setScale] = useState(0.7);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return undefined;
    const measure = () => {
      const s = Math.min(1, wrap.clientWidth / PREVIEW_BASE_W);
      setScale(s);
      setHeight(inner.offsetHeight * s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [html]);
  const clipped = height > maxHeight;
  return (
    <div ref={wrapRef} className={`te-mira-scale${clipped ? ' is-clipped' : ''}`} style={{ height: Math.min(height, maxHeight) }}>
      <div ref={innerRef} className="te-preview te-mira-email" style={{ width: PREVIEW_BASE_W, transform: `scale(${scale})` }} dangerouslySetInnerHTML={{ __html: withVariables(html) }} />
    </div>
  );
}

function PreviewCard({ draft, applied, onApply, onOpen, onCopy }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`te-mira-card${collapsed ? ' is-collapsed' : ''}`}>
      <div className="te-mira-card-head">
        <span className="te-mira-card-icon">
          <I name="mailEye" size={22} stroke={1.9} />
        </span>
        <span className="te-mira-card-title" title={draft.subject}>
          Outreach Preview
        </span>
        <span className="te-mira-card-actions">
          <button type="button" className="te-mira-icon-btn" aria-label="Copy content" title="Copy content" onClick={onCopy}>
            <I name="copy" size={20} />
          </button>
          <button type="button" className="te-mira-icon-btn" aria-label="Open full preview" title="Open full preview" onClick={onOpen}>
            <I name="eye" size={20} />
          </button>
          <button type="button" className="te-mira-icon-btn" aria-label={collapsed ? 'Expand preview' : 'Collapse preview'} aria-expanded={!collapsed} onClick={() => setCollapsed((v) => !v)}>
            <I name={collapsed ? 'chevronDown' : 'chevronUp'} size={20} />
          </button>
        </span>
      </div>
      {!collapsed && (
        <>
          <div className="te-mira-card-body">
            <ScaledEmail html={draft.html} />
          </div>
          <div className="te-mira-card-foot">
            <button type="button" className={`te-mira-apply${applied ? ' is-applied' : ''}`} onClick={onApply}>
              {applied ? (
                <>
                  <I name="check" size={16} stroke={2.2} /> Applied
                </>
              ) : (
                <span className="te-mira-apply-label">Apply to Composer</span>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function InlineCard({ inline, state, onApply, onDiscard }) {
  const same = inline.after === inline.before;
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`te-mira-inline${state ? ` is-${state}` : ''}${collapsed ? ' is-collapsed' : ''}`}>
      <div className="te-mira-inline-head">
        <span className="te-mira-card-icon">
          <I name="sparkle" size={22} stroke={1.9} />
        </span>
        <span className="te-mira-inline-label" title={inline.request}>
          Proposed Change
        </span>
        <button type="button" className="te-mira-icon-btn" aria-label={collapsed ? 'Expand change' : 'Collapse change'} aria-expanded={!collapsed} onClick={() => setCollapsed((v) => !v)}>
          <I name={collapsed ? 'chevronDown' : 'chevronUp'} size={20} />
        </button>
      </div>
      {!collapsed && (
        <>
          <div className="te-mira-inline-body">
            <div className="te-mira-inline-row is-before">
              <span className="te-mira-inline-tag">Before</span>
              <p>{inline.before}</p>
            </div>
            {!same && (
              <div className="te-mira-inline-row is-after">
                <span className="te-mira-inline-tag">After</span>
                <p>{inline.after}</p>
              </div>
            )}
          </div>
          <div className="te-mira-inline-foot">
            {state === 'applied' ? (
              <span className="te-mira-inline-done">
                <I name="checkCircle" size={16} /> Applied to the message
              </span>
            ) : state === 'discarded' ? (
              <span className="te-mira-inline-done is-muted">Discarded, the text is unchanged</span>
            ) : state === 'stale' ? (
              <span className="te-mira-inline-done is-muted">The text changed in the editor. Select it again to retry.</span>
            ) : (
              <>
                <button type="button" className="te-mira-inline-discard" onClick={onDiscard}>
                  Discard
                </button>
                <button type="button" className="te-btn-primary te-mira-inline-apply" disabled={same} onClick={onApply}>
                  Apply Change
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function FullPreview({ draft, applied, onClose, onApply }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="te-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="te-modal te-mira-full" role="dialog" aria-modal="true" aria-label="Email preview">
        <div className="te-mira-full-head">
          <span className="te-mira-full-label">Subject</span>
          <h2>{draft.subject}</h2>
          <button type="button" className="te-mira-icon-btn" aria-label="Close preview" onClick={onClose}>
            <I name="close" size={20} />
          </button>
        </div>
        <div className="te-mira-full-body">
          <div className="te-preview te-mira-email is-full" dangerouslySetInnerHTML={{ __html: withVariables(draft.html) }} />
        </div>
        <div className="te-mira-full-foot">
          <button type="button" className="te-btn-text" onClick={onClose}>
            Close
          </button>
          <button type="button" className={`te-mira-apply${applied ? ' is-applied' : ''}`} onClick={onApply}>
            {applied ? 'Applied' : 'Apply Content'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReplaceConfirm({ onCancel, onConfirm }) {
  return (
    <div className="te-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="te-modal" role="alertdialog" aria-modal="true" aria-labelledby="te-mira-replace-title">
        <h2 id="te-mira-replace-title" className="te-modal-title">
          Replace the current message?
        </h2>
        <div className="te-modal-body">
          <p className="te-modal-text">Your Default Message already has content. Applying Mira's draft will replace it with the new subject and content.</p>
        </div>
        <div className="te-modal-actions">
          <button type="button" className="te-btn-text" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="te-btn-primary" onClick={onConfirm} autoFocus>
            Replace
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- editor helpers ---------- */

function $editorIsEmpty() {
  const root = $getRoot();
  return root.getTextContent().trim() === '' && root.getChildren().every((n) => n.getType() === 'paragraph' && n.getChildrenSize() === 0);
}

function $replaceContent(editor, html) {
  const dom = new DOMParser().parseFromString(html, 'text/html');
  const nodes = $generateNodesFromDOM(editor, dom).filter((n) => !($isElementNode(n) && n.getType() === 'paragraph' && n.getTextContent().trim() === '' && n.getChildrenSize() === 0));
  const root = $getRoot();
  root.clear();
  nodes.forEach((n) => {
    if ($isElementNode(n) || $isDecoratorNode(n)) root.append(n);
    else root.append($createParagraphNode().append(n));
  });
  if (!root.getChildrenSize()) root.append($createParagraphNode());
  root.selectStart();
}

/* ---------- the panel ---------- */

let nextId = 1;
const msg = (m) => ({ id: nextId++, ...m });

/* Attachment card: document icon with the file type, name truncated in the middle, size underneath */
function fileKind(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  return ext === 'pdf' ? 'PDF' : ext === 'docx' || ext === 'doc' ? 'DOCX' : ext.toUpperCase().slice(0, 4) || 'FILE';
}
function fileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function splitName(name) {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  const tail = base.slice(-6) + ext;
  const head = base.slice(0, -6);
  return head ? [head, tail] : [base + ext, ''];
}
function FileCard({ file, onRemove, compact }) {
  const [head, tail] = splitName(file.name);
  const sub = [fileKind(file.name) === 'PDF' ? 'PDF document' : 'Word document', fileSize(file.size)].filter(Boolean).join(' · ');
  return (
    <div className={`te-mira-filecard${compact ? ' is-compact' : ''}`} title={file.name}>
      <span className="te-mira-filecard-icon" aria-hidden="true">
        <svg width="20" height="18" viewBox="0 0 20 18" fill="none">
          <path d="M2 2h16M2 6.5h16M2 11h16M2 15.5h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <b>{fileKind(file.name)}</b>
      </span>
      <span className="te-mira-filecard-text">
        <span className="te-mira-filecard-name">
          <span className="te-mira-filecard-head">{head}</span>
          {tail && <span className="te-mira-filecard-tail">{tail}</span>}
        </span>
        <span className="te-mira-filecard-sub">{sub}</span>
      </span>
      {onRemove && (
        <button type="button" className="te-mira-icon-btn is-small te-mira-filecard-x" aria-label="Remove attachment" onClick={onRemove}>
          <I name="close" size={14} />
        </button>
      )}
    </div>
  );
}

export default function MiraPanel({ open, onClose, subject, onSubject, onToast }) {
  const [editor] = useLexicalComposerContext();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(null); // draft shown in the full preview
  const [confirm, setConfirm] = useState(null); // draft waiting for "Replace?"
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const bodyRef = useRef(null);
  // Conversation memory: what we're waiting for and the last draft's inputs
  const conv = useRef({ pending: null, awaiting: null, last: null, brief: null }); // brief: the 'describe it' questionnaire in progress

  const push = (m) => {
    const full = msg(m);
    setMessages((ms) => [...ms, full]);
    return full.id;
  };
  const patch = (id, fn) => setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, ...fn(m) } : m)));

  const greet = () => {
    conv.current = { pending: null, awaiting: null, last: null };
    setMessages([msg({ from: 'user', text: 'Draft my message' }), msg({ from: 'mira', text: GREETING_MESSAGE })]);
  };

  // First open: "Draft my message" → how to start
  useEffect(() => {
    if (!open) return undefined;
    if (!messages.length) greet();
    const t = setTimeout(() => inputRef.current?.focus(), 260);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  /* --- generating a draft: show the steps, then the reply + preview card --- */
  const stepDone = useRef({});
  const runGenerate = (params, stepName, stepsKind = params.kind) => {
    setBusy(true);
    const steps = stepsFor(stepsKind, stepName);
    const id = push({ from: 'mira', working: true, steps });
    conv.current.last = params;
    conv.current.awaiting = null;
    conv.current.pending = null;
    const onDone = () => {
      let result;
      try {
        result = generate(params);
      } catch (e) {
        console.error(e);
        patch(id, () => ({ working: false, text: "Sorry, I couldn't build that draft. Try describing it again or attach another file." }));
        setBusy(false);
        return;
      }
      const html = params.brand ? withBrandKit(result.html, params.opts?.brief?.lang) : result.html;
      const reply = params.brand && params.kind === 'brief' ? result.reply.replace(/ Review the preview/, ` The **${BRAND_KIT.company}** brand kit is in: header on top, and the footer with the sender address and the unsubscribe link in your brand style. Review the preview`) : result.reply;
      patch(id, () => ({ working: false, text: reply, draft: { subject: result.subject, html }, applied: false }));
      setBusy(false);
    };
    stepDone.current[id] = onDone; // called by ProcessingDetails when the steps finish
  };

  /* --- sending --- */
  const send = async () => {
    const text = draft.trim();
    if (busy || (!text && !file)) return;
    const theFile = file;
    push({ from: 'user', text: text || (theFile ? 'Use this document' : ''), file: theFile ? { name: theFile.name, size: theFile.size } : null });
    setDraft('');
    setFile(null);

    let doc = null;
    if (theFile) {
      setBusy(true);
      try {
        const parsed = await parseDocument(theFile);
        doc = { ...parsed, name: theFile.name };
      } catch (e) {
        setBusy(false);
        push({ from: 'mira', text: `I couldn't open **${theFile.name}**. Make sure it's a Word (.docx) or PDF file that opens on your computer, then try again.` });
        return;
      }
      setBusy(false);
    }

    const c = conv.current;

    // Answering the "describe it" questionnaire (free-text step)
    if (c.brief && c.awaiting === 'briefDetails' && !doc) {
      c.brief.details = /^(skip|no|none|nothing|n\/a|nada|no s[eé]|salta)\b/i.test(text) ? '' : text;
      c.awaiting = null;
      askBrief('lang');
      return;
    }

    // Waiting for "what should change" on a past Outreach
    if (c.awaiting === 'outreachChanges' && !doc) {
      if (!hasChanges(text)) {
        // Vague answer ("new announcement", "the date") → ask for the detail, stay on this step
        const t = text.toLowerCase();
        const ask = /announc|news|headline|topic/.test(t)
          ? "Sure. What's the new announcement? Tell me the news in a sentence, e.g. \"Acme Corp opens a design hub in Austin and creates 120 jobs\". You can also add a new date, a line to mention or a tone."
          : /date|when|day/.test(t)
            ? 'Which date should it say? For example "November 20, 2026".'
            : /tone|voice|formal|friendly|casual/.test(t)
              ? 'Which tone do you want: more formal or more friendly?'
              : "Tell me the change itself so I can apply it. For example: \"New announcement: …\", \"Update the date to …\", \"Mention that …\", \"Make it shorter\", or \"keep it as is\".";
        push({ from: 'mira', text: ask });
        return;
      }
      runGenerate({ ...c.pending, kind: 'outreach', text }, PAST_OUTREACH.find((o) => o.id === c.pending.outreachId)?.name);
      return;
    }

    const intent = detectIntent(text, !!doc);

    // Template chosen, waiting for the content to fit into it (a document or a description)
    // Content for the chosen Template: a document (even if the note mentions "the template") or a description
    if (c.awaiting === 'templateContent' && (intent !== 'template' || (doc && !templateMentioned(text))) && (doc || text.length >= 15)) {
      c.awaiting = null;
      runGenerate({ kind: 'template', templateId: c.pending.templateId, text, doc }, TEMPLATES.find((t) => t.id === c.pending.templateId)?.name);
      return;
    }

    if (intent === 'template') {
      c.awaiting = null;
      const content = stripInstructions(text).replace(/\b(use|follow|with|the|a|an|this|that|template)\b/gi, '').trim();
      c.pending = { kind: 'template', text, doc, hasContent: !!doc || content.length >= 25 };
      // The message already names a Template: use it straight away, no picker
      const named = templateMentioned(text);
      if (named) {
        const name = TEMPLATES.find((t) => t.id === named)?.name;
        if (c.pending.hasContent) {
          runGenerate({ ...c.pending, templateId: named }, name);
        } else {
          runGenerate({ kind: 'templatePreview', templateId: named }, name);
          c.last = null;
          c.pending = { kind: 'template', templateId: named };
          c.awaiting = 'templateContent';
        }
        return;
      }
      push({
        from: 'mira',
        text: doc ? `I'll use **${doc.name}** as the content. Which Template should I follow?` : 'Which Template should I follow?',
        decision: { question: 'Select a Template', options: TEMPLATES.map((t) => ({ id: t.id, label: t.name })), selected: null, preselect: templateMentioned(text), kind: 'template', searchable: true },
      });
      return;
    }
    if (intent === 'outreach') {
      c.pending = { kind: 'outreach', text, doc };
      push({
        from: 'mira',
        text: 'Which past Outreach should I use as the reference?',
        decision: { question: 'Select an Outreach', options: PAST_OUTREACH.map((o) => ({ id: o.id, label: o.name, hint: o.hint })), selected: null, preselect: outreachMentioned(text), kind: 'outreach' },
      });
      return;
    }
    if (intent === 'document') {
      runGenerate({ kind: 'document', text: '', doc, opts: { name: doc.name } }, doc.name);
      return;
    }

    const startsNew = /\b(?:(?:i want to|i need to|i'd like to|help me|can you|could you|please|quiero|necesito|me gustar[ií]a|ay[uú]dame a)\s+)?(?:write|draft|create|prepare|escribir|redactar|crear|preparar|hacer)\s+(?:me\s+)?(?:a|an|the|un|una|el|la)\s+(?:\w+\s+)?(?:pitch|email|e-mail|outreach|message|press release|invitation|correo|mensaje|comunicado|invitaci[oó]n)\b/i.test(text) || /\b(?:new|another|different|otro|otra|nuevo|nueva)\s+(?:pitch|email|outreach|message|draft|correo|mensaje)\b/i.test(text);

    // A follow-up on the current draft (no file, no new starting point)
    if (c.last && intent !== 'tooShort' && !doc && !startsNew) {
      const { opts, notes } = refineOptions(text, c.last);
      const last = c.last;
      if (last.kind === 'document') {
        const prevHtml = [...messages].reverse().find((m) => m.draft)?.draft.html || last.doc.html;
        runGenerate({ ...last, text, opts: { ...last.opts, prevHtml } }, last.doc.name, 'documentEdit');
        return;
      }
      if (last.kind === 'outreach') {
        runGenerate({ ...last, text: `${last.text} ${text}`.trim(), opts }, PAST_OUTREACH.find((o) => o.id === last.outreachId)?.name);
      } else if (last.kind === 'prompt') {
        runGenerate({ ...last, text: notes.length ? last.text : `${last.text} ${text}`, opts }, null);
      } else if (last.kind === 'brief') {
        const brief = { ...last.opts.brief, details: notes.length ? last.opts.brief.details : `${last.opts.brief.details} ${text}`.trim() };
        runGenerate({ ...last, opts: { ...opts, brief } }, OUTREACH_TYPES.find((t) => t.id === brief.type)?.label.toLowerCase());
      } else {
        runGenerate({ ...last, text: `${last.text} ${text}`.trim(), opts }, last.kind === 'template' ? TEMPLATES.find((t) => t.id === last.templateId)?.name : last.doc?.name);
      }
      return;
    }

    if (intent === 'tooShort') {
      push({ from: 'mira', text: "Tell me a bit more: what's the story, who it's for and the key points you want in the email. Or attach a document, name a Template, or point me to a past Outreach." });
      return;
    }
    // Describe it: a short questionnaire first, then the full email
    c.brief = { text, type: null, goal: null, details: '', lang: null };
    c.last = null;
    askBrief('type');
  };

  // The questionnaire, one question at a time. Answers Mira can infer are preselected, never skipped.
  const askBrief = (step) => {
    const c = conv.current;
    const b = c.brief;
    if (step === 'type') {
      push({
        from: 'mira',
        text: 'Happy to. A few quick questions so the email fits what you need.',
        decision: { question: 'What kind of outreach is this?', options: OUTREACH_TYPES, selected: null, preselect: inferType(b.text), kind: 'brief:type' },
      });
    } else if (step === 'goal') {
      push({ from: 'mira', decision: { question: "What's the main goal of this email?", options: GOALS, selected: null, preselect: inferGoal(b.text, b.type), kind: 'brief:goal' } });
    } else if (step === 'details') {
      const have = { when: findWhen(b.text)[0], where: findWhere(b.text), audience: findAudience(b.text) };
      const missing = [!have.when && (b.type === 'event' ? 'when it takes place (date and time)' : 'the date that matters'), !have.where && (b.type === 'event' ? 'where it takes place' : 'where it happens or which market'), !have.audience && 'who the audience is (which journalists, outlets or beat)'].filter(Boolean);
      const got = [have.when && `the date (${have.when})`, have.where && `the place (${have.where})`, have.audience && `the audience (${have.audience})`].filter(Boolean);
      c.awaiting = 'briefDetails';
      push({
        from: 'mira',
        text: `${got.length ? `I already have ${got.join(', ')}. ` : ''}${missing.length ? `Tell me ${missing.join(', ')}, plus anything the reader must know (speakers, key numbers, embargo). ` : 'Anything else the reader must know? Speakers, key numbers, embargo… '}Write it as a sentence or two, or say "skip".`,
      });
    } else if (step === 'lang') {
      push({ from: 'mira', decision: { question: 'Which language should I write it in?', options: LANGS, selected: null, preselect: inferLang(b.text), kind: 'brief:lang' } });
    } else if (step === 'brand') {
      push({
        from: 'mira',
        text: 'Last one, so the draft comes out ready to apply.',
        decision: {
          intro: `I see a **brand kit** in your account assets:\n${BRAND_KIT.assets.map((a) => `- ${a.label}: ${a.hint}`).join('\n')}`,
          question: 'Want me to use them in this email?',
          options: [
            { id: 'yes', label: 'Yes, use them.' },
            { id: 'no', label: 'No, keep it plain.' },
          ],
          selected: null,
          kind: 'brief:brand',
        },
      });
    } else if (step === 'generate') {
      const brief = { ...b };
      c.brief = null;
      runGenerate({ kind: 'brief', text: brief.text, brand: brief.brand === 'yes', opts: { brief } }, OUTREACH_TYPES.find((t) => t.id === brief.type)?.label.toLowerCase(), brief.brand === 'yes' ? 'briefBrand' : 'brief');
    }
  };

  const onDecision = (id, value) => {
    patch(id, (m) => ({ decision: { ...m.decision, selected: value } }));
    const c = conv.current;
    const m = messages.find((x) => x.id === id);
    if (m?.decision.kind?.startsWith('brief:') && c.brief) {
      const key = m.decision.kind.slice(6);
      c.brief[key] = value;
      askBrief({ type: 'goal', goal: 'details', lang: 'brand', brand: 'generate' }[key]);
      return;
    }
    if (m?.decision.kind === 'template') {
      const name = TEMPLATES.find((t) => t.id === value)?.name;
      if (c.pending?.hasContent) {
        runGenerate({ ...c.pending, templateId: value }, name);
      } else {
        // No content yet: show the Template itself, then wait for a document or a description
        runGenerate({ kind: 'templatePreview', templateId: value }, name);
        c.last = null; // the next message is content to fit, not a refinement
        c.pending = { kind: 'template', templateId: value };
        c.awaiting = 'templateContent';
      }
      return;
    }
    // Outreach: did the first message already say what to change?
    const o = PAST_OUTREACH.find((x) => x.id === value);
    c.pending = { ...c.pending, outreachId: value };
    if (hasChanges(c.pending.text || '')) {
      runGenerate({ ...c.pending, kind: 'outreach' }, o?.name);
    } else {
      c.awaiting = 'outreachChanges';
      push({ from: 'mira', text: `Got it, **${o?.name}**. What should change for this one? For example a new announcement, the date or the tone. Or say "keep it as is".` });
    }
  };

  /* --- inline corrections: "Ask for changes" on selected text --- */
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  useEffect(() => {
    const onInline = (e) => {
      const { text, request, points } = e.detail;
      if (!messagesRef.current.length) conv.current = { pending: null, awaiting: null, last: null, brief: null }; // start straight from the selection, no intro
      const excerpt = text.length > 220 ? `${text.slice(0, 220).trim()}…` : text;
      push({ from: 'user', text: request, quote: excerpt });
      setBusy(true);
      const id = push({ from: 'mira', working: true, steps: inlineSteps(request) });
      stepDone.current[id] = () => {
        const r = rewriteInline(text, request);
        patch(id, () => ({ working: false, text: r.note || inlineReply(r.did), inline: { before: r.before, after: r.after, points, request }, inlineState: r.note ? 'discarded' : null }));
        if (r.note) clearHighlight();
        setBusy(false);
      };
      setTimeout(() => inputRef.current?.focus(), 300);
    };
    window.addEventListener(MIRA_INLINE_EVENT, onInline);
    return () => window.removeEventListener(MIRA_INLINE_EVENT, onInline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyInline = (m) => {
    const before = editor.getEditorState();
    let ok = false;
    editor.update(() => {
      const { anchor, focus } = m.inline.points;
      if (!$getNodeByKey(anchor.key) || !$getNodeByKey(focus.key)) return;
      const sel = $createRangeSelection();
      sel.anchor.set(anchor.key, anchor.offset, anchor.type);
      sel.focus.set(focus.key, focus.offset, focus.type);
      if (sel.getTextContent() !== m.inline.before) return; // the text moved on since the proposal
      $setSelection(sel);
      sel.insertText(m.inline.after);
      ok = true;
    });
    clearHighlight();
    if (!ok) {
      patch(m.id, () => ({ inlineState: 'stale' }));
      return;
    }
    patch(m.id, () => ({ inlineState: 'applied' }));
    onToast?.({
      text: 'Change applied',
      action: {
        label: 'Undo',
        onClick: () => {
          editor.setEditorState(before);
          patch(m.id, () => ({ inlineState: null }));
        },
      },
    });
  };
  const discardInline = (m) => {
    clearHighlight();
    patch(m.id, () => ({ inlineState: 'discarded' }));
  };

  /* --- applying --- */
  const applyNow = (m) => {
    const before = { state: editor.getEditorState(), subject: subject || '' }; // for Undo
    editor.update(() => $replaceContent(editor, m.draft.html));
    onSubject?.(m.draft.subject);
    patch(m.id, () => ({ applied: true }));
    setConfirm(null);
    setFull(null);
    const noteId = push({ from: 'mira', text: 'Applied. Review the subject and content in the editor. For specific corrections, select the paragraph or section you want to change and ask me from there.' });
    onToast?.({
      text: 'Content applied',
      action: {
        label: 'Undo',
        onClick: () => {
          editor.setEditorState(before.state);
          onSubject?.(before.subject);
          patch(m.id, () => ({ applied: false }));
          patch(noteId, () => ({ text: 'Undone. The editor and the subject are back to how they were. The draft is still here whenever you want to apply it.' }));
        },
      },
    });
  };
  const apply = (m) => {
    if (m.applied) return;
    const empty = editor.getEditorState().read($editorIsEmpty);
    if (empty) applyNow(m);
    else setConfirm(m);
  };
  const copy = async (m) => {
    try {
      const text = new DOMParser().parseFromString(m.draft.html, 'text/html').body.innerText;
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([m.draft.html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
      onToast?.('Content copied');
    } catch {
      // Fallback (older browsers / no clipboard permission): plain text through a hidden textarea
      try {
        const ta = document.createElement('textarea');
        ta.value = new DOMParser().parseFromString(m.draft.html, 'text/html').body.textContent.replace(/\n{3,}/g, '\n\n').trim();
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        onToast?.(ok ? 'Content copied' : "Couldn't copy");
      } catch {
        onToast?.("Couldn't copy");
      }
    }
  };

  const onFiles = (files) => {
    const f = files?.[0];
    if (!f) return;
    if (!/\.(docx|pdf)$/i.test(f.name)) {
      onToast?.('Attach a Word (.docx) or PDF file');
      return;
    }
    setFile(f);
    inputRef.current?.focus();
  };

  return (
    <div className={`te-mira-wrap${open ? ' is-open' : ''}`} inert={!open ? '' : undefined} aria-hidden={!open}>
      <aside
        id={MIRA_PANEL_ID}
        className={`te-mira${dragging ? ' is-dragging' : ''}`}
        aria-label="Mira Companion"
        onKeyDown={(e) => e.key === 'Escape' && !full && !confirm && onClose()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        <header className="te-mira-head">
          <div className="te-mira-title">
            <MiraLogo />
            <h2>Mira Companion</h2>
          </div>
          <div className="te-mira-head-actions">
            <button type="button" className="te-mira-icon-btn" aria-label="New conversation" title="New conversation" onClick={greet}>
              <I name="newChat" size={20} />
            </button>
            <button type="button" className="te-mira-icon-btn" aria-label="History" title="History">
              <I name="history" size={20} />
            </button>
            <button type="button" className="te-mira-icon-btn" aria-label="Close Mira Companion" title="Close" onClick={onClose}>
              <I name="close" size={20} />
            </button>
          </div>
        </header>

        <div className="te-mira-body" ref={bodyRef}>
          {messages.map((m) =>
            m.from === 'user' ? (
              <div key={m.id} className="te-mira-user">
                {m.file && <FileCard file={m.file} compact />}
                {m.quote && <span className="te-mira-quote">“{m.quote}”</span>}
                {m.text}
              </div>
            ) : (
              <div key={m.id} className="te-mira-reply">
                {m.steps && (
                  <ProcessingDetails
                    steps={m.steps}
                    working={!!m.working}
                    onDone={() => {
                      const fn = stepDone.current[m.id];
                      delete stepDone.current[m.id];
                      fn?.();
                    }}
                  />
                )}
                {m.text && <RichText text={m.text} />}
                {m.decision && <DecisionBox question={m.decision.question} intro={m.decision.intro} options={m.decision.options} selected={m.decision.selected} preselect={m.decision.preselect} searchable={m.decision.searchable} onSubmit={(v) => onDecision(m.id, v)} />}
                {m.draft && <PreviewCard draft={m.draft} applied={m.applied} onApply={() => apply(m)} onOpen={() => setFull(m)} onCopy={() => copy(m)} />}
                {m.inline && <InlineCard inline={m.inline} state={m.inlineState} onApply={() => applyInline(m)} onDiscard={() => discardInline(m)} />}
                {!m.working && (m.text || m.draft) && (
                  <div className="te-mira-reply-actions">
                    {[
                      ['thumbUp', 'Good response'],
                      ['thumbDown', 'Bad response'],
                      ['copy', 'Copy'],
                      ['retry', 'Regenerate'],
                    ].map(([icon, label]) => (
                      <button key={icon} type="button" className="te-mira-icon-btn is-small" aria-label={label} title={label} onClick={icon === 'copy' && m.draft ? () => copy(m) : undefined}>
                        <I name={icon} size={15} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
          {busy && !messages[messages.length - 1]?.working && (
            <div className="te-mira-details is-working" aria-live="polite">
              <span className="te-spinner te-mira-spinner" aria-hidden="true" /> <span className="te-mira-step-live">Reading your file…</span>
            </div>
          )}
        </div>

        <div className="te-mira-foot">
          <div className={`te-mira-input${file ? ' has-file' : ''}`}>
            {file && (
              <div className="te-mira-attachment">
                <FileCard file={file} onRemove={() => setFile(null)} />
              </div>
            )}
            <textarea
              ref={inputRef}
              rows={2}
              value={draft}
              placeholder={file ? 'Add instructions, or just send the file' : 'Describe your message, attach a document or ask for changes…'}
              aria-label="Message Mira"
              disabled={busy}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button type="button" className="te-mira-icon-btn te-mira-attach" aria-label="Attach a Word or PDF file" title="Attach a Word or PDF file" onClick={() => fileRef.current?.click()}>
              <I name="clip" size={18} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              hidden
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button type="button" className="te-mira-send" aria-label="Send" disabled={busy || (!draft.trim() && !file)} onClick={send}>
              <I name="arrow" size={18} />
            </button>
          </div>
          <p className="te-mira-disclaimer">
            Mira can make mistakes. Use <I name="thumbUp" size={12} /> or <I name="thumbDown" size={12} /> to let us know how it did.
          </p>
        </div>
      </aside>

      {full && <FullPreview draft={full.draft} applied={full.applied} onClose={() => setFull(null)} onApply={() => apply(full)} />}
      {confirm && <ReplaceConfirm onCancel={() => setConfirm(null)} onConfirm={() => applyNow(confirm)} />}
    </div>
  );
}
