import { useState, useEffect, useRef, useMemo } from "react";
import { Send, Loader2, User, Trash2, AlertCircle, ChevronLeft, ChevronRight, Copy, Check, MessageSquare } from "lucide-react";
import { Button, Input } from "@ui/index";
import { useChatMessages, useSendMessage, useDeleteChatMessages, chatKeys } from "@/lib/queries/chat";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn } from "@utils/index";
import type { Project } from "@types-pkg/index";
import botLogo from "../../styles/botlogo.png";

function RichChatMessage({ text }: { text: string }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const parts = useMemo(() => {
    const codeRegex = /```(\w*)\n([\s\S]*?)```/g;
    const items = [];
    let lastIndex = 0;
    let match;

    while ((match = codeRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        items.push({ type: "text", content: text.substring(lastIndex, match.index) });
      }
      items.push({ type: "code", language: match[1] || "plaintext", content: match[2] });
      lastIndex = codeRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      items.push({ type: "text", content: text.substring(lastIndex) });
    }

    return items;
  }, [text]);

  const handleCopy = (code: string, idx: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const formatInline = (str: string) => {
    let processed = str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong class="text-neutral-100 font-semibold">$1</strong>');
    processed = processed.replace(/`(.*?)`/g, '<code class="bg-white/5 border border-white/5 px-1.5 py-0.5 rounded font-mono text-[11.5px] text-indigo-300">$1</code>');
    return processed;
  };

  return (
    <div className="space-y-3 leading-relaxed text-xs select-text">
      {parts.map((p, idx) => {
        if (p.type === "code") {
          return (
            <div key={idx} className="my-2.5 overflow-hidden rounded-lg border border-white/5 bg-neutral-950/60 shadow-md">
              <div className="flex items-center justify-between border-b border-white/5 bg-neutral-900/40 px-3 py-1.5 font-mono text-[10px] text-neutral-450">
                <span className="uppercase font-semibold tracking-wider">{p.language}</span>
                <button
                  onClick={() => handleCopy(p.content, idx)}
                  className="flex items-center gap-1 hover:text-white transition-colors"
                >
                  {copiedIndex === idx ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 text-[11px] font-mono text-neutral-200 text-left leading-relaxed select-text bg-black/20">
                <code>{p.content}</code>
              </pre>
            </div>
          );
        }

        const lines = p.content.split("\n");
        return (
          <div key={idx} className="space-y-1.5 text-left font-sans">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (trimmed === "") return null;

              // Bullet points
              const listMatch = line.match(/^[\*\-\+]\s+(.*)/);
              if (listMatch) {
                return (
                  <ul key={lIdx} className="list-disc pl-4 text-neutral-300 space-y-1">
                    <li dangerouslySetInnerHTML={{ __html: formatInline(listMatch[1]) }} />
                  </ul>
                );
              }

              // Numbered list
              const numListMatch = line.match(/^\d+\.\s+(.*)/);
              if (numListMatch) {
                return (
                  <ol key={lIdx} className="list-decimal pl-4 text-neutral-300 space-y-1">
                    <li dangerouslySetInnerHTML={{ __html: formatInline(numListMatch[1]) }} />
                  </ol>
                );
              }

              // Headings
              const headingMatch = line.match(/^(#{1,6})\s+(.*)/);
              if (headingMatch) {
                const level = headingMatch[1].length;
                const headingText = headingMatch[2];
                if (level === 1) return <h1 key={lIdx} className="text-sm font-semibold tracking-tight text-white mt-3 mb-1">{headingText}</h1>;
                if (level === 2) return <h2 key={lIdx} className="text-xs font-semibold tracking-tight text-white mt-2.5 mb-1">{headingText}</h2>;
                return <h3 key={lIdx} className="text-[11px] font-semibold uppercase tracking-wider text-neutral-450 mt-2 mb-0.5">{headingText}</h3>;
              }

              return (
                <p
                  key={lIdx}
                  className="text-neutral-300 my-1"
                  dangerouslySetInnerHTML={{ __html: formatInline(line) }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function ProjectContextPanel({ project, overallScore }: { project: Project; overallScore: number }) {
  const [collapsed, setCollapsed] = useState(false);
  const sendMessage = useSendMessage();
  const deleteMessages = useDeleteChatMessages();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading } = useChatMessages(project.id);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isGenerating]);

  async function handleSend(text?: string) {
    const content = (text ?? input).trim();
    if (!content || isGenerating) return;

    setError(null);
    setInput("");
    setIsGenerating(true);

    try {
      // 1. Save user message to database
      await sendMessage.mutateAsync({ projectId: project.id, content });

      // 2. Format history for Gemini chat Edge Function
      const rawHistory = messages ?? [];
      const formattedHistory: { role: "user" | "assistant"; content: string }[] = [];

      // Prepend project specs context
      formattedHistory.push({
        role: "user",
        content: `You are DevCanvas AI, a senior software architect and assistant. You are dedicated to helping upgrade, maintain, performance-tune, and resolve issues for this project:
- Name: "${project.name}"
- Description: "${project.description || "No description provided."}"

Here is the current specification context generated for the project:
[ARCHITECTURE DESIGN]
${project.architecture || "Not generated yet."}

[DATABASE SCHEMA]
${project.database_schema || "Not generated yet."}

[API SPECIFICATION]
${project.api_spec || "Not generated yet."}

[SECURITY AUDIT REPORT]
${project.security_report || "Not generated yet."}

[DEPLOYMENT CONFIGURATION]
${project.deployment_plan || "Not generated yet."}

[DOCUMENTATION SPECIFICATION]
${project.documentation || "Not generated yet."}

Please use these specs to answer the user's questions about this project context.`
      });

      formattedHistory.push({
        role: "assistant",
        content: `Understood! I have fully loaded the specifications, active schemas, and code architectures for "${project.name}". How can I help you upgrade or resolve issues today?`
      });

      // Append user / assistant messages history
      rawHistory.forEach((msg) => {
        if (msg.role === "system") return;
        const lastMsg = formattedHistory[formattedHistory.length - 1];
        if (lastMsg && lastMsg.role === msg.role) {
          lastMsg.content += "\n" + msg.content;
        } else {
          formattedHistory.push({ role: msg.role as any, content: msg.content });
        }
      });

      // Append current user message
      const lastMsg = formattedHistory[formattedHistory.length - 1];
      if (lastMsg && lastMsg.role === "user") {
        lastMsg.content += "\n" + content;
      } else {
        formattedHistory.push({ role: "user", content });
      }

      // 3. Request Edge Function
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated.");

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ messages: formattedHistory }),
        }
      );

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error ?? `Request failed (${res.status})`);
      }

      const data = await res.json();
      if (!data.reply) throw new Error("No response from AI.");

      // 4. Save AI reply to database
      await supabase.from("chat_messages").insert({
        project_id: project.id,
        role: "assistant",
        content: data.reply,
      });

      await queryClient.invalidateQueries({ queryKey: chatKeys.messages(project.id) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get AI response.");
    } finally {
      setIsGenerating(false);
    }
  }

  if (collapsed) {
    return (
      <aside className="hidden xl:block shrink-0 w-12 border-l border-white/10 bg-[#09090B]/90 backdrop-blur-xl p-2 text-center transition-all duration-300">
        <button
          onClick={() => setCollapsed(false)}
          className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/10 transition-colors mx-auto"
          title="Expand Chat"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="mt-8 space-y-6">
          <button
            onClick={() => setCollapsed(false)}
            className="p-2 rounded-xl border border-white/[0.06] bg-white/[0.02] text-neutral-400 hover:text-white hover:border-white/15 transition-all mx-auto flex items-center justify-center"
            title="Open AI Chat"
          >
            <MessageSquare className="h-4 w-4" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden xl:flex flex-col shrink-0 w-[350px] border-l border-white/10 bg-[#09090B]/90 backdrop-blur-xl text-left h-[calc(100vh-3.5rem)] sticky top-14 transition-all duration-300 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400 shrink-0" />
          <span className="font-heading text-xs font-bold uppercase tracking-wider text-neutral-200">
            Project AI Chat
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#34d399]" />
        </div>
        <div className="flex items-center gap-2">
          {messages && messages.length > 0 && (
            <button
              onClick={() => deleteMessages.mutate(project.id)}
              disabled={deleteMessages.isPending}
              className="p-1 rounded text-neutral-400 hover:text-rose-400 hover:bg-white/5 transition-colors"
              title="Clear Chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={() => setCollapsed(true)}
            className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Collapse Panel"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
          </div>
        ) : !messages || messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-2 py-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A0A0E] border border-white/10 mb-4 shrink-0 overflow-hidden">
              <img
                src={botLogo}
                alt="AI Assistant"
                className="h-7 w-7 object-contain"
              />
            </div>
            <h4 className="font-sans text-sm font-bold text-white">
              AI Project Architect
            </h4>
            <p className="mt-1 text-xs text-neutral-400 leading-relaxed max-w-[240px]">
              Ask me anything about upgrading, debugging, or expanding this project specs. I have full context.
            </p>
            <div className="mt-6 w-full space-y-2 text-left">
              {[
                "Optimize schema & database performance",
                "Explain the system architecture",
                "Check security vulnerabilities",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  className="w-full rounded-lg border border-white/5 bg-white/[0.01] px-3 py-2 text-left text-xs text-neutral-300 transition-colors hover:border-white/10 hover:bg-white/[0.03]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-2.5",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {msg.role !== "user" && (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0A0A0E] border border-white/10 mt-1">
                  <img
                    src={botLogo}
                    alt="AI Assistant"
                    className="h-5 w-5 object-contain"
                  />
                </span>
              )}
              <div
                className={cn(
                  "max-w-[85%] rounded-xl px-3 py-2.5 text-[13px] leading-relaxed shadow-sm border",
                  msg.role === "user"
                    ? "bg-emerald-500/10 border-emerald-500/20 text-neutral-100"
                    : "border-white/5 bg-white/[0.02] text-neutral-200"
                )}
              >
                {msg.role === "user" ? (
                  <div className="whitespace-pre-wrap select-text">{msg.content}</div>
                ) : (
                  <RichChatMessage text={msg.content} />
                )}
              </div>
              {msg.role === "user" && (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5 mt-1">
                  <User className="h-3.5 w-3.5 text-neutral-450" />
                </span>
              )}
            </div>
          ))
        )}

        {isGenerating && (
          <div className="flex gap-2.5 justify-start">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0A0A0E] border border-white/10 mt-1">
              <img
                src={botLogo}
                alt="AI Assistant"
                className="h-5 w-5 object-contain"
              />
            </span>
            <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              <span className="text-xs text-neutral-400">Thinking…</span>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2.5 text-xs text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <div className="p-4 pb-24 border-t border-white/10 shrink-0 bg-[#09090B]/40">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask AI about this project..."
            disabled={isGenerating}
            className="flex-1 bg-black/40 border-white/5 focus:border-emerald-500/30 text-xs"
          />
          <Button
            size="icon"
            onClick={() => handleSend()}
            disabled={!input.trim() || isGenerating}
            className="bg-emerald-500 hover:bg-emerald-600 text-white shrink-0 h-9 w-9 flex items-center justify-center rounded-xl transition-all"
            aria-label="Send message"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>
    </aside>
  );
}
