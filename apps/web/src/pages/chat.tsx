import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {Answer,CopyButton} from "@/components/ai-answer";

import { ArrowDown, ArrowUp, Boxes, CodeXml, Database, Download, FileText, Folder, History, MessageSquare, Pencil, Plus, RefreshCw, Search, Sparkles, Square, Trash2, X } from "lucide-react";
import { AIOrb } from "@/components/dashboard/AIOrb";
import { ChatHistory } from "@/components/dashboard/chat-history";
import { DevBotButton } from "@/components/devbot/DevBotButton";
import { useProjects, useDeleteProject, confirmProjectDeletion } from "@/lib/queries/projects";
import { useChatMessages, useSendMessage, useDeleteChatMessages } from "@/lib/queries/chat";
import { GENERATE_STEPS } from "@/lib/project-generation";
import { streamReply } from "@/lib/stream-reply";
import { supabase } from "@/lib/supabase";
import "./chat.css";

const ideas = [
  { icon: Boxes, title: "Design a system", prompt: "Design a real-time collaboration service. Explain the trade-offs and sketch the data flow." },
  { icon: Database, title: "Plan a database", prompt: "Design a PostgreSQL schema for a subscription app with team workspaces." },
  { icon: CodeXml, title: "Review code", prompt: "Review this code for correctness and performance. Suggest a minimal fix and a regression test.\n\n" },
  { icon: FileText, title: "Draft an API", prompt: "Write an OpenAPI contract for a paginated project list with filtering and sorting." },
];

export function ChatPage() {
  const [params] = useSearchParams();
  const project = params.get("projectId");
  const projectId = project && project !== "common-chat" ? project : undefined;
  const [fresh] = useState(() => crypto.randomUUID());
  const id = projectId || params.get("thread") || fresh;
  return <Conversation key={(projectId ? "project" : "general") + id} id={id} projectId={projectId} />;
}

