import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUp, ArrowUpRight, Boxes, Code2, Database, FileText, FolderOpen, Plus, Server, ShieldCheck, Sparkles } from "lucide-react";
import { useProjects } from "@/lib/queries/projects";
import { useAuth } from "@/lib/auth-context";
import { AIOrb } from "@/components/dashboard/AIOrb";
import { useBuilderUsage } from "@/features/builder/usage";
import "./workspace.css";

const tools = [
  ["architecture", "Architecture", "architecture", Boxes],
  ["database_schema", "Database", "database", Database],
  ["api_spec", "API specification", "api-generator", Code2],
  ["security_report", "Security", "security", ShieldCheck],
  ["documentation", "Documentation", "documentation", FileText],
  ["deployment_plan", "Deployment", "deployment", Server],
] as const;
const prompts = [
  ["Choose a stack", "Help me choose a technology stack for my project. Ask about requirements first."],
  ["Scale PostgreSQL", "How should I scale my project's PostgreSQL database for 100k daily users?"],
  ["Compare frameworks", "Compare Next.js with a Vite React app for my project."],
  ["Review OAuth", "Give me an OAuth2 and JWT security review checklist for my project."],
];
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function DevAI() {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  function ask(query: string) {
    if (query.trim()) navigate("/app/chat", { state: { initialQuery: query.trim() } });
  }
  return <section className="ws-panel ws-ai">
    <h2><AIOrb size={40} renderScale={1.5} /> DevAI</h2>
    <h3>What are you building?</h3>
    <form onSubmit={e => { e.preventDefault(); ask(input); }}>
      <input aria-label="Ask DevAI" placeholder="Ask about your stack, schema or API…" value={input}
        onChange={e => setInput(e.target.value)} />
      <button aria-label="Send to DevAI" disabled={!input.trim()}><ArrowUp /></button>
    </form>
    <div className="ws-chips">{prompts.map(([label, query]) =>
      <button key={label} onClick={() => ask(query)}>{label}</button>)}</div>
  </section>;
}

function Usage() {
  const { data } = useBuilderUsage();
  return <Link className="ws-usage" to="/app/settings">Builder messages today
    <strong>{typeof data?.used === "number" ? data.used + " / " + (data.limit ?? "∞") : "—"}</strong>
  </Link>;
}

export function WorkspacePage() {
  const { profile } = useAuth();
  const { data, isError, refetch } = useProjects();
  const [filter, setFilter] = useState("All");
  const rows = useMemo(() => (data ?? []).map(project => {
    const saved = tools.filter(([key]) => Boolean(project[key]));
    return { project, count: saved.length, time: Date.parse(project.updated_at) || 0 };
  }).sort((a,b) => b.time - a.time), [data]);
  const current = rows.find(row => row.project.status !== "archived");
  const next = current && tools.find(([key]) => !current.project[key]);
  const filtered = rows.filter(({count}) => filter === "All" || (filter === "Generated" ? count > 0 : count === 0));
  const hour = new Date().getHours();
  const stats = [
    ["Projects", rows.length, FolderOpen, "projects"],
    ["Saved artifacts", rows.reduce((sum,row) => sum + row.count, 0), FileText, "projects"],
    ["Architecture plans", rows.filter(r => r.project.architecture).length, Boxes, "architecture"],
    ["Security reports", rows.filter(r => r.project.security_report).length, ShieldCheck, "security"],
  ] as const;

  return <div className="ws-page">
    <header>
      <div><small>Workspace</small>
        <h1>Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, {profile?.full_name?.trim().split(" ")[0] || "there"}</h1>
      </div>
      <Link className="ws-primary" to="/app/projects/new"><Plus />New project</Link>
    </header>
    <div className="ws-grid">
      <DevAI />
      <section className="ws-panel ws-resume">
        <h2><Sparkles />Continue building</h2>
        {!data ? <p>{isError ? "Project unavailable" : "Finding your latest project…"}</p> : current ? <>
          <Link className="ws-name" to={"/app/projects/" + current.project.id}>{current.project.name}</Link>
          <p>{current.count} of {tools.length} artifacts saved</p>
          <div className="ws-track" aria-hidden="true">{tools.map(([key]) =>
            <i key={key} data-saved={!!current.project[key]} />)}</div>
          <Link className="ws-next" to={next ? "/app/" + next[2] + "?projectId=" + current.project.id : "/app/projects/" + current.project.id + "/build"}>
            {next ? "Next · " + next[1] : "Open App Builder"} <ArrowRight />
          </Link>
        </> : <>
          <h3>Start a new project</h3><p>Describe your idea to create an engineering blueprint.</p>
          <Link className="ws-next" to="/app/projects/new">Get started <ArrowRight /></Link>
        </>}
        <Usage />
      </section>
    </div>
    <div className="ws-metrics">{stats.map(([label, value, Icon, path]) =>
      <Link key={label} to={"/app/" + path}><Icon /><span>{label}</span><strong>{data ? value : "—"}</strong></Link>)}</div>
    <div className="ws-grid">
      <section className="ws-panel">
        <div className="ws-title"><h2>Recent projects</h2><Link to="/app/projects">View all <ArrowUpRight /></Link></div>
        <div className="ws-chips">{["All","Generated","No artifacts"].map(label =>
          <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>)}</div>
        {isError && <p role="alert">Could not refresh projects. <button onClick={() => void refetch()}>Retry</button></p>}
        {!data && !isError && <p role="status">Loading projects…</p>}
        {data && !filtered.length && <p>{rows.length ? "No projects match this filter." : "Your projects will appear here."}</p>}
        {filtered.slice(0,5).map(({project,count,time}) =>
          <Link key={project.id} className="ws-row" to={"/app/projects/" + project.id}>
            <FolderOpen /><div><b>{project.name}</b><p>{project.description || project.status}</p></div>
            <span>{count}/{tools.length} saved</span><time>{time ? date.format(time) : "—"}</time><ArrowUpRight />
          </Link>)}
      </section>
      <section className="ws-panel ws-tools"><h2>Quick generators</h2>
        {tools.map(([key,label,path,Icon]) => <Link key={key} className="ws-row" to={"/app/" + path}>
          <Icon /><b>{label}</b><ArrowUpRight /></Link>)}
      </section>
    </div>
  </div>;
}
