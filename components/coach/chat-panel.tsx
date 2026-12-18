"use client";

import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUp, KeyRound, Maximize2, Plus, Sparkles, Square, X } from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useExercises } from "@/lib/hooks/data";
import { useUI } from "@/lib/stores/ui";
import { aiAvailable, CoachError, streamCoach } from "@/lib/ai/client";
import { buildCoachContext } from "@/lib/ai/context";
import { ruleBasedReply, SAFETY_LINE } from "@/lib/ai/rules";
import { uid } from "@/lib/id";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { ActionCard } from "./action-card";
import type { ChatMessage, StoredAction } from "@/lib/schemas";

const THREAD_KEY = "coach:thread";
const STARTERS = [
  "What should I train today?",
  "Have I stalled on anything?",
  "Build me a session for what's lagging",
  "Is my volume balanced?",
];

function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-coach text-fg text-[15px] leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: c }) =>
            href?.startsWith("/") ? (
              <Link href={href} className="text-accent-ink underline">
                {c}
              </Link>
            ) : (
              <a
                href={href}
                target="_blank"
                rel="noreferrer noopener"
                className="text-accent-ink underline"
              >
                {c}
              </a>
            ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

function useThread() {
  const [threadId, setThreadId] = React.useState<string | null | undefined>(undefined);
  React.useEffect(() => {
    void repos.kv.get<string>(THREAD_KEY).then(async (id) => {
      const t = id ? await repos.chatThreads.get(id) : undefined;
      setThreadId(t ? t.id : null);
    });
  }, []);
  const messages = useLiveQuery(
    async () =>
      threadId
        ? (await repos.chatMessages.all())
            .filter((m) => m.threadId === threadId)
            .sort((a, b) => a.createdAt - b.createdAt)
        : [],
    [threadId],
  );
  const ensure = async (firstText: string) => {
    if (threadId) return threadId;
    const t = await repos.chatThreads.create({ title: firstText.slice(0, 80) });
    await repos.kv.set(THREAD_KEY, t.id);
    setThreadId(t.id);
    return t.id;
  };
  const reset = async () => {
    await repos.kv.remove(THREAD_KEY);
    setThreadId(null);
  };
  return { threadId, messages, ensure, reset };
}

function SetupCard() {
  return (
    <div
      className="border-line bg-surface-2 rounded-2xl border p-4 text-sm"
      data-testid="coach-setup"
    >
      <p className="text-fg flex items-center gap-2 font-semibold">
        <KeyRound className="text-accent-ink size-4" aria-hidden /> Offline coach
      </p>
      <p className="text-fg-2 mt-1">
        I&apos;m answering from your training data with built-in rules, so I work with no account
        and no internet. To unlock open conversation, add an Anthropic API key to the server as{" "}
        <code className="bg-surface-3 rounded px-1">ANTHROPIC_API_KEY</code> — SETUP.md walks
        through it.
      </p>
    </div>
  );
}

export function ChatPanel({
  variant = "page",
  onClose,
}: {
  variant?: "page" | "dock";
  onClose?: () => void;
}) {
  const { list } = useExercises();
  const { threadId, messages, ensure, reset } = useThread();
  const consumePrefill = useUI((s) => s.consumePrefill);
  const [ai, setAi] = React.useState<boolean | null>(null);
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState<{ text: string; actions: StoredAction[] } | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const abort = React.useRef<AbortController | null>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    void aiAvailable().then(setAi);
  }, []);

  React.useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages?.length, pending?.text, pending?.actions.length]);

  const busy = pending !== null;

  const send = React.useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || busy) return;
      setInput("");
      setError(null);
      const tid = await ensure(q);
      const history = (messages ?? []).map((m) => ({ role: m.role, content: m.content }));
      await repos.chatMessages.create({ threadId: tid, role: "user", content: q, actions: [] });
      setPending({ text: "", actions: [] });
      const ctx = await buildCoachContext();
      const useAi = ai ?? (await aiAvailable());
      let text_ = "";
      const actions: StoredAction[] = [];
      let source: "ai" | "rules" = "rules";

      const fallback = (note?: string) => {
        const r = ruleBasedReply(q, ctx, list);
        text_ = (note ? `_${note}_\n\n` : "") + r.text;
        actions.splice(
          0,
          actions.length,
          ...r.actions.map((a) => ({ id: uid(), status: "pending" as const, action: a })),
        );
        source = "rules";
      };

      if (useAi) {
        const ctrl = new AbortController();
        abort.current = ctrl;
        try {
          await streamCoach({
            messages: [...history, { role: "user" as const, content: q }].filter((m) =>
              m.content.trim(),
            ),
            context: ctx,
            customExercises: list
              .filter((e) => e.isCustom)
              .map((e) => ({ id: e.id, name: e.name, primaryMuscles: e.primaryMuscles })),
            signal: ctrl.signal,
            onText: (d) => {
              text_ += d;
              setPending({ text: text_, actions: [...actions] });
            },
            onAction: (a) => {
              actions.push({ id: uid(), status: "pending", action: a });
              setPending({ text: text_, actions: [...actions] });
            },
          });
          source = "ai";
        } catch (e) {
          if (ctrl.signal.aborted) {
            source = "ai";
            text_ = text_ ? `${text_}\n\n_Stopped._` : "_Stopped._";
          } else if (
            e instanceof CoachError &&
            [
              "no_key",
              "offline",
              "unreachable",
              "upstream_busy",
              "upstream_error",
              "bad_key",
              "forbidden",
              "daily_limit",
              "rate_limited",
            ].includes(e.code)
          ) {
            fallback(`${e.message} Here's the offline coach instead:`);
          } else {
            setError(e instanceof Error ? e.message : "The coach couldn't answer.");
            fallback();
          }
        } finally {
          abort.current = null;
        }
      } else {
        fallback();
      }
      if (!text_.trim() && actions.length) text_ = "Here's what I'd suggest:";
      await repos.chatMessages.create({
        threadId: tid,
        role: "assistant",
        content: text_ || "…",
        actions,
        source,
      });
      setPending(null);
    },
    [busy, ensure, messages, ai, list],
  );

  // "Ask coach" buttons elsewhere hand over a question.
  const sentPrefill = React.useRef(false);
  React.useEffect(() => {
    if (sentPrefill.current || threadId === undefined || !list.length) return;
    const p = consumePrefill();
    if (p) {
      sentPrefill.current = true;
      setTimeout(() => void send(p), 0);
    }
  }, [threadId, list.length, consumePrefill, send]);

  const setActionStatus = async (m: ChatMessage, id: string, status: StoredAction["status"]) => {
    await repos.chatMessages.update(m.id, {
      actions: m.actions.map((a) => (a.id === id ? { ...a, status } : a)),
    });
  };

  const asked = new Set((messages ?? []).filter((m) => m.role === "user").map((m) => m.content));
  const chips = STARTERS.filter((s) => !asked.has(s)).slice(0, 3);
  const empty = (messages?.length ?? 0) === 0 && !pending;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", variant === "dock" && "h-full")}>
      <header
        className={cn(
          "flex items-center justify-between gap-2",
          variant === "dock" ? "border-line border-b px-4 py-3" : "mb-3",
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {variant === "dock" ? (
            <h2 className="font-display text-fg text-2xl font-bold uppercase">Coach</h2>
          ) : null}
          {ai === null ? null : ai ? <Badge tone="accent">AI</Badge> : <Badge>Offline mode</Badge>}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="New conversation"
            onClick={() => void reset()}
            disabled={busy || empty}
          >
            <Plus />
          </Button>
          {variant === "dock" ? (
            <>
              <Link
                href="/coach"
                onClick={onClose}
                className="text-fg-2 hover:bg-surface-2 hover:text-fg grid size-10 place-items-center rounded-xl"
                aria-label="Open full screen"
              >
                <Maximize2 className="size-[18px]" />
              </Link>
              <Button variant="ghost" size="icon-sm" aria-label="Close coach" onClick={onClose}>
                <X />
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <div
        ref={scroller}
        className={cn("min-h-0 flex-1 overflow-y-auto", variant === "dock" ? "px-4 py-4" : "py-2")}
        aria-live="polite"
        aria-busy={busy}
      >
        {empty ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="bg-accent text-accent-fg grid size-10 shrink-0 place-items-center rounded-2xl">
                <Sparkles className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-fg font-semibold">Hi! I&apos;m your coach.</p>
                <p className="text-fg-2">
                  I can see your training history, recovery and PRs. Ask me anything about your
                  training — I&apos;ll explain the why, and I can build routines you accept with one
                  tap.
                </p>
              </div>
            </div>
            {ai === false ? <SetupCard /> : null}
          </div>
        ) : null}
        <ol className="space-y-4">
          {(messages ?? []).map((m) => (
            <li
              key={m.id}
              className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
            >
              {m.role === "user" ? (
                <p className="bg-accent text-accent-fg max-w-[85%] rounded-[20px] rounded-br-md px-4 py-2.5 text-[15px] whitespace-pre-wrap">
                  {m.content}
                </p>
              ) : (
                <div className="w-full max-w-[95%]">
                  <Markdown>{m.content}</Markdown>
                  {m.actions.map((a) => (
                    <ActionCard
                      key={a.id}
                      stored={a}
                      onStatus={(s) => void setActionStatus(m, a.id, s)}
                    />
                  ))}
                  {m.source === "rules" ? (
                    <p className="text-fg-3 mt-1.5 text-xs">Offline coach</p>
                  ) : null}
                </div>
              )}
            </li>
          ))}
          {pending ? (
            <li className="w-full max-w-[95%]">
              {pending.text ? (
                <Markdown>{pending.text}</Markdown>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 py-2"
                  aria-label="Coach is thinking"
                >
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="bg-fg-3 size-2 animate-pulse rounded-full"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </span>
              )}
              {pending.actions.map((a) => (
                <div key={a.id} className="pointer-events-none opacity-70">
                  <ActionCard stored={a} onStatus={() => undefined} />
                </div>
              ))}
            </li>
          ) : null}
        </ol>
        {error ? (
          <p className="bg-danger-soft text-danger mt-3 rounded-xl px-3 py-2 text-sm" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <div className={cn("shrink-0", variant === "dock" ? "border-line border-t p-3" : "pt-3")}>
        {!busy && chips.length ? (
          <div className="mb-2 flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1">
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => void send(c)}
                className="border-line-strong bg-surface-1 text-fg hover:bg-surface-2 min-h-10 shrink-0 rounded-full border px-3.5 text-sm font-medium"
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className="border-line-strong bg-surface-1 flex items-end gap-2 rounded-[22px] border p-1.5 focus-within:border-[var(--accent-ink)]"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <label htmlFor={`coach-input-${variant}`} className="sr-only">
            Message the coach
          </label>
          <textarea
            id={`coach-input-${variant}`}
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Ask about your training…"
            className="text-fg placeholder:text-fg-3 [field-sizing:content] max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none"
            data-testid="coach-input"
          />
          {busy ? (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              aria-label="Stop"
              onClick={() => abort.current?.abort()}
            >
              <Square />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              variant="primary"
              aria-label="Send"
              disabled={!input.trim()}
              data-testid="coach-send"
            >
              <ArrowUp />
            </Button>
          )}
        </form>
        <p className="text-fg-3 mt-2 text-center text-[11px]">{SAFETY_LINE}</p>
      </div>
    </div>
  );
}