function Conversation({ id, projectId }: { id: string; projectId?: string }) {
  const general = !projectId;
  const [params, navigate] = useSearchParams();
  const location = useLocation();
  const client = useQueryClient();
  const projects = useProjects();
  const deletion = useDeleteProject();
  const project = projects.data?.find(item => item.id === projectId);
  const threads = useQuery({
    queryKey: ["threads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_threads").select("thread_id,title,updated_at").order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const history = useChatMessages(id, general);
  const messages = history.data ?? [];
  const send = useSendMessage(general);
  const deleteThread = useDeleteChatMessages(true);
  const clearProject = useDeleteChatMessages(false);
  const clear = general ? deleteThread : clearProject;
  const [deleteError, setDeleteError] = useState("");
  const [scope, setScope] = useState("all");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [partial, setPartial] = useState("");
  const [notice, setNotice] = useState("");
  const [usage, setUsage] = useState(0);
  const [away, setAway] = useState(false);
  const [legacy, setLegacy] = useState(() => {
    try { return !!localStorage.getItem("common_chat_messages"); } catch { return false; }
  });
  const active = useRef<AbortController | null>(null);
  const rail = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const started = useRef(false);
  const latest = messages.at(-1);
  const title = projectId ? project?.name ?? "Project chat" : threads.data?.find(t => t.thread_id === id)?.title || "New chat";
  const empty = !messages.length && !busy && !partial;
  const matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());

  useEffect(() => () => active.current?.abort(), []);
  useLayoutEffect(() => {
    if (!input.current) return;
    input.current.style.height = "auto";
    input.current.style.height = Math.min(input.current.scrollHeight, 190) + "px";
  }, [draft, empty]);
  function bottom() {
    const el = viewport.current;
    if (el) el.scrollTop = el.scrollHeight;
    follow.current = true;
    setAway(false);
  }
  useLayoutEffect(() => {
    if (follow.current) bottom();
  }, [latest?.id, partial, pending, busy]);

  function edit(value: string) {
    setDraft(value);
    input.current?.focus();
  }
  async function ask(value: string, retry = false) {
    const question = value.trim();
    if (!question || active.current || history.isLoading) return;
    if (question.length > 32000) return setNotice("Keep your message under 32,000 characters.");
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setUsage(0);
    setPartial("");
    setNotice("");
    follow.current = true;
    setAway(false);
    let saved = retry;
    try {
      if (!retry) {
        setDraft("");
        setPending(question);
        await send.mutateAsync({ projectId: id, content: question });
        saved = true;
        setPending("");
        if (general && !params.has("thread") && !controller.signal.aborted) navigate({ thread: id }, { replace: true });
      }
      controller.signal.throwIfAborted();
      const result = await streamReply(retry ? messages.slice(0, -1) : messages, question, projectId, scope, controller.signal, setPartial);
      controller.signal.throwIfAborted();
      await send.mutateAsync({ projectId: id, role: "assistant", content: result.answer });
      setPartial("");
      setUsage(result.tokens);
      if (result.truncated) setNotice("Response reached its length limit. Ask to continue.");
    } catch (error) {
      if (!saved) setDraft(question);
      setNotice(controller.signal.aborted ? "Response stopped." : error instanceof Error ? error.message : "Message could not be saved. Please retry.");
    } finally {
      active.current = null;
      setBusy(false);
      setPending("");
    }
  }
  useEffect(() => {
    if (!location.state?.initialQuery || started.current || !history.data) return;
    started.current = true;
    navigate(params, { replace: true, state: null });
    void ask(location.state.initialQuery);
  }, [history.data, location.state]);

  function newChat() {
    navigate({ thread: crypto.randomUUID() });
  }
  async function removeThread(threadId: string, name: string) {
    const current = general && threadId === id;
    if (deleteThread.isPending || (current && busy)) return;
    if (!confirm(`Delete chat “${name}”? All its messages will be permanently deleted.`)) return;
    setDeleteError("");
    try {
      await deleteThread.mutateAsync(threadId);
      if (current) {
        rail.current?.close();
        navigate({ thread: crypto.randomUUID() }, { replace: true });
      }
    } catch {
      const message = "Could not delete the chat. Please try again.";
      if (rail.current?.open) setDeleteError(message);
      else setNotice(message);
    }
  }
  async function importLegacy() {
    if (!confirm("Only import if the old messages on this browser are yours. Save them to this account?")) return;
    try {
      const thread = crypto.randomUUID();
      const old = JSON.parse(localStorage.getItem("common_chat_messages") || "[]");
      const rows = old.filter((m: { role: string }) => ["assistant", "user"].includes(m.role))
        .map((m: { role: string; content: string }) => ({ thread_id: thread, role: m.role, content: m.content }));
      if (!rows.length) throw new Error();
      const { error } = await supabase.from("general_messages").insert(rows);
      if (error) throw error;
      localStorage.removeItem("common_chat_messages");
      setLegacy(false);
      void client.invalidateQueries({ queryKey: ["threads"] });
      navigate({ thread });
    } catch { setNotice("Could not import this browser's chat."); rail.current?.close(); }
  }
  function download() {
    const text = messages.map(m => "## " + m.role + "\n\n" + m.content).join("\n\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    link.download = "devcanvas-chat.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const composer = <form className="dc-compose" onSubmit={event => { event.preventDefault(); void ask(draft); }}>
    <textarea ref={input} aria-label="Message DevCanvas AI" rows={1} placeholder="Ask about code, architecture or your project..."
      value={draft} onChange={event => setDraft(event.target.value)}
      onKeyDown={event => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (!event.repeat) void ask(draft);
        }
      }} />
    <div className="dc-controls">
      <button type="button" onClick={() => rail.current?.showModal()} title="Switch conversation or project">
        <Folder />{general ? "Select project" : "Switch project"}
      </button>
      {projectId && <select aria-label="Project context" value={scope} onChange={event => setScope(event.target.value)}>
        <option value="all">All artifacts</option>
        {GENERATE_STEPS.map(step => <option key={step.key} value={step.field}>{step.label}</option>)}
      </select>}
      {busy ? <button type="button" className="dc-send" aria-label="Stop response" onClick={() => active.current?.abort()}><Square fill="currentColor" /></button> :
        <button type="submit" className="dc-send" aria-label="Send message" disabled={!draft.trim() || history.isLoading || deletion.isPending || clear.isPending}><ArrowUp /></button>}
    </div>
  </form>;

  return <div className="dc-chat">
    <header className="dc-chat-head">
      <button aria-label="Conversation history" title="History" onClick={() => rail.current?.showModal()}><History /></button>
      <button aria-label="New chat" title="New chat" onClick={newChat}><Plus /></button>
      <strong>{title}</strong>
      {projectId && <Link to={"/app/projects/" + id}>Open project</Link>}
      {!!messages.length && <>
        <button onClick={download} title="Export loaded messages" aria-label="Export loaded messages"><Download /></button>
        <button disabled={busy || deletion.isPending || clear.isPending} title={general ? "Delete chat" : "Clear project messages"} aria-label={general ? "Delete chat" : "Clear project messages"} onClick={async () => {
          if (general) return removeThread(id, title);
          if (!confirm("Permanently delete all messages in this conversation?")) return;
          try {
            await clear.mutateAsync(id);
            setNotice(""); setPartial(""); setUsage(0);
          } catch { setNotice("Could not clear this chat."); }
        }}><Trash2 /></button>
      </>}
      <DevBotButton inline />
    </header>
    <dialog ref={rail} className="dc-history" aria-label="Conversation history">
      <header>Conversations<button aria-label="Close history" onClick={() => rail.current?.close()}><X /></button></header>
      <label><Search /><input placeholder="Search chats and projects" aria-label="Search chats and projects" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <button onClick={newChat}><Plus />New chat</button>
      {legacy && <button onClick={importLegacy}>Import previous browser chat</button>}
      <h3>Projects</h3>
      {projects.isError && <button onClick={() => void projects.refetch()}>Retry projects</button>}
      {projects.data?.filter(p => matches(p.name)).map(p => (
        <div key={p.id} className="dc-thread-row">
          <button onClick={() => { rail.current?.close(); navigate({ projectId: p.id }); }}><Folder /><span>{p.name}</span></button>
          <button title="Delete entire project" aria-label={`Delete entire project: ${p.name}`}
            disabled={deletion.isPending || (projectId === p.id && (busy || clearProject.isPending))}
            onClick={() => {
              if (!confirmProjectDeletion(p.name)) return;
              deletion.mutate(p.id, { onSuccess: () => {
                if (p.id !== projectId) return;
                rail.current?.close();
                navigate({thread:crypto.randomUUID()}, {replace:true});
              } });
            }}><Trash2 /></button>
        </div>
      ))}
      {deletion.isError && <p role="alert" className="text-sm text-rose-300">Could not delete project. Please retry.</p>}
      <h3>Recent chats</h3>
      {threads.isError && <button onClick={() => void threads.refetch()}>Retry history</button>}
      {deleteError && <p role="alert" className="text-sm text-rose-300">{deleteError}</p>}
      {threads.data?.filter(t => matches(t.title)).map(t => (
        <div key={t.thread_id} className="dc-thread-row">
          <button onClick={() => { rail.current?.close(); navigate({ thread: t.thread_id }); }}>
            <MessageSquare /><span>{t.title}</span>
          </button>
          <button title="Delete chat" aria-label={`Delete chat: ${t.title}`}
            disabled={deleteThread.isPending || (general && t.thread_id === id && busy)}
            onClick={() => removeThread(t.thread_id, t.title)}><Trash2 /></button>
        </div>
      ))}
    </dialog>
    <div ref={viewport} data-message-viewport="" className="dc-transcript" onScroll={event => {
      const el = event.currentTarget;
      const nearEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
      if (follow.current === nearEnd) return;
      follow.current = nearEnd;
      setAway(!follow.current);
    }}>
      <div className="dc-reading">
        <ChatHistory history={history} viewport={viewport} />
        {history.isLoading ? <p role="status">Loading conversation...</p> : empty && !history.isError ? (
          <div className="dc-welcome">
            <AIOrb variant="fluid-dots" size={92} renderScale={1.25} />
            <h1>{general ? "What are you working on?" : "Ask about " + title}</h1>
            {composer}
            <div className="dc-ideas">{ideas.map(({ icon: Icon, title, prompt }) =>
              <button key={title} onClick={() => edit(prompt)}><Icon />{title}</button>
            )}</div>
          </div>
        ) : messages.map(message => (
          <article className={"dc-msg " + message.role} key={message.id}>
            {message.role === "assistant" && <header><Sparkles />DevCanvas AI</header>}
            {message.role === "assistant" ? <Answer text={message.content} /> : <p>{message.content}</p>}
            {message.role !== "system" && <footer>
              <CopyButton text={message.content} />
              {message.role === "user" && <button title="Edit as new message" aria-label="Edit as new message" onClick={() => edit(message.content)}><Pencil /></button>}
              {message === latest && !busy && <button disabled={!!draft} title="Retry" onClick={() => {
                if (message.role === "user") void ask(message.content, true);
                else {
                  const question = messages.slice().reverse().find(m => m.role === "user");
                  if (question) void ask(question.content);
                }
              }}><RefreshCw />{message.role === "user" ? "Retry" : "Ask again"}</button>}
            </footer>}
          </article>
        ))}
        {pending && latest?.content !== pending && <article className="dc-msg user"><p>{pending}</p></article>}
        {(busy || partial) && <article className="dc-msg assistant">
          <header><Sparkles />DevCanvas AI</header>
          {partial ? <><Answer text={partial} />{!busy && <CopyButton text={partial} />}</> : <span role="status">Thinking...</span>}
        </article>}
      </div>
    </div>
    <div className="dc-dock">
      {away && <button aria-label="Jump to latest" className="dc-bottom" onClick={bottom}><ArrowDown /></button>}
      {notice && <p role="status">{notice}</p>}
      {!empty && composer}
      <small>{usage ? usage.toLocaleString() + " tokens for last response / " : ""}Check generated code before using it.</small>
    </div>
  </div>;
}
