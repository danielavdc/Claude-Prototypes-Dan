// Select text anywhere in the message (paragraph, heading, list, table cell…) → a floating "Ask for changes"
// popover from Mira appears under the selection. Sending opens Mira Companion with a before/after proposal.
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getSelection, $isRangeSelection, COMMAND_PRIORITY_LOW, KEY_ESCAPE_COMMAND } from 'lexical';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiraLogo } from '../MiraPanel';

import { MIRA_INLINE_EVENT, clearHighlight, highlightRange } from '../mira/inline';

export const SUGGESTIONS = [
  { id: 'shorten', label: 'Shorten', request: 'Shorten', icon: 'M7 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm0 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM20 4 8.8 15.2M8.8 8.8 20 20' },
  { id: 'formal', label: 'Make it more formal', request: 'Make it more formal', icon: 'M9 4h6l-1 4h-4zM12 8l-2.5 10L12 21l2.5-3zM4 21a8 8 0 0 1 16 0' },
  { id: 'grammar', label: 'Fix grammar & spelling', request: 'Fix grammar and spelling', icon: 'M4 16 8.5 5l4.5 11M5.5 12.5h6M14 17.5l2.5 2.5L21 15' },
];

function pointJSON(p) {
  return { key: p.key, offset: p.offset, type: p.type };
}

export default function MiraSelectionPlugin({ anchorElem }) {
  const [editor] = useLexicalComposerContext();
  const [pop, setPop] = useState(null); // { left, top, text, points }
  const [request, setRequest] = useState('');
  const popRef = useRef(null);
  const inputRef = useRef(null);
  const rangeRef = useRef(null);

  const close = useCallback(() => {
    setPop(null);
    setRequest('');
    clearHighlight();
  }, []);

  // Show / move the popover whenever the editor selection changes
  useEffect(() => {
    const read = (editorState) => {
      editorState.read(() => {
        const sel = $getSelection();
        const root = editor.getRootElement();
        const focusInside = root && (root.contains(document.activeElement) || document.activeElement === root);
        if (!$isRangeSelection(sel) || sel.isCollapsed() || !sel.getTextContent().trim()) {
          // Keep it while the user is typing in the popover; otherwise hide
          if (focusInside) close();
          return;
        }
        const native = window.getSelection();
        if (!native || native.rangeCount === 0 || !anchorElem) return;
        const range = native.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) return;
        const rect = range.getBoundingClientRect();
        const host = anchorElem.getBoundingClientRect();
        if (!rect.width && !rect.height) return;
        rangeRef.current = range.cloneRange();
        highlightRange(rangeRef.current); // keeps the selection visible while the user types in the popover
        const width = Math.min(420, host.width - 16);
        const left = Math.min(Math.max(8, rect.left - host.left + rect.width / 2 - width / 2), host.width - width - 8);
        setPop({
          left,
          top: rect.bottom - host.top + 10,
          width,
          text: sel.getTextContent(),
          points: { anchor: pointJSON(sel.anchor), focus: pointJSON(sel.focus) },
        });
      });
    };
    const un1 = editor.registerUpdateListener(({ editorState }) => read(editorState));
    const un2 = editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      () => {
        if (pop) {
          close();
          return true;
        }
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    return () => {
      un1();
      un2();
    };
  }, [editor, anchorElem, pop, close]);

  // Clicking outside the popover and outside the message closes it
  useEffect(() => {
    if (!pop) return undefined;
    const onDown = (e) => {
      const root = editor.getRootElement();
      if (popRef.current?.contains(e.target) || root?.contains(e.target)) return;
      close();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pop, editor, close]);

  const send = (req) => {
    const r = (req ?? request).trim();
    if (!pop || !r) return;
    // the highlight stays on until the proposal is applied or discarded
    window.dispatchEvent(new CustomEvent(MIRA_INLINE_EVENT, { detail: { text: pop.text, request: r, points: pop.points } }));
    setPop(null);
    setRequest('');
  };

  if (!pop) return null;
  return (
    <div
      ref={popRef}
      className="te-mira-pop"
      style={{ left: pop.left, top: pop.top, width: pop.width }}
      role="dialog"
      aria-label="Ask Mira for changes to the selected text"
      onMouseDown={(e) => {
        // Keep the editor selection: only the text field may take focus
        if (e.target !== inputRef.current) e.preventDefault();
      }}
    >
      <div className="te-mira-pop-row">
        <span className="te-mira-pop-logo" aria-hidden="true">
          <MiraLogo size={18} />
        </span>
        <input
          ref={inputRef}
          className="te-mira-pop-input"
          value={request}
          placeholder="Ask for changes"
          aria-label="Ask for changes to the selected text"
          onChange={(e) => setRequest(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              send();
            }
          }}
        />
        <button type="button" className="te-mira-pop-send" aria-label="Send to Mira" disabled={!request.trim()} onClick={() => send()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </div>
      <ul className="te-mira-pop-list" role="list">
        {SUGGESTIONS.map((s) => (
          <li key={s.id}>
            <button type="button" className="te-mira-pop-item" onClick={() => send(s.request)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={s.icon} />
              </svg>
              <span>{s.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
