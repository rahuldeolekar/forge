import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { coachActionSchema } from "@/lib/schemas";
import { COACH_TOOLS, NOTE_INSTRUCTION, SEED_EXERCISE_IDS, SYSTEM_PROMPT } from "@/lib/ai/prompt";

/**
 * AI coach endpoint. The API key never leaves the server. Responses stream as NDJSON lines:
 *   {"type":"text","delta":"..."}   assistant text
 *   {"type":"action","action":{...}} a validated tool proposal for the client to render as a card
 *   {"type":"error","code":"...","message":"..."}
 *   {"type":"done"}
 */

export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const DAILY_LIMIT = Math.max(1, Number(process.env.AI_DAILY_MESSAGE_LIMIT) || 50);
const PER_MINUTE = 8;
const MAX_TOKENS = 1500;
const MAX_TOOL_ROUNDS = 3;

const bodySchema = z.object({
  mode: z.enum(["chat", "note"]).default("chat"),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(6000) }))
    .min(1)
    .max(24),
  context: z.record(z.string(), z.unknown()),
  customExercises: z
    .array(
      z.object({
        id: z.string().max(120),
        name: z.string().max(80),
        primaryMuscles: z.array(z.string()).max(10),
      }),
    )
    .max(200)
    .default([]),
});

/* ---------------- Rate limiting (per instance, in memory) ---------------- */

const minuteHits = new Map<string, number[]>();
const dailyHits = new Map<string, { day: string; n: number }>();

function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}

function checkLimits(key: string): { ok: true } | { ok: false; code: string; message: string } {
  const now = Date.now();
  const recent = (minuteHits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE) {
    return {
      ok: false,
      code: "rate_limited",
      message: "That's a lot of questions at once. Give it a minute and try again.",
    };
  }
  const day = new Date(now).toISOString().slice(0, 10);
  const d = dailyHits.get(key);
  const used = d && d.day === day ? d.n : 0;
  if (used >= DAILY_LIMIT) {
    return {
      ok: false,
      code: "daily_limit",
      message: `You've reached today's ${DAILY_LIMIT}-message coach limit. The offline coach is still here, and the limit resets tomorrow.`,
    };
  }
  recent.push(now);
  minuteHits.set(key, recent);
  dailyHits.set(key, { day, n: used + 1 });
  // Keep the maps from growing without bound on a long-lived instance.
  if (minuteHits.size > 5000) minuteHits.clear();
  if (dailyHits.size > 5000) dailyHits.clear();
  return { ok: true };
}

/* ---------------- Helpers ---------------- */

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function friendlyError(e: unknown): { code: string; message: string } {
  if (e instanceof Anthropic.AuthenticationError)
    return {
      code: "bad_key",
      message: "The coach's API key was rejected. Check ANTHROPIC_API_KEY on the server.",
    };
  if (e instanceof Anthropic.PermissionDeniedError)
    return {
      code: "forbidden",
      message:
        "This API key can't use the coach model. Check the key's workspace and model access.",
    };
  if (e instanceof Anthropic.RateLimitError)
    return {
      code: "upstream_busy",
      message: "The coach is busy right now. Try again in a moment.",
    };
  if (e instanceof Anthropic.APIConnectionError)
    return {
      code: "unreachable",
      message: "Couldn't reach the coach service. Check your connection and try again.",
    };
  if (e instanceof Anthropic.APIError) {
    if (e.status === 529 || (e.status ?? 0) >= 500)
      return {
        code: "upstream_error",
        message: "The coach service had a hiccup. Try again in a moment.",
      };
    if (e.status === 400)
      return { code: "bad_request", message: "The coach couldn't process that request." };
  }
  return { code: "unknown", message: "Something went wrong with the coach. Try again." };
}

