"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  askAssistantStream,
  ChatMessage,
  createAssistantReplyFromText,
  createUserMessage,
  ChatSession,
  listSessions,
  getSessionMessages,
  deleteSession
} from "@/lib/chat";
import { fetchKnowledgeBase, type KnowledgeBase } from "@/lib/knowledge";
import { ChatBubble } from "./ChatBubble";
import { ChatInput } from "./ChatInput";
import { ChatSessionList } from "./ChatSessionList";
import { History } from "lucide-react";

function buildAssistSnippet(base: KnowledgeBase): string {
  const services = base.services.slice(0, 3).map((service) => service.name);
  const projects = base.projects
    .filter((project) => project.isFeatured)
    .concat(base.projects)
    .slice(0, 1);
  const intro = base.profile.name
    ? `Hai! Saya ${base.profile.name}.`
    : "Hai!";
  const serviceText = services.length
    ? `Saya bisa membantu ${services.join(", ")}.`
    : "Saya siap membantu kebutuhanmu.";
  const projectText = projects.length
    ? `Contoh proyek terbaru: ${projects[0].title}.`
    : "Senang bisa berbagi portofolio saya.";

  return `${intro} ${serviceText} ${projectText}`;
}

function toChatMessages(
  msgs: Awaited<ReturnType<typeof getSessionMessages>>,
): ChatMessage[] {
  return msgs.map((m) => ({
    id: m.id,
    role: m.userInput ? "user" : "assistant",
    content: m.userInput || m.responseText,
    createdAt: new Date(m.createdAt),
  }));
}

type ChatWindowProps = {
  initialKnowledge?: KnowledgeBase | null;
};

