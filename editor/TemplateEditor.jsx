import { useEffect, useRef, useState } from 'react';
import emptyTemplateIllustration from './assets/empty-template.svg';
import EmailLayoutMenu from './toolbar/EmailLayoutMenu';
import FooterPlugin, { FooterNode } from './EmailFooter';
import MiraPanel, { MIRA_PANEL_ID } from './MiraPanel';
import MiraSelectionPlugin from './plugins/MiraSelectionPlugin';
import TestGuide, { useFirstVisit } from './TestGuide';
import { MIRA_INLINE_EVENT } from './mira/inline';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { AutoFocusPlugin } from '@lexical/react/LexicalAutoFocusPlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HeadingNode, QuoteNode, $createHeadingNode } from '@lexical/rich-text';
import { ListNode, ListItemNode } from '@lexical/list';
import { LinkNode } from '@lexical/link';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import {
  $createHorizontalRuleNode,
  $isHorizontalRuleNode,
  HorizontalRuleNode,
} from '@lexical/react/LexicalHorizontalRuleNode';
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table';
import { HEADER_CELL_COLOR } from './plugins/TableControlsPlugin';
import {
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  CHECK_LIST,
  HEADING,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  ORDERED_LIST,
  QUOTE,
  STRIKETHROUGH,
  UNORDERED_LIST,
} from '@lexical/markdown';
import { $generateHtmlFromNodes } from '@lexical/html';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
} from 'lexical';

import { VariableNode, $createVariableNode } from './nodes/VariableNode';
import { ImageNode } from './nodes/ImageNode';
import { BlockImageNode } from './nodes/BlockImageNode';
import { LayoutContainerNode, LayoutItemNode } from './nodes/LayoutNodes';
import VariablePlugin from './plugins/VariablePlugin';
import PlaceholderPlugin from './plugins/PlaceholderPlugin';
import DraggableBlockPlugin from './plugins/DraggableBlockPlugin';
import TextToolbarPlugin from './toolbar/TextToolbarPlugin';
import AddElementPlugin, { ToolbarAddElement } from './plugins/AddElementPlugin';
import BlockKeyboardPlugin from './plugins/BlockKeyboardPlugin';
import KeyboardNavPlugin from './plugins/KeyboardNavPlugin';
import TableControlsPlugin from './plugins/TableControlsPlugin';
import TableResizePlugin from './plugins/TableResizePlugin';
import ColumnPlaceholdersPlugin from './plugins/ColumnPlaceholdersPlugin';
import ColumnResizePlugin from './plugins/ColumnResizePlugin';
import ColumnLayoutPlugin from './plugins/ColumnLayoutPlugin';
import BlockMergePlugin from './plugins/BlockMergePlugin';
import CellPlaceholderPlugin from './plugins/CellPlaceholderPlugin';
import PastePlugin, { TOAST_EVENT } from './paste/PastePlugin';
import { HTML_IMPORT } from './paste/htmlImport';
import { Icon } from './icons';

const STORAGE_KEY = 'outreach-template-draft';

// Typing --- on an empty line turns it into a divider (Notion/Markdown habit).
const DIVIDER = {
  dependencies: [HorizontalRuleNode],
  export: (node) => ($isHorizontalRuleNode(node) ? '---' : null),
  regExp: /^(---|\*\*\*|___)\s?$/,
  replace: (parentNode, _children, _match, isImport) => {
    const line = $createHorizontalRuleNode();
    if (isImport || parentNode.getNextSibling() != null) parentNode.replace(line);
    else parentNode.insertBefore(line);
    line.selectNext();
  },
  type: 'element',
};

const TRANSFORMERS = [
  DIVIDER,
  HEADING,
  QUOTE,
  CHECK_LIST,
  UNORDERED_LIST,
  ORDERED_LIST,
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
];

// recipient_email matches the Send simulation's recipient (footer)
const SAMPLE_VALUES = { recipient_email: 'alex.morgan@example.com', first_name: 'Alex', last_name: 'Morgan', outlet: 'The Daily Tech' };

