import React, { useEffect, useRef, useState } from 'react';
import type { AssistantReply } from '@erp/shared';
import { apiFetch } from '../lib/api.js';
import Magnet from './reactbits/Magnet.js';

interface Message {
  from: 'user' | 'assistant';
  reply: AssistantReply;
}

const GREETING: Message = {
  from: 'assistant',
  reply: {
    answer: 'Hi! Ask me about your business or how to do something.',
    suggestions: ['What is low in stock?', 'Who owes me money?', 'Sales this month', 'How do I create an invoice?'],
  },
};

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setDraft('');
    setBusy(true);
    setMessages((m) => [...m, { from: 'user', reply: { answer: question } }]);
    let reply: AssistantReply;
    try {
      reply = (await apiFetch<AssistantReply>('/assistant/ask', { method: 'POST', body: JSON.stringify({ question }) })).data;
    } catch (err) {
      reply = { answer: err instanceof Error ? err.message : 'Something went wrong. Please try again.' };
    }
    setMessages((m) => [...m, { from: 'assistant', reply }]);
    setBusy(false);
  };

  return (
    <div className="fixed bottom-4 right-4 z-20 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Assistant"
          className="w-[min(22rem,calc(100vw-2rem))] h-[min(30rem,calc(100dvh-7rem))] flex flex-col rounded-2xl border border-line bg-surface shadow-xl overflow-hidden"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        >
          <header className="flex items-center justify-between px-4 py-3 bg-strong text-on-strong">
            <h2 className="text-sm font-semibold">Assistant</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="px-2 rounded-lg hover:bg-primary">
              ✕
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-sm" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.from === 'user' ? 'flex justify-end' : ''}>
                <div
                  className={`max-w-[90%] rounded-xl px-3 py-2 ${
                    m.from === 'user' ? 'bg-primary text-on-strong' : 'bg-canvas text-ink'
                  }`}
                >
                  <p>{m.reply.answer}</p>
                  {m.reply.items && (
                    <ul className="mt-2 space-y-1">
                      {m.reply.items.map((item, j) => (
                        <li key={j} className="flex justify-between gap-3">
                          <span>{item.label}</span>
                          <span className="font-semibold whitespace-nowrap">{item.value}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.reply.link && (
                    <a href={m.reply.link.href} className="mt-2 inline-block font-semibold underline">
                      {m.reply.link.label}
                    </a>
                  )}
                  {m.reply.suggestions && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.reply.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void ask(s)}
                          className="px-2.5 py-1 rounded-full border border-line bg-surface text-xs font-medium hover:bg-soft-strong"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="text-muted">Checking…</p>}
            <div ref={endRef} />
          </div>

          <form
            className="flex gap-2 p-3 border-t border-line"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={300}
              aria-label="Your question"
              placeholder="Type a question"
              className="flex-1 min-w-0 rounded-xl border border-line px-3 py-2 text-sm"
            />
            <button type="submit" disabled={busy || !draft.trim()} className="px-4 rounded-xl bg-primary text-on-strong text-sm font-semibold disabled:opacity-50">
              Ask
            </button>
          </form>
        </section>
      )}
      <Magnet padding={40} magnetStrength={4}>
        <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="min-h-12 px-5 rounded-full bg-primary text-on-strong text-sm font-semibold shadow-lg hover:bg-strong"
      >
        {open ? 'Close' : 'Ask assistant'}
      </button>
      </Magnet>
    </div>
  );
}
