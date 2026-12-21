// "How to test this prototype": a guide for stakeholders with the scenarios to try, copyable prompts and the demo document.
import { useEffect, useState } from 'react';

const SEEN_KEY = 'te-guide-seen';
export const DEMO_DOC = { href: '/demo/Electric_Mobility_Press_Release.docx', name: 'Electric_Mobility_Press_Release.docx' };
export const TEMPLATE_DOC = { href: '/demo/Press_Release_Text_Only.docx', name: 'Press_Release_Text_Only.docx' };

const PROMPTS = {
  describe: 'I want to write a pitch inviting film journalists to the premiere of our new documentary "Blue Horizon" on March 12 at the Lumière Theater in Barcelona. The goal is to get them to attend and request interviews with the director.',
  template: 'Use the Press Release Announcement template',
  templateDoc: 'Replace the template content with this document, keeping the template structure',
  outreach: 'Start from an existing outreach',
  outreachChanges: 'New announcement: Acme Corp opens a new design hub in Austin and creates 120 jobs. Update the date to November 20, 2026. Mention that the CEO will be available for interviews on launch day. Make it more formal.',
  inlineText: "Hi there! I just wanted to let you know that we're really excited to announce that Acme Corp is opening a big new design hub in Austin. Let me know if you want to check out the space!",
};

function CopyBlock({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className="te-guide-copy">
      <p>{text}</p>
      <button type="button" className="te-guide-copy-btn" onClick={copy}>
        {done ? 'Copied' : label}
      </button>
    </div>
  );
}

const SCENARIOS = [
  {
    n: 1,
    title: 'Upload a document',
    intro: 'Mira turns a Word or PDF file into a formatted email, keeping the wording.',
    steps: [
      <>
        Download the demo document:{' '}
        <a className="te-guide-link" href={DEMO_DOC.href} download={DEMO_DOC.name}>
          {DEMO_DOC.name}
        </a>{' '}
        (a fictional press release with a banner, tables, charts, lists and a quote).
      </>,
      <>In Mira, click the paperclip, attach it and send.</>,
      <>Mira lists what it kept from Word, what it adjusted and what it couldn't recreate.</>,
      <>
        Press <strong>Apply to Composer</strong>, then select any text to ask for inline changes.
      </>,
    ],
  },
  {
    n: 2,
    title: 'Describe what you want to send',
    intro: 'Mira asks a few quick questions and writes the subject and the email.',
    steps: [
      <>Paste this in Mira:</>,
      <CopyBlock key="p" text={PROMPTS.describe} />,
      <>Answer the questions. Choose Yes for the brand kit to see the header and footer.</>,
      <>
        Press <strong>Apply to Composer</strong>, then select any text to ask for inline changes.
      </>,
    ],
  },
  {
    n: 3,
    title: 'Use a template',
    intro: 'Pick an account template and fit your content into it.',
    steps: [
      <CopyBlock key="p" text={PROMPTS.template} />,
      <>Mira shows the template preview.</>,
      <>
        Download{' '}
        <a className="te-guide-link" href={TEMPLATE_DOC.href} download={TEMPLATE_DOC.name}>
          {TEMPLATE_DOC.name}
        </a>
        , attach it in Mira and send this with it:
      </>,
      <CopyBlock key="d" text={PROMPTS.templateDoc} />,
      <>Mira fits the document into the template's sections, with the brand header and footer.</>,
      <>
        Press <strong>Apply to Composer</strong>, then select any text to ask for inline changes.
      </>,
    ],
  },
  {
    n: 4,
    title: 'Reuse a past outreach',
    intro: 'Start from something already sent and tell Mira what should change.',
    steps: [
      <CopyBlock key="p" text={PROMPTS.outreach} />,
      <>
        Mira asks which one. Pick <strong>Q3 Earnings Media Alert</strong> and submit, then paste the changes:
      </>,
      <CopyBlock key="c" text={PROMPTS.outreachChanges} />,
    ],
  },
  {
    n: 5,
    title: 'Ask for changes on any text',
    intro: 'Select any text in the message and a small Mira box appears under it.',
    steps: [
      <>If the message is empty, paste this:</>,
      <CopyBlock key="t" text={PROMPTS.inlineText} />,
      <>
        Select a sentence and pick <strong>Shorten</strong>, <strong>Make it more formal</strong> or type your own request.
      </>,
      <>Mira shows before and after. Apply or discard it. Undo is in the snackbar.</>,
      <>
        Other requests that work: <strong>make it more impactful</strong>, <strong>simplify the wording</strong>, <strong>make it more positive</strong>, <strong>add urgency</strong>,{' '}
        <strong>add a call to action</strong>, <strong>personalize it</strong>, <strong>expand it</strong>, <strong>rephrase it</strong>, <strong>title case</strong>.
      </>,
    ],
  },
];

export default function TestGuide({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="te-guide-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="te-guide" role="dialog" aria-modal="true" aria-labelledby="te-guide-title">
        <header className="te-guide-head">
          <div>
            <span className="te-guide-kicker">Prototype</span>
            <h2 id="te-guide-title">How to test this prototype</h2>
          </div>
          <button type="button" className="te-icon-btn" aria-label="Close guide" onClick={onClose}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </header>
        <div className="te-guide-body">
          <p className="te-guide-lead">
            This is the <strong>Compose Message</strong> step of Create Outreach with <strong>Mira Companion</strong>, an AI assistant that drafts and edits the email with you.
          </p>
          <div className="te-guide-start">
            <span className="te-guide-start-num">Start</span>
            <p>
              Click <strong>Draft with AI</strong> above the message. Mira opens on the right. Pick a scenario:
            </p>
          </div>
          <ol className="te-guide-list">
            {SCENARIOS.map((s) => (
              <li key={s.n} className="te-guide-item">
                <div className="te-guide-item-head">
                  <span className="te-guide-num">{s.n}</span>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.intro}</p>
                  </div>
                </div>
                <ul className="te-guide-steps">
                  {s.steps.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="te-guide-disclaimer">
            <strong>Demo note:</strong> this prototype is not connected to an AI API. Mira follows scripted logic, so it won't answer every request accurately. Stick to the scenarios above for the best results.
          </p>
        </div>
        <footer className="te-guide-foot">
          <button type="button" className="te-btn-primary" onClick={onClose}>
            Start testing
          </button>
        </footer>
      </aside>
    </div>
  );
}

/* Open the guide automatically on the first visit */
export function useFirstVisit() {
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem(SEEN_KEY);
    } catch {
      return true;
    }
  });
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
  };
  return [open, setOpen, close];
}