const theme = {
  paragraph: 'te-p',
  heading: { h1: 'te-h1', h2: 'te-h2', h3: 'te-h3' },
  quote: 'te-quote',
  link: 'te-link-text',
  hr: 'te-hr',
  table: 'te-table',
  tableRow: 'te-tr',
  tableCell: 'te-td',
  tableCellHeader: 'te-th',
  tableCellSelected: 'te-td-selected',
  tableSelection: 'te-table-selection',
  hrSelected: 'te-hr-selected',
  list: {
    ul: 'te-ul',
    ol: 'te-ol',
    listitem: 'te-li',
    listitemChecked: 'te-li-checked',
    listitemUnchecked: 'te-li-unchecked',
    nested: { listitem: 'te-li-nested' },
  },
  text: {
    bold: 'te-bold',
    italic: 'te-italic',
    underline: 'te-underline',
    strikethrough: 'te-strike',
    underlineStrikethrough: 'te-underline-strike',
  },
};

// Starts empty: just the "Start your pitch…" placeholder on the first line.
function $initialContent() {
  $getRoot().append($createParagraphNode());
}

function readDraft() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/* ---------- Top chrome ---------- */

function SaveButton({ onSaved }) {
  const [editor] = useLexicalComposerContext();
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(editor.getEditorState().toJSON()));
    } catch {
      /* storage unavailable — still confirm, it's a prototype */
    }
    onSaved();
  };
  return (
    <div className="te-split">
      <button type="button" className="te-split-main" onClick={save}>
        Save
      </button>
      <button type="button" className="te-split-caret" aria-label="More save options">
        <Icon name="caret" size={18} />
      </button>
    </div>
  );
}

/* ---------- Edit / Preview ---------- */

function ModeToggle({ mode, onChange }) {
  return (
    <div className="te-toggle" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'edit'}
        className={mode === 'edit' ? 'is-active' : ''}
        onClick={() => onChange('edit')}
      >
        <Icon name="pencil" size={14} /> Edit
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'preview'}
        className={mode === 'preview' ? 'is-active' : ''}
        onClick={() => onChange('preview')}
      >
        <Icon name="eye" size={15} /> Preview
      </button>
    </div>
  );
}

// Preview widths: desktop = the template card, mobile = the common 375px email viewport.
function DeviceToggle({ device, onChange }) {
  return (
    <div className="te-toggle te-toggle-icon" role="tablist" aria-label="Preview device">
      {[
        { key: 'desktop', label: 'Desktop preview' },
        { key: 'mobile', label: 'Mobile preview' },
      ].map((d) => (
        <button
          key={d.key}
          type="button"
          role="tab"
          aria-label={d.label}
          title={d.label}
          aria-selected={device === d.key}
          className={device === d.key ? 'is-active' : ''}
          onClick={() => onChange(d.key)}
        >
          <Icon name={d.key} size={18} />
        </button>
      ))}
    </div>
  );
}

const CANVAS_COPY = {
  edit: {
    title: 'Build Your Template',
    hint: 'Shape a reusable pitch with images, tables, columns and more',
  },
  // Create Outreach, step 1: the editor sits in the "Default Message" card
  outreach: {
    title: 'Default Message',
    hint: null,
  },
  preview: {
    title: 'Preview Your Template',
    hint: 'A close look at what your recipients will see',
  },
};

