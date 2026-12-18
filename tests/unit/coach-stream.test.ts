import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachError, streamCoach } from "@/lib/ai/client";
import type { CoachContext } from "@/lib/ai/context";

/** A fetch Response whose body arrives in the given chunks (split mid-line on purpose). */
function ndjson(chunks: string[], status = 200): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
  return new Response(body, { status, headers: { "content-type": "application/x-ndjson" } });
}

const opts = {
  messages: [{ role: "user" as const, content: "What should I train today?" }],
  context: {} as CoachContext,
  customExercises: [],
};

afterEach(() => vi.unstubAllGlobals());

describe("coach stream client", () => {
  it("reassembles text split across chunks and passes valid actions through", async () => {
    const action = { type: "schedule_routine", routineName: "Push Day", days: [0, 3] };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        ndjson([
          '{"type":"text","delta":"Hel',
          'lo"}\n{"type":"text","delta":" there"}\n',
          `${JSON.stringify({ type: "action", action })}\n{"type":"done"}\n`,
        ]),
      ),
    );
    let text = "";
    const actions: unknown[] = [];
    await streamCoach({ ...opts, onText: (d) => (text += d), onAction: (a) => actions.push(a) });
    expect(text).toBe("Hello there");
    expect(actions).toEqual([action]);
  });

  it("drops malformed proposals and junk lines instead of acting on them", async () => {
    const bad = {
      type: "adjust_weights",
      changes: [{ exerciseId: "x", newWeightKg: 9000, reason: "" }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ndjson([`not json\n${JSON.stringify({ type: "action", action: bad })}\n`])),
    );
    const onAction = vi.fn();
    await streamCoach({ ...opts, onAction });
    expect(onAction).not.toHaveBeenCalled();
  });

  it("turns a mid-stream error event into a CoachError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ndjson(['{"type":"error","code":"upstream_busy","message":"Busy"}\n'])),
    );
    await expect(streamCoach(opts)).rejects.toMatchObject({
      code: "upstream_busy",
      message: "Busy",
    });
  });

  it("reports the server's reason when the request is refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: "daily_limit", message: "Limit reached" }), {
            status: 429,
          }),
      ),
    );
    await expect(streamCoach(opts)).rejects.toMatchObject({ code: "daily_limit" });
  });

  it("explains that the AI coach needs a connection when offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const err = await streamCoach(opts).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CoachError);
    expect((err as CoachError).code).toBe("offline");
  });
});

describe("coach route without a key", () => {
  it("reports the coach as off and refuses chat requests politely", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { GET, POST } = await import("@/app/api/coach/route");
    expect(await (await GET()).json()).toMatchObject({ enabled: false });
    const res = await POST(
      new Request("http://localhost/api/coach", { method: "POST", body: "{}" }),
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "no_key" });
    vi.unstubAllEnvs();
  });
});