export function ChatWindow({ initialKnowledge = null }: ChatWindowProps) {
  const shouldReduceMotion = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [, setIsStreaming] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeBase | null>(initialKnowledge);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showSessions, setShowSessions] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const interactedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    listSessions().then(setSessions).catch(() => {});
  }, []);

  const loadSessionMessages = async (id: string) => {
    try {
      const msgs = await getSessionMessages(id);
      setMessages(toChatMessages(msgs));
    } catch {
      // Error loading messages
    }
  };

  useEffect(() => {
    const lastSessionId = localStorage.getItem("tany_last_session");
    if (!lastSessionId) return;
    let active = true;
    getSessionMessages(lastSessionId)
      .then((msgs) => {
        // Skip if the user already started or switched a conversation meanwhile.
        if (!active || interactedRef.current) return;
        setChatId(lastSessionId);
        setMessages(toChatMessages(msgs));
      })
      .catch(() => {
        if (!active) return;
        if (localStorage.getItem("tany_last_session") === lastSessionId) {
          localStorage.removeItem("tany_last_session");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (chatId) {
      localStorage.setItem("tany_last_session", chatId);
    }
  }, [chatId]);

  useEffect(() => {
    if (initialKnowledge) {
      return;
    }
    let active = true;
    fetchKnowledgeBase()
      .then((data) => {
        if (!active) return;
        setKnowledge(data);
      })
      .catch(() => {
        if (!active) return;
        setKnowledgeError("Gagal memuat knowledge base.");
      });
    return () => {
      active = false;
    };
  }, [initialKnowledge]);

  const handleSend = async (question: string) => {
    interactedRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const userMessage = createUserMessage(question);
    const botMessage = { ...createAssistantReplyFromText(""), streaming: true };
    setMessages((previous) => [...previous, userMessage, botMessage]);
    setIsLoading(false);
    setIsStreaming(true);
    setRetryMessage(null);

    await askAssistantStream(
      question,
      chatId,
      {
        onDelta: (text) => {
          if (abortController.signal.aborted) return;
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === "assistant") {
              updated[updated.length - 1] = { ...last, content: last.content + text };
            }
            return updated;
          });
        },
        onComplete: (result) => {
          if (abortController.signal.aborted) return;
          setIsStreaming(false);
          const isNewSession = !chatId;
          setChatId(result.chatId);
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === "assistant") {
              updated[updated.length - 1] = { ...last, streaming: false };
            }
            return updated;
          });
          
          if (isNewSession) {
            listSessions().then(setSessions).catch(() => {});
          }
        },
        onError: () => {
          if (abortController.signal.aborted) return;
          setIsStreaming(false);
          setMessages((previous) => {
            const updated = [...previous];
            const last = updated[updated.length - 1];
            const fallback = createAssistantReplyFromText(
              "Maaf, terjadi kendala saat memproses pesan. Silakan coba lagi.",
            );
            if (last && last.role === "assistant" && last.content === "") {
              updated[updated.length - 1] = fallback;
            } else {
              updated.push(fallback);
            }
            return updated;
          });
          setRetryMessage(question);
        },
      },
      abortController.signal
    );
  };

  const orderedMessages = useMemo(() => {
    return [...messages].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );
  }, [messages]);

  const assistSnippet = knowledge ? buildAssistSnippet(knowledge) : null;
  const quickReplies = useMemo(() => {
    const base = ["Harga layanan", "Durasi pengerjaan", "Contoh proyek"];
    const servicePrompts = knowledge
      ? knowledge.services.slice(0, 3).map((service) => `Ceritakan tentang ${service.name}`)
      : [];
    return Array.from(new Set([...base, ...servicePrompts]));
  }, [knowledge]);

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.scrollTo({
      top: containerRef.current.scrollHeight,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  }, [orderedMessages, isLoading, shouldReduceMotion]);

  const handleQuickReply = (text: string) => {
    if (isLoading) {
      return;
    }
    void handleSend(text);
  };

  const handleRetry = () => {
    if (!retryMessage) {
      return;
    }
    void handleSend(retryMessage);
  };

  const handleNewChat = () => {
    interactedRef.current = true;
    setMessages([]);
    setChatId(null);
    localStorage.removeItem("tany_last_session");
    if (window.innerWidth < 768) {
      setShowSessions(false);
    }
  };

  const handleSelectSession = (id: string) => {
    interactedRef.current = true;
    setChatId(id);
    loadSessionMessages(id);
    if (window.innerWidth < 768) {
      setShowSessions(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await deleteSession(id);
      setSessions(prev => prev.filter(s => s.id !== id));
      if (chatId === id) {
        handleNewChat();
      }
    } catch {
      // Failed to delete
    }
  };

  const showSkeleton = !knowledge && !knowledgeError;

  return (
    <div className="flex h-full w-full flex-1 relative">
      <ChatSessionList
        sessions={sessions}
        activeSessionId={chatId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        isOpen={showSessions}
        onClose={() => setShowSessions(false)}
      />
      <div className="flex flex-1 flex-col gap-4 h-full relative pl-0 md:pl-6 overflow-hidden min-w-0">
        <button
          onClick={() => setShowSessions(true)}
          className="md:hidden absolute left-0 top-0 z-10 p-2 text-muted-foreground hover:text-foreground bg-foreground/5 rounded-xl border border-border"
        >
          <History className="w-5 h-5" />
        </button>
      <div
        ref={containerRef}
        className="flex-1 space-y-4 overflow-y-auto rounded-3xl border border-border bg-foreground/5 p-5 shadow-inner shadow-black/20"
      >
        {assistSnippet ? (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 22 }}
            className="rounded-3xl border border-cyan-400/20 bg-gradient-to-r from-cyan-500/10 via-foreground/10 to-purple-500/10 p-4 text-sm leading-relaxed text-foreground/80 shadow-md backdrop-blur-md"
          >
            {assistSnippet}
          </motion.div>
        ) : null}
        {knowledgeError ? (
          <div className="rounded-3xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200">
            {knowledgeError}
          </div>
        ) : null}
        {showSkeleton ? <KnowledgeSkeleton /> : null}
        <AnimatePresence initial={false}>
          {orderedMessages.map((message) => (
            <motion.div
              key={message.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.95 }}
              transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 350, damping: 22 }}
            >
              <ChatBubble message={message} />
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading ? <TypingIndicator /> : null}
        <div />
      </div>
      <div className="space-y-3">
        {quickReplies.length ? (
          <div className="flex flex-wrap gap-2">
            {quickReplies.map((reply) => (
              <motion.button
                key={reply}
                type="button"
                onClick={() => handleQuickReply(reply)}
                disabled={isLoading}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.05, y: -2 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                className="rounded-full border border-border bg-foreground/5 px-3.5 py-1.5 text-sm text-foreground/80 transition-colors hover:border-cyan-400/40 hover:bg-foreground/15 hover:text-cyan-700 dark:hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-50"
              >
                {reply}
              </motion.button>
            ))}
          </div>
        ) : null}
        {retryMessage ? (
          <div className="flex items-center justify-between rounded-2xl border border-yellow-400/30 bg-yellow-400/10 px-4 py-3 text-xs text-yellow-800 dark:text-yellow-100">
            <span>Kendala jaringan. Coba kirim ulang?</span>
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-lg border border-yellow-200/30 px-3 py-1 font-semibold uppercase tracking-wide text-[10px] text-yellow-800 dark:text-yellow-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Retry
            </button>
          </div>
        ) : null}
        <ChatInput onSend={handleSend} disabled={isLoading} />
      </div>
      </div>
    </div>
  );
}

function KnowledgeSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="animate-pulse motion-reduce:animate-none rounded-3xl border border-border bg-foreground/[0.08] p-4"
        >
          <div className="h-3 w-1/4 rounded-full bg-foreground/10" />
          <div className="mt-3 h-4 w-3/4 rounded-full bg-foreground/10" />
          <div className="mt-2 h-4 w-2/3 rounded-full bg-foreground/5" />
        </div>
      ))}
    </div>
  );
}

function TypingIndicator() {
  const shouldReduceMotion = useReducedMotion();
  return (
    <div className="flex justify-start">
      <div className="rounded-3xl border border-cyan-400/20 bg-foreground/10 px-4 py-2.5 text-xs text-foreground/80 backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((index) => (
            shouldReduceMotion ? (
              <span
                key={index}
                className="inline-block h-2 w-2 rounded-full bg-cyan-500 dark:bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
              />
            ) : (
              <motion.span
                key={index}
                className="inline-block h-2 w-2 rounded-full bg-cyan-500 dark:bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
                animate={{
                  y: [0, -5, 0],
                  opacity: [0.4, 1, 0.4],
                  scale: [0.85, 1.2, 0.85],
                }}
                transition={{
                  duration: 0.7,
                  repeat: Infinity,
                  delay: index * 0.15,
                  ease: "easeInOut",
                }}
              />
            )
          ))}
        </div>
      </div>
    </div>
  );
}
