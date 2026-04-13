"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";

// ── Types ──────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface Props {
  /** Optional: pass the currently selected section row to give the AI context */
  sectionRow?: any;
}

// ── Config ─────────────────────────────────────────────────────────────────────

// Internal Next.js API route — Gemini-powered with full forensic knowledge base
const API_URL = "/api/chat";

const WELCOME: Message = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm your Forensic Evaluation Assistant. I can help you find information from previous evaluations, or suggest likely causes and preventive measures if you describe a pavement issue.",
};

// ── Helper ─────────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

/** Strip fields with null/undefined/empty values to keep the context concise */
function compactRow(row: any): string {
  if (!row) return "";
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v !== null && v !== undefined && v !== "" && k !== "geoShape") {
      clean[k] = v;
    }
  }
  return JSON.stringify(clean, null, 2);
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function ForensicChatBot({ sectionRow }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Focus input when panel opens
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { id: uid(), role: "user", content: text };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
          sectionContext: sectionRow ? compactRow(sectionRow) : null,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const detail = err.detail ?? `HTTP ${res.status}`;
        // Extract retry seconds from detail string if present
        const retryMatch = detail.match(/Retry in (\d+)s/);
        throw new Error(
          retryMatch
            ? `⏳ Too many requests — please wait ${retryMatch[1]} seconds and try again.`
            : detail
        );
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "assistant", content: data.reply },
      ]);
    } catch (e: any) {
      setError(e.message ?? "Failed to reach the chat service.");
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, sectionRow]);

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([WELCOME]);
    setError(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* ── Floating trigger button ── */}
      <button
        onClick={() => setOpen((v) => !v)}
        title={open ? "Close chat" : "Open AI assistant"}
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 rounded-full shadow-lg bg-[rgb(20,55,90)] hover:bg-[rgb(30,70,110)] text-white transition-all"
        aria-label="Forensic evaluations AI assistant"
      >
        {open ? (
          /* X icon */
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          /* Chat bubble icon */
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.77 9.77 0 01-4-.84L3 20l1.09-3.27A7.93 7.93 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        )}
      </button>

      {/* ── Chat panel ── */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 flex flex-col w-[360px] max-h-[520px] rounded-2xl shadow-2xl border border-gray-200 bg-white overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[rgb(20,55,90)] text-white shrink-0">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15M14.25 3.104c.251.023.501.05.75.082M19.8 15l-1.8-1.8m0 0a2.25 2.25 0 00-3.18 0M18 15l-3-3m-3 3l-3-3m6 0a2.25 2.25 0 01-3.18 0" />
              </svg>
              <div>
                <p className="text-sm font-semibold leading-tight">Forensic AI Assistant</p>
                {sectionRow && (() => {
                  const hw = sectionRow.Highway ?? sectionRow.Hwy ?? sectionRow.highway ?? null;
                  const county = sectionRow.County ?? sectionRow.county ?? null;
                  const parts = [hw, county].filter(Boolean).join(" — ");
                  return parts ? (
                    <p className="text-xs opacity-60 leading-tight truncate max-w-[200px]">
                      Context: {parts}
                    </p>
                  ) : null;
                })()}
              </div>
            </div>
            <button
              onClick={clearChat}
              title="Clear conversation"
              className="text-white opacity-60 hover:opacity-100 transition text-xs underline"
            >
              Clear
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-gray-50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[rgb(20,55,90)] text-white rounded-br-sm"
                      : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-2 shadow-sm">
                  <span className="flex gap-1 items-center h-4">
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className={`text-xs rounded-lg px-3 py-2 ${
                error.startsWith("⏳")
                  ? "text-amber-700 bg-amber-50 border border-amber-200"
                  : "text-red-600 bg-red-50 border border-red-200"
              }`}>
                {error}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="shrink-0 border-t border-gray-200 bg-white px-3 py-2 flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask about this section…"
              disabled={loading}
              className="flex-1 text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-[rgb(20,55,90)] transition disabled:bg-gray-50"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-[rgb(20,55,90)] text-white disabled:opacity-40 hover:bg-[rgb(30,70,110)] transition shrink-0"
              aria-label="Send"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </button>
          </div>

          {/* Powered by label */}
          <div className="shrink-0 text-center text-[10px] text-gray-400 pb-1.5">
            Powered by Gemini 1.5 · RPDB Forensic Evaluations
          </div>
        </div>
      )}
    </>
  );
}
