import React, { useEffect, useRef, useState } from 'react';
import { hopkidAiApi, type AiHistoryItem, type AiProposal, type AiProviderName, type AiStatus } from './api';

type Message =
  | { id: number; role: 'user' | 'assistant'; content: string; provider?: AiProviderName }
  | { id: number; role: 'proposal'; proposal: AiProposal; state: 'pending' | 'saving' | 'done' | 'dismissed'; note?: string };

/** A message before the widget adds its id. Distributes over the union, so each kind keeps its fields. */
type Draft = Message extends infer M ? (M extends { id: number } ? Omit<M, 'id'> : never) : never;

const SUGGESTIONS = [
  'Give me today’s sales summary',
  'Which products are low on stock?',
  'Summarise this month’s online orders',
  'Add a category called Kids Wear',
];

const PROVIDER_LABEL: Record<AiProviderName, string> = { OPENAI: 'OpenAI', GEMINI: 'Gemini', ANTHROPIC: 'Claude' };

export const HopKidAiWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [provider, setProvider] = useState<AiProviderName | ''>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || status) return;
    hopkidAiApi
      .status()
      .then((s) => setStatus(s))
      .catch((err: Error) => setStatusError(err.message));
  }, [open, status]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  const configured = (Object.keys(PROVIDER_LABEL) as AiProviderName[]).filter((p) => status?.providers?.[p]?.configured);
  const activeProvider = provider || status?.primaryProvider || configured[0] || '';

  const push = (message: Draft) => {
    const id = nextId.current++;
    setMessages((list) => [...list, { ...message, id } as Message]);
    return id;
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const history: AiHistoryItem[] = messages
      .filter((m): m is Extract<Message, { content: string }> => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content }))
      .slice(-12);
    push({ role: 'user', content: question });
    setInput('');
    setBusy(true);
    try {
      const result = await hopkidAiApi.chat(question, history, activeProvider || undefined);
      push({ role: 'assistant', content: result.answer, provider: result.provider });
      result.proposals.forEach((proposal) => push({ role: 'proposal', proposal, state: 'pending' }));
    } catch (err) {
      push({ role: 'assistant', content: (err as Error).message || 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const setProposalState = (id: number, state: 'saving' | 'done' | 'dismissed', note?: string) =>
    setMessages((list) => list.map((m) => (m.id === id && m.role === 'proposal' ? { ...m, state, note } : m)));

  const confirm = async (id: number, proposal: AiProposal) => {
    setProposalState(id, 'saving');
    try {
      await hopkidAiApi.confirm(proposal);
      setProposalState(id, 'done', 'Saved.');
    } catch (err) {
      setMessages((list) =>
        list.map((m) => (m.id === id && m.role === 'proposal' ? { ...m, state: 'pending', note: (err as Error).message } : m)),
      );
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open HopKid AI"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#3C9F89] px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#057A70] cursor-pointer"
        >
          <i className="fa-solid fa-robot" aria-hidden="true" />
          HopKid AI
        </button>
      )}

      {open && (
        <section
          aria-label="HopKid AI chat"
          className="fixed bottom-0 right-0 z-50 flex h-[70vh] w-full flex-col border border-[#EBEBEB] bg-white shadow-2xl sm:bottom-5 sm:right-5 sm:h-[560px] sm:w-[400px] sm:rounded-2xl"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[#EBEBEB] px-4 py-3">
            <div>
              <h2 className="font-brand text-base font-extrabold text-[#242424]">HopKid AI</h2>
              <p className="text-[11px] font-semibold text-[#545454]">Reads your data and can add products or categories. It cannot delete.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close HopKid AI" className="rounded-lg p-2 text-[#545454] hover:bg-[#EBF7F4] cursor-pointer">
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </header>

          {configured.length > 1 && (
            <div className="flex items-center gap-2 border-b border-[#EBEBEB] px-4 py-2 text-xs font-semibold text-[#545454]">
              Model
              <select
                value={activeProvider}
                onChange={(e) => setProvider(e.target.value as AiProviderName)}
                className="rounded-lg border border-[#EBEBEB] bg-white px-2 py-1 text-xs"
              >
                {configured.map((p) => (
                  <option key={p} value={p}>{PROVIDER_LABEL[p]}</option>
                ))}
              </select>
            </div>
          )}

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {statusError && <p className="text-xs font-semibold text-red-600">{statusError}</p>}
            {status && !status.available && (
              <p className="rounded-xl bg-[#FFF7E6] p-3 text-xs font-semibold text-[#8A5A00]">
                HopKid AI has no provider key yet. Ask your administrator to set OPENAI_API_KEY, GEMINI_API_KEY or ANTHROPIC_API_KEY on the server.
              </p>
            )}
            {messages.length === 0 && status?.available && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#545454]">Try asking:</p>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="block w-full rounded-xl border border-[#EBEBEB] px-3 py-2 text-left text-xs font-semibold text-[#242424] hover:bg-[#EBF7F4] cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) => {
              if (m.role === 'proposal') {
                const { proposal, state, note } = m;
                return (
                  <div key={m.id} className="rounded-xl border border-[#3C9F89]/40 bg-[#EBF7F4] p-3 text-xs">
                    <p className="font-bold text-[#242424]">Proposed: {proposal.summary}</p>
                    {state === 'pending' && (
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => confirm(m.id, proposal)} className="rounded-lg bg-[#3C9F89] px-3 py-1.5 font-bold text-white hover:bg-[#057A70] cursor-pointer">
                          Confirm and save
                        </button>
                        <button type="button" onClick={() => setProposalState(m.id, 'dismissed', 'Not saved.')} className="rounded-lg border border-[#EBEBEB] px-3 py-1.5 font-bold text-[#242424] cursor-pointer">
                          Dismiss
                        </button>
                      </div>
                    )}
                    {state === 'saving' && <p className="mt-2 font-semibold text-[#545454]">Saving…</p>}
                    {note && <p className={`mt-2 font-semibold ${state === 'done' ? 'text-[#057A70]' : 'text-[#545454]'}`}>{note}</p>}
                  </div>
                );
              }
              const mine = m.role === 'user';
              return (
                <div key={m.id} className={mine ? 'flex justify-end' : 'flex justify-start'}>
                  <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-xs leading-relaxed ${mine ? 'bg-[#3C9F89] text-white' : 'bg-[#F7F7F7] text-[#242424]'}`}>
                    {m.content}
                    {!mine && m.provider && <div className="mt-1 text-[10px] font-semibold text-[#545454]">{PROVIDER_LABEL[m.provider]}</div>}
                  </div>
                </div>
              );
            })}
            {busy && <p className="text-xs font-semibold text-[#545454]">HopKid AI is thinking…</p>}
          </div>

          <form
            className="flex gap-2 border-t border-[#EBEBEB] p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={2000}
              placeholder="Ask about sales, stock, customers…"
              aria-label="Message HopKid AI"
              disabled={!status?.available || busy}
              className="flex-1 rounded-xl border border-[#EBEBEB] px-3 py-2 text-xs outline-none focus:border-[#3C9F89]"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy || !status?.available}
              className="rounded-xl bg-[#3C9F89] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              Send
            </button>
          </form>
        </section>
      )}
    </>
  );
};

export default HopKidAiWidget;