export async function GET() {
  return json({ enabled: Boolean(process.env.ANTHROPIC_API_KEY), dailyLimit: DAILY_LIMIT });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return json(
      { type: "error", code: "no_key", message: "The AI coach isn't set up on this server." },
      503,
    );
  }
  const raw = await req.text();
  if (raw.length > 200_000)
    return json({ type: "error", code: "too_large", message: "That request is too large." }, 413);
  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(JSON.parse(raw));
  } catch {
    return json({ type: "error", code: "invalid", message: "Invalid request." }, 400);
  }
  const limit = checkLimits(clientKey(req));
  if (!limit.ok) return json({ type: "error", code: limit.code, message: limit.message }, 429);

  const knownIds = new Set([...SEED_EXERCISE_IDS, ...parsed.customExercises.map((e) => e.id)]);
  const customList = parsed.customExercises.length
    ? `\n<custom_exercises>\n${parsed.customExercises.map((e) => `${e.id} | ${e.name} | ${e.primaryMuscles.join(",")}`).join("\n")}\n</custom_exercises>`
    : "";

  // History as plain text; the fresh training context rides on the latest user turn so the
  // stable prefix (system prompt + tools + earlier turns) stays cacheable.
  const history = parsed.messages.slice(-20);
  if (history[0]?.role !== "user") history.shift();
  const last = history.at(-1);
  if (!last || last.role !== "user")
    return json(
      { type: "error", code: "invalid", message: "The last message must be from you." },
      400,
    );
  const contextBlock = `<training_context>\n${JSON.stringify(parsed.context)}\n</training_context>${customList}`;
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = history.map((m, i) =>
    i === history.length - 1
      ? {
          role: "user",
          content: `${contextBlock}\n\n${parsed.mode === "note" ? NOTE_INSTRUCTION : m.content}`,
        }
      : { role: m.role, content: m.content },
  );

  const client = new Anthropic();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const s = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: MAX_TOKENS,
              betas: ["server-side-fallback-2026-07-01"],
              // On a safety decline the API re-runs the request on a fallback model in the same call.
              fallbacks: "default",
              output_config: { effort: parsed.mode === "note" ? "medium" : "low" },
              system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
              ...(parsed.mode === "note"
                ? {}
                : {
                    tools: COACH_TOOLS.map((t) => ({
                      ...t,
                      eager_input_streaming: true,
                    })) as unknown as Anthropic.Beta.Messages.BetaToolUnion[],
                    tool_choice: { type: "auto" as const },
                  }),
              messages,
            },
            { signal: req.signal },
          );
          for await (const event of s) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              send({ type: "text", delta: event.delta.text });
            }
          }
          const final = await s.finalMessage();

          if (final.stop_reason === "refusal") {
            send({
              type: "error",
              code: "refusal",
              message:
                "The coach can't help with that one. Try asking about your training in another way.",
            });
            break;
          }
          const toolUses = final.content.filter(
            (b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === "tool_use",
          );
          // Only a clean tool_use stop runs tools: a tool input cut off by max_tokens may still parse.
          if (final.stop_reason !== "tool_use" || toolUses.length === 0) break;

          const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
          for (const tu of toolUses) {
            const check = coachActionSchema.safeParse({ ...(tu.input as object), type: tu.name });
            if (!check.success) {
              results.push({
                type: "tool_result",
                tool_use_id: tu.id,
                is_error: true,
                content: `INVALID_INPUT: ${check.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
              });
              continue;
            }
            const a = check.data;
            const ids =
              a.type === "propose_routine"
                ? a.items.map((i) => i.exerciseId)
                : a.type === "add_to_favourites"
                  ? a.exerciseIds
                  : a.type === "suggest_substitute"
                    ? [a.fromExerciseId, a.toExerciseId]
                    : a.type === "adjust_weights"
                      ? a.changes.map((c) => c.exerciseId)
                      : [];
            const unknown = ids.filter((id) => !knownIds.has(id));
            if (unknown.length) {
              results.push({
                type: "tool_result",
                tool_use_id: tu.id,
                is_error: true,
                content: `UNKNOWN_EXERCISE_IDS: ${unknown.join(", ")}. Use ids from the catalogue only.`,
              });
              continue;
            }
            send({ type: "action", action: a });
            results.push({
              type: "tool_result",
              tool_use_id: tu.id,
              content:
                "Shown to the athlete as a proposal card. They will preview and accept or edit it; don't repeat its contents.",
            });
          }
          messages.push({
            role: "assistant",
            content: final.content as Anthropic.Beta.Messages.BetaContentBlockParam[],
          });
          messages.push({ role: "user", content: results });
        }
        send({ type: "done" });
      } catch (e) {
        if (req.signal.aborted) {
          controller.close();
          return;
        }
        console.error("[coach]", e instanceof Error ? e.message : e);
        send({ type: "error", ...friendlyError(e) });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
