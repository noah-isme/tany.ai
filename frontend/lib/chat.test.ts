import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import { apiFetch } from "./api-client";
import { resolveApiUrl } from "./env";
import {
  askAssistant,
  askAssistantStream,
  createAssistantReplyFromText,
  createUserMessage,
  type ChatApiResponse,
} from "./chat";

vi.mock("./api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api-client")>();
  return {
    ...actual,
    apiFetch: vi.fn(),
  };
});

describe("chat helpers", () => {
  beforeEach(() => {
    vi.mocked(apiFetch).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates user messages with unique IDs", () => {
    const message = createUserMessage("Halo");
    expect(message.role).toBe("user");
    expect(message.id).toMatch(/user-/);
    expect(message.createdAt).toBeInstanceOf(Date);
  });

  it("creates assistant replies from plain text", () => {
    const message = createAssistantReplyFromText("Sukses");
    expect(message.role).toBe("assistant");
    expect(message.content).toBe("Sukses");
  });

  it("calls the chat API and maps the response", async () => {
    const payload: ChatApiResponse = {
      chatId: "123",
      answer: "Halo kembali",
      model: "mock-model",
    };

    const isServerLike = typeof window === "undefined";
    let fetchMock: ReturnType<typeof vi.fn> | null = null;

    if (isServerLike) {
      vi.mocked(apiFetch).mockResolvedValueOnce(payload);
    } else {
      fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => payload,
        headers: new Headers({ "content-type": "application/json" }),
      } as Response);
      vi.stubGlobal("fetch", fetchMock);
    }

    const result = await askAssistant("Apa kabar?", null);

    if (isServerLike) {
      expect(apiFetch).toHaveBeenCalledWith("/api/v1/chat", {
        method: "POST",
        body: { question: "Apa kabar?" },
        withAuth: false,
      });
    } else if (fetchMock) {
      expect(fetchMock).toHaveBeenCalledWith(resolveApiUrl("/api/v1/chat"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ question: "Apa kabar?" }),
        cache: "no-store",
      });
    }

    expect(result.chatId).toBe("123");
    expect(result.message.role).toBe("assistant");
    expect(result.message.content).toBe("Halo kembali");
  });
});

describe("askAssistantStream", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function streamOf(reads: string[]): Response {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const r of reads) controller.enqueue(encoder.encode(r));
        controller.close();
      },
    });
    return new Response(body, { status: 200 });
  }

  async function run(reads: string[]) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamOf(reads)));
    const deltas: string[] = [];
    const onComplete = vi.fn();
    const onError = vi.fn();
    await askAssistantStream("Halo", null, {
      onDelta: (t) => deltas.push(t),
      onComplete,
      onError,
    });
    return { deltas, onComplete, onError };
  }

  const done = { done: true, chatId: "c1", model: "m1" };
  const ev = (o: object) => `data: ${JSON.stringify(o)}`;

  it("handles multiple events in one read", async () => {
    const { deltas, onComplete, onError } = await run([
      `${ev({ text: "a" })}\n\n${ev({ text: "b" })}\n\n${ev(done)}\n\n`,
    ]);
    expect(deltas).toEqual(["a", "b"]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ chatId: "c1", model: "m1" });
    expect(onError).not.toHaveBeenCalled();
  });

  it("handles an event split across two reads", async () => {
    const full = ev({ text: "halo dunia" });
    const { deltas, onComplete } = await run([
      `${ev({ text: "x" })}\n\n${full.slice(0, 12)}`,
      `${full.slice(12)}\n\n${ev(done)}\n\n`,
    ]);
    expect(deltas).toEqual(["x", "halo dunia"]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ chatId: "c1", model: "m1" });
  });

  it("flushes a final event without a trailing newline", async () => {
    const { deltas, onComplete } = await run([
      `${ev({ text: "a" })}\n\n${ev({ text: "b" })}\n\n`,
      ev(done),
    ]);
    expect(deltas).toEqual(["a", "b"]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ chatId: "c1", model: "m1" });
  });
});