// "Draft with AI" (Mira): gradient outline, text and wand icon (Fjord wand). Opens Mira Companion.
function DraftWithAiButton({ active, onClick }) {
  return (
    <button
      type="button"
      className={`te-ai-btn${active ? ' is-active' : ''}`}
      aria-expanded={active}
      aria-controls={MIRA_PANEL_ID}
      onClick={onClick}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M5.56296 3.79409L6.59164 4.37015C6.73254 4.44905 6.88832 4.29327 6.80942 4.15237L6.23336 3.12369L6.80942 2.09501C6.88832 1.95411 6.73254 1.79833 6.59164 1.87723L5.56296 2.45329L4.53428 1.87723C4.39339 1.79833 4.2376 1.95411 4.31651 2.09501L4.89257 3.12369L4.31651 4.15237C4.2376 4.29327 4.39339 4.44905 4.53428 4.37015L5.56296 3.79409ZM12.8764 9.76671L11.8477 9.19065C11.7068 9.11175 11.551 9.26753 11.6299 9.40843L12.206 10.4371L11.6299 11.4658C11.551 11.6067 11.7068 11.7625 11.8477 11.6836L12.8764 11.1075L13.9051 11.6836C14.046 11.7625 14.2017 11.6067 14.1228 11.4658L13.5468 10.4371L14.1228 9.40843C14.2017 9.26753 14.046 9.11175 13.9051 9.19065L12.8764 9.76671ZM14.1228 2.09501C14.2017 1.95411 14.046 1.79833 13.9051 1.87723L12.8764 2.45329L11.8477 1.87723C11.7068 1.79833 11.551 1.95411 11.6299 2.09501L12.206 3.12369L11.6299 4.15237C11.551 4.29327 11.7068 4.44905 11.8477 4.37015L12.8764 3.79409L13.9051 4.37015C14.046 4.44905 14.2017 4.29327 14.1228 4.15237L13.5468 3.12369L14.1228 2.09501ZM9.74989 4.82406C9.51221 4.58637 9.12825 4.58637 8.89057 4.82406L1.77827 11.9364C1.54058 12.174 1.54058 12.558 1.77827 12.7957L3.20439 14.2218C3.44207 14.4595 3.82603 14.4595 4.06371 14.2218L11.1699 7.1156C11.4076 6.87791 11.4076 6.49396 11.1699 6.25627L9.74989 4.82406ZM9.12216 8.16995L7.83012 6.87791L9.31718 5.39085L10.6092 6.68289L9.12216 8.16995Z"
          fill="url(#te-ai-wand-gradient)"
        />
        <defs>
          <linearGradient id="te-ai-wand-gradient" x1="1.6" y1="14.39" x2="14.14" y2="14.39" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8B49A0" />
            <stop offset="1" stopColor="#497C9F" />
          </linearGradient>
        </defs>
      </svg>
      <span className="te-ai-btn-label">Draft with AI</span>
    </button>
  );
}

