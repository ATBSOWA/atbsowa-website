'use client';

import { useEffect, useRef, useState } from 'react';

type Msg = { from: 'tenpin' | 'you'; text: string };

export function PinAvatar({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="TenPin bowling pin">
      <circle cx="24" cy="24" r="24" fill="#004080" />
      <path
        d="M24 8c3.4 0 5.6 2.6 5.6 6 0 2.2-.7 3.5-1.7 4.9-1 1.4-1.6 2.6-1.6 4.6v7.9c0 2.6 3.1 4.3 3.1 7.3 0 3.4-2.4 5.3-5.4 5.3s-5.4-1.9-5.4-5.3c0-3 3.1-4.7 3.1-7.3v-7.9c0-2-.6-3.2-1.6-4.6-1-1.4-1.7-2.7-1.7-4.9 0-3.4 2.2-6 5.6-6Z"
        fill="#fff"
      />
      <path d="M19.4 16.6h9.2v2.6h-9.2z" fill="#F9C81E" />
      <path d="M19.4 21.4h9.2v2.6h-9.2z" fill="#F9C81E" />
    </svg>
  );
}

const SUGGESTIONS = ['When is the next round?', 'How much is entry?', 'Where is the Joondalup round?', 'Who is the secretary?'];

export default function TenPinChat() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      from: 'tenpin',
      text: 'G\u2019day, I\u2019m TenPin. Ask me about the 2027 calendar, venues, entry fees, check-in times, membership or the committee.'
    }
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs, open]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { from: 'you', text: q }]);
    setDraft('');
    setBusy(true);
    try {
      const r = await fetch('/api/tenpin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) });
      const j = await r.json();
      setMsgs((m) => [...m, { from: 'tenpin', text: j.answer || 'I could not answer that one.' }]);
    } catch {
      setMsgs((m) => [...m, { from: 'tenpin', text: 'I could not reach the server just then. Please try again.' }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className={'tp-fab' + (open ? ' on' : '')} onClick={() => setOpen((o) => !o)} aria-label="Ask TenPin for help" aria-expanded={open}>
        {open ? <span className="tp-x">×</span> : <PinAvatar size={40} />}
        {!open && <span className="tp-fab-label">Ask TenPin</span>}
      </button>

      {open && (
        <div className="tp-panel" role="dialog" aria-label="TenPin help">
          <div className="tp-head">
            <PinAvatar size={40} />
            <div>
              <b>TenPin</b>
              <span>ATBSOWA help</span>
            </div>
          </div>
          <div className="tp-body">
            {msgs.map((m, i) => (
              <div key={i} className={'tp-msg ' + m.from}>
                {m.from === 'tenpin' && <PinAvatar size={22} />}
                <div className="tp-bubble">{m.text}</div>
              </div>
            ))}
            {busy && (
              <div className="tp-msg tenpin">
                <PinAvatar size={22} />
                <div className="tp-bubble tp-typing">TenPin is checking the calendar…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="tp-chips">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => ask(s)} disabled={busy}>
                {s}
              </button>
            ))}
          </div>
          <form
            className="tp-form"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask a question…" aria-label="Your question" maxLength={400} />
            <button type="submit" disabled={busy || !draft.trim()} aria-label="Send">
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
