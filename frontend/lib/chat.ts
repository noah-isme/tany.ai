import { resolveApiUrl } from "./env";

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSessionMessage {
  id: string;
  chatId: string;
  userInput: string;
  responseText: string;
  model: string;
  createdAt: string;
}

export type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: Date;
  streaming?: boolean;
};

export type ChatApiResponse = {
  chatId: string;
  answer: string;
  model: string;
};

export type AssistantReply = {
  chatId: string;
  model: string;
  message: ChatMessage;
};

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2)}`;
}

export function createUserMessage(content: string): ChatMessage {
  return {
    id: createId("user"),
    role: "user",
    content,
    createdAt: new Date(),
  };
}

export function createAssistantReplyFromText(content: string): ChatMessage {
  return {
    id: createId("assistant"),
    role: "assistant",
    content,
    createdAt: new Date(),
  };
}

export async function askAssistant(
  question: string,
  chatId?: string | null,
): Promise<AssistantReply> {
  const payload = {
    question: question,
    chatId: chatId || undefined
  };

  if (typeof window === "undefined") {
    const { apiFetch } = await import("./api-client");
    const response = await apiFetch<ChatApiResponse>("/api/v1/chat", {
      method: "POST",
      body: payload,
      withAuth: false,
    });

    return {
      chatId: response.chatId,
      model: response.model,
      message: createAssistantReplyFromText(response.answer),
    };
  }

  const response = await fetch(resolveApiUrl("/api/v1/chat"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Failed to call chat API: ${response.status}`);
  }
  const data = (await response.json()) as ChatApiResponse;

  return {
    chatId: data.chatId,
    model: data.model,
    message: createAssistantReplyFromText(data.answer),
  };
}

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onComplete: (result: { chatId: string; model: string }) => void;
  onError: (error: Error) => void;
}

/**
 * Sends a chat question and streams the response via SSE.
 * Falls back to the non-streaming endpoint if SSE fails.
 */
export async function askAssistantStream(
  question: string,
  chatId: string | null,
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const url = resolveApiUrl("/api/v1/chat/stream");
  const body = JSON.stringify({ question, chatId: chatId ?? undefined });
  
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal,
    });
    
    if (!response.ok) {
      throw new Error(`Chat stream failed: ${response.status}`);
    }
    
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("ReadableStream not supported");
    }
    
    const decoder = new TextDecoder();
    let buffer = "";

    const processLine = (line: string) => {
      if (!line.startsWith("data: ")) return;
      const json = line.slice(6);
      if (!json) return;

      try {
        const chunk = JSON.parse(json);
        if (chunk.done) {
          callbacks.onComplete({ chatId: chunk.chatId, model: chunk.model });
        } else if (chunk.text) {
          callbacks.onDelta(chunk.text);
        }
      } catch {
        // skip malformed JSON lines
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) processLine(line);
    }

    // Flush the decoder and process a final event that has no trailing newline.
    buffer += decoder.decode();
    if (buffer) processLine(buffer);
  } catch (err) {
    if (signal?.aborted) return;
    callbacks.onError(err instanceof Error ? err : new Error(String(err)));
  }
}

export async function createSession(title?: string): Promise<ChatSession> {
  const url = resolveApiUrl("/api/v1/chats");
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: title ?? "" }),
  });
  if (!res.ok) throw new Error(`Failed to create session: ${res.status}`);
  const json = await res.json();
  return json.data;
}

export async function listSessions(): Promise<ChatSession[]> {
  const url = resolveApiUrl("/api/v1/chats");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to list sessions: ${res.status}`);
  const json = await res.json();
  return json.data ?? [];
}

export async function getSessionMessages(sessionId: string): Promise<ChatSessionMessage[]> {
  const url = resolveApiUrl(`/api/v1/chats/${sessionId}/messages`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to get messages: ${res.status}`);
  const json = await res.json();
  return json.data ?? [];
}

export async function updateSessionTitle(sessionId: string, title: string): Promise<ChatSession> {
  const url = resolveApiUrl(`/api/v1/chats/${sessionId}`);
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error(`Failed to update title: ${res.status}`);
  const json = await res.json();
  return json.data;
}

export async function deleteSession(sessionId: string): Promise<void> {
  const url = resolveApiUrl(`/api/v1/chats/${sessionId}`);
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok) throw new Error(`Failed to delete session: ${res.status}`);
}