function CanvasBar({ flow, mode, onModeChange, device, onDeviceChange, miraOpen, onDraftWithAi }) {
  const barRef = useRef(null);
  const copy = CANVAS_COPY[flow === 'outreach' ? 'outreach' : mode === 'preview' ? 'preview' : 'edit'];

  // The fixed toolbar sticks right under this bar, so it needs the bar's real height
  // (the hint can wrap to two lines on narrow screens).
  useEffect(() => {
    const bar = barRef.current;
    const canvas = bar?.closest('.te-canvas');
    if (!bar || !canvas) return undefined;
    const sync = () => canvas.style.setProperty('--te-canvas-bar-h', `${bar.offsetHeight}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="te-canvas-bar" ref={barRef}>
      <div className="te-canvas-heading">
        <div className="te-canvas-title-row">
          <h2 className="te-canvas-title">{copy.title}</h2>
          {flow === 'outreach' && <DraftWithAiButton active={miraOpen} onClick={onDraftWithAi} />}
        </div>
        {copy.hint && <p className="te-canvas-hint">{copy.hint}</p>}
      </div>
      <div className="te-canvas-actions">
        {/* Outreach step 1 has no Edit / Preview: it's always the editor */}
        {flow !== 'outreach' && (
          <>
            {mode === 'preview' && <DeviceToggle device={device} onChange={onDeviceChange} />}
            <ModeToggle mode={mode} onChange={onModeChange} />
          </>
        )}
      </div>
    </div>
  );
}

// Nothing written yet: only blank paragraphs / headings / quotes (no text, image, table, divider…).
const $isTemplateEmpty = () =>
  $getRoot()
    .getChildren()
    .every((block) => $isElementNode(block) && !block.isInline() && ['paragraph', 'heading', 'quote'].includes(block.getType()) && block.getChildrenSize() === 0);

// Shown in Preview when the template has no content yet: explains why it's blank.
function PreviewEmptyState() {
  return (
    <div className="te-preview-empty">
      <img src={emptyTemplateIllustration} width="160" height="160" alt="" aria-hidden="true" />
      <h3 className="te-preview-empty-title">Nothing to Preview Yet</h3>
      <p className="te-preview-empty-text">Your template is empty. Start writing your outreach in Edit mode to see how it will look.</p>
    </div>
  );
}

// The template as recipients get it: exported HTML with variables filled with sample values.
const $recipientHtml = (editor) =>
  $generateHtmlFromNodes(editor, null).replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (m, key) => SAMPLE_VALUES[key] ?? m);

function PreviewPane() {
  const [editor] = useLexicalComposerContext();
  const [html, setHtml] = useState('');
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    editor.getEditorState().read(() => {
      setEmpty($isTemplateEmpty());
      setHtml($recipientHtml(editor));
    });
  }, [editor]);

  if (empty) return <PreviewEmptyState />;
  return <div className="te-preview" dangerouslySetInnerHTML={{ __html: html }} />;
}

// Cells export with the editor's look: our borders, the header's default aqua (Lexical's own
// default is grey) and no fixed pixel widths, so the table fills the preview width (also on mobile).
const HTML_EXPORT = new Map([
  // Dragged column widths export as percentages, so the table keeps its proportions and still
  // fits any width (desktop, mobile, email clients).
  [
    TableNode,
    (editor, node) => {
      const output = node.exportDOM(editor);
      const { after } = output;
      return {
        ...output,
        after: (el) => {
          const out = after ? after(el) : el;
          const table = out && (out.tagName === 'TABLE' ? out : out.querySelector?.('table'));
          const cols = table ? [...table.querySelectorAll('col')] : [];
          const widths = cols.map((c) => parseFloat(c.style.width) || 0);
          const sum = widths.reduce((a, b) => a + b, 0);
          if (sum > 0) cols.forEach((c, i) => (c.style.width = `${((widths[i] / sum) * 100).toFixed(2)}%`));
          return out;
        },
      };
    },
  ],
  [
    TableCellNode,
    (editor, node) => {
      const output = node.exportDOM(editor);
      const el = output.element;
      if (el instanceof HTMLElement) {
        el.style.removeProperty('border');
        el.style.removeProperty('width');
        if (!node.getBackgroundColor() && node.hasHeader()) el.style.backgroundColor = HEADER_CELL_COLOR;
      }
      return output;
    },
  ],
]);

// Placeholder for the template picker: shown in the toolbar, no interaction yet.
function SelectTemplateButton() {
  return (
    <span className="te-add-element te-tb-add-btn te-select-template">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="1" />
        <path d="M10 4v16M10 12h10" />
      </svg>
      Select Template
    </span>
  );
}

// "Send": the composed email as received in Gmail / Outlook / Yahoo.
/* ---------- Create Outreach (step 1) ---------- */

const OUTREACH_STEPS = ['Compose Message', 'Add Recipients', 'Personalize (Optional)', 'Review'];

function Stepper({ current = 0 }) {
  return (
    <nav className="te-stepper" aria-label="Outreach steps">
      <ol>
        {OUTREACH_STEPS.map((label, i) => (
          <li key={label} className={i === current ? 'is-current' : ''} aria-current={i === current ? 'step' : undefined}>
            <span className="te-step-num">{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const SUBJECT_MAX = 320;
const SENDERS = ['Press Team', 'Media Relations', 'Communications Desk'];

// Collapsible card with the sender and subject of the outreach.
function MessageSettings({ sender, setSender, subject, setSubject }) {
  const [open, setOpen] = useState(true);

  return (
    <section className={`te-frame te-settings${open ? '' : ' is-collapsed'}`}>
      <button
        type="button"
        className={`te-settings-head${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="te-settings-body"
        onClick={() => setOpen((v) => !v)}
      >
        <h2 className="te-canvas-title">Message Settings</h2>
        <Icon name="chevron" size={18} />
      </button>
      {open && (
        <div className="te-settings-body" id="te-settings-body">
          <label className={`te-field te-field-select${sender ? '' : ' is-empty'}`}>
            <span className="te-sr-only">Sender</span>
            <select value={sender} onChange={(e) => setSender(e.target.value)}>
              <option value="" disabled>
                Select Sender
              </option>
              {SENDERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Icon name="caret" size={20} />
          </label>
          <div>
            <label className="te-field">
              <span className="te-sr-only">Subject</span>
              <input
                type="text"
                placeholder="Subject"
                maxLength={SUBJECT_MAX}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <div className="te-field-count">
              {subject.length}/{SUBJECT_MAX}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- Editor card ---------- */

function EditorCard({ mode, device, canvasElem, layout, onLayoutChange, outreach, onToast }) {
  const [anchorElem, setAnchorElem] = useState(null);
  const [slotElem, setSlotElem] = useState(null);
  const mobile = mode === 'preview' && device === 'mobile';
  const [editor] = useLexicalComposerContext();
  // Clicking the empty area below the message puts the caret at its end
  const focusEnd = (e) => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    editor.update(() => $getRoot().selectEnd());
    editor.focus();
  };

  return (
    <div className={`te-card is-layout-${layout}${mobile ? ' is-mobile' : ''}`}>
      {/* Fixed (Jira-style) toolbar lives in this sticky strip at the top of the card */}
      <div className="te-fixed-tb-slot" ref={setSlotElem} hidden={mode !== 'edit'} />
      <div className="te-card-inner" ref={setAnchorElem} hidden={mode !== 'edit'} onMouseDown={focusEnd}>
        <RichTextPlugin
          contentEditable={<ContentEditable className="te-content" aria-label="Template body" />}
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <AutoFocusPlugin />
        <ListPlugin />
        <LinkPlugin />
        <HorizontalRulePlugin />
        <BlockKeyboardPlugin />
        <KeyboardNavPlugin />
        <ColumnLayoutPlugin />
        <BlockMergePlugin />
        <CellPlaceholderPlugin />
        <PastePlugin />
        <TablePlugin hasCellMerge={false} hasCellBackgroundColor />
        <CheckListPlugin />
        <TabIndentationPlugin />
        <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
        <VariablePlugin />
        <PlaceholderPlugin />
        {anchorElem && (
          <>
            <DraggableBlockPlugin anchorElem={anchorElem} />
            <MiraSelectionPlugin anchorElem={anchorElem} />
            <TableResizePlugin anchorElem={anchorElem} />
            <TableControlsPlugin anchorElem={anchorElem} />
            <ColumnPlaceholdersPlugin anchorElem={anchorElem} />
            <ColumnResizePlugin anchorElem={anchorElem} />
          </>
        )}
        {canvasElem && slotElem && (
          <TextToolbarPlugin
            variant="fixed"
            anchorElem={canvasElem}
            slotElem={slotElem}
            trailing={
              <>
                <ToolbarAddElement />
                <SelectTemplateButton />
                <EmailLayoutMenu value={layout} onChange={onLayoutChange} />
              </>
            }
          />
        )}
        <AddElementPlugin />
        <FooterPlugin enabled={outreach} anchorElem={anchorElem} onToast={onToast} />
      </div>
      {mode === 'preview' && <PreviewPane />}
    </div>
  );
}

/* ---------- Page ---------- */

// Mira Composer: Create Outreach only (no Template flow, width switch or Send simulation).
// No email footer either: the footer plugin is off, which also strips one from older saved drafts
// (FooterNode stays registered so those drafts still load).
const FLOW = 'outreach';
const EMAIL_WIDTH = 800; // max width of the "Narrow & Centered" layout

export default function TemplateEditor() {
  const [layout, setLayout] = useState('narrow'); // email layout: 'full' width or 'narrow' & centred
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [toast, setToast] = useState(null);
  const [miraOpen, setMiraOpen] = useState(false); // Mira Companion side panel
  const [guideOpen, setGuideOpen, closeGuide] = useFirstVisit(); // "How to test this prototype", opens once by itself
  const [canvasElem, setCanvasElem] = useState(null);

  useEffect(() => {
    const onToast = (e) => setToast(e.detail);
    const onInline = () => setMiraOpen(true); // "Ask for changes" on selected text opens the Companion
    window.addEventListener(TOAST_EVENT, onToast);
    window.addEventListener(MIRA_INLINE_EVENT, onInline);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      window.removeEventListener(MIRA_INLINE_EVENT, onInline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.action ? 6000 : 2600); // leave time to press Undo
    return () => clearTimeout(t);
  }, [toast]);

  const initialConfig = {
    namespace: 'OutreachTemplate',
    theme,
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, HorizontalRuleNode, TableNode, TableRowNode, TableCellNode, ImageNode, BlockImageNode, LayoutContainerNode, LayoutItemNode, VariableNode, FooterNode],
    editorState: $initialContent, // always a blank message (no saved drafts: Save Draft is a prototype stub)
    html: { import: HTML_IMPORT, export: HTML_EXPORT },
    onError(error) {
      console.error(error);
    },
  };

  return (
    <LexicalComposer initialConfig={initialConfig}>
      {/* The dialog and Mira Companion sit side by side, separated by a gap */}
      <div className={`te-shell${miraOpen ? ' is-mira-open' : ''}`}>
      <div className="te-page is-outreach" style={{ '--te-email-w': `${EMAIL_WIDTH}px` }}>
        <header className="te-header">
          <div className="te-title">
            <Icon name="logo" size={34} />
            <h1>Create Outreach</h1>
          </div>
          <div className="te-header-right">
            <button type="button" className="te-guide-btn" onClick={() => setGuideOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17h.01" />
              </svg>
              How to test
            </button>
            <button type="button" className="te-icon-btn" aria-label="Close">
              <Icon name="close" size={20} />
            </button>
          </div>
        </header>

        <Stepper current={0} />

        <main className="te-canvas" ref={setCanvasElem}>
          <MessageSettings sender={sender} setSender={setSender} subject={subject} setSubject={setSubject} />
          <section className="te-frame te-message">
            <CanvasBar flow={FLOW} mode="edit" miraOpen={miraOpen} onDraftWithAi={() => setMiraOpen(true)} />
            <EditorCard mode="edit" device="desktop" canvasElem={canvasElem} layout={layout} onLayoutChange={setLayout} outreach={false} onToast={setToast} />
          </section>
        </main>

        {/* Page actions, centred at the bottom */}
        <footer className="te-toolbar">
          <button type="button" className="te-btn-outline" onClick={() => setToast('Draft saved')}>
            Save Draft
          </button>
          <button type="button" className="te-btn-primary">
            Next
          </button>
        </footer>

        {toast && (
          <div className={`te-toast${typeof toast === 'object' ? ' has-actions' : ''}`} role="status">
            <span>{typeof toast === 'object' ? toast.text : toast}</span>
            {toast.action && (
              <button
                type="button"
                className="te-toast-action"
                onClick={() => {
                  toast.action.onClick();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
            {typeof toast === 'object' && (
              <button type="button" className="te-toast-close" aria-label="Dismiss" onClick={() => setToast(null)}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M2 2l10 10M12 2L2 12" />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>
      <TestGuide open={guideOpen} onClose={closeGuide} />
      <MiraPanel
        open={miraOpen}
        subject={subject}
        onSubject={setSubject}
        onToast={setToast}
        onClose={() => {
          setMiraOpen(false);
          document.querySelector('.te-ai-btn')?.focus(); // back to where it was opened
        }}
      />
      </div>
    </LexicalComposer>
  );
}
