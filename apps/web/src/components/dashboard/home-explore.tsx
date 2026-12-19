import "@fontsource-variable/inter";
import reactLogo from "simple-icons/icons/react.svg";
import typescriptLogo from "simple-icons/icons/typescript.svg";
import tailwindcssLogo from "simple-icons/icons/tailwindcss.svg";
import supabaseLogo from "simple-icons/icons/supabase.svg";
import postgresqlLogo from "simple-icons/icons/postgresql.svg";
import githubLogo from "simple-icons/icons/github.svg";
import viteLogo from "simple-icons/icons/vite.svg";
import nodedotjsLogo from "simple-icons/icons/nodedotjs.svg";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, ArrowUp, ArrowUpRight, ChartNoAxesCombined, Search,
  CodeXml, Database, FileCode2, GitBranch, Github, Headphones, Layers3, ShoppingBag, Terminal,
} from "lucide-react";
import { observeVisibility } from "@/lib/observe-visibility";
import { ToolArt, type ToolArtKind } from "./tool-art";
import "./home-explore.css";

const stack = [
  { name: "React", logo: reactLogo },
  { name: "TypeScript", logo: typescriptLogo },
  { name: "Tailwind CSS", logo: tailwindcssLogo },
  { name: "Supabase", logo: supabaseLogo },
  { name: "PostgreSQL", logo: postgresqlLogo },
  { name: "GitHub", logo: githubLogo },
  { name: "Vite", logo: viteLogo },
  { name: "Node.js", logo: nodedotjsLogo },
];

function StackStrip() {
  return (
    <section className="dc-stack" aria-labelledby="dc-stack-title">
      <h2 id="dc-stack-title">Technologies behind DevCanvas</h2>
      <div className="dc-stack-window">
        <div className="dc-stack-track">
          {[0, 1].map(copy => (
            <ul key={copy} aria-hidden={copy === 1}>
              {stack.map(({ name, logo }) => (
                <li key={name}><img src={logo} width="26" height="26" alt="" />{name}</li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

interface Tool {
  title: string;
  description: string;
  path: string;
  art: ToolArtKind;
  color: string;
}

const tools: Record<string, Tool[]> = {
  Plan: [
    { title: "Architecture", description: "Map services, dependencies and data flow in a system diagram.", path: "architecture", art: "layers", color: "#649eff" },
    { title: "Database designer", description: "Turn your data model into tables, relationships and SQL.", path: "database", art: "data", color: "#b08aff" },
    { title: "API generator", description: "Define endpoints, request bodies and responses for your API.", path: "api-generator", art: "api", color: "#56d5c4" },
  ],
  Build: [
    { title: "AI chat", description: "Work through a coding problem with your project in context.", path: "chat", art: "chat", color: "#ffa66c" },
    { title: "UI generator", description: "Describe a screen and generate React and Tailwind code.", path: "ui-generator", art: "ui", color: "#7b9cff" },
    { title: "Repo analyzer", description: "Trace files and dependencies in a public GitHub repository.", path: "repo", art: "repo", color: "#ce8cfb" },
  ],
  Ship: [
    { title: "Security center", description: "Review potential issues and prioritize fixes before release.", path: "security", art: "security", color: "#4dd4b7" },
    { title: "Documentation", description: "Draft setup instructions and reference material for your team.", path: "documentation", art: "docs", color: "#ffab63" },
    { title: "Deployment", description: "Prepare deployment files and a release plan for your project.", path: "deployment", art: "deploy", color: "#80aaff" },
  ],
};

const starters = [
  {
    name: "SaaS dashboard", icon: ChartNoAxesCombined, color: "#a596ff",
    summary: "Subscriptions, team roles and revenue reports",
    prompt: "Build a subscription dashboard with team workspaces, role-based access, Stripe billing and monthly revenue reports. Include trial conversion and churn trends, and let admins export reports as CSV.",
    brand: "Orbit", metric: "Monthly revenue", value: "$24,810", delta: "18.2%",
    stats: [["Subscribers", "1,284"], ["New trials", "362"], ["Churn", "2.1%"]],
    path: "M0 102 18 92 29 96 45 85 56 86 80 62 95 74 108 70 124 78 138 68 155 67 174 47 186 51 204 38 228 57 247 51 256 54 278 30 291 33 307 24 321 32 338 16 350 20 370 6",
  },
  {
    name: "Online store", icon: ShoppingBag, color: "#ffb37c",
    summary: "Products, checkout and order tracking",
    prompt: "Create a storefront for an independent studio. Include a searchable product catalog with variants, a persistent cart, Stripe checkout, order tracking and an inventory dashboard with low-stock alerts.",
    brand: "Studio", metric: "Total sales", value: "$16,495", delta: "12.4%",
    stats: [["Orders", "264"], ["Visitors", "8,742"], ["Conversion", "3.0%"]],
    path: "M0 87 19 72 35 79 52 58 68 69 78 61 100 74 118 66 130 80 146 58 163 64 185 38 204 31 212 48 230 46 246 56 265 38 285 49 303 26 323 31 337 13 354 30 370 15",
  },
  {
    name: "AI support desk", icon: Headphones, color: "#5cd6c1",
    summary: "Shared inbox, AI replies and ticket routing",
    prompt: "Build a customer support desk with a shared inbox, priority queues and ticket assignment. Suggest replies from a knowledge base for agents to review. Track response time, resolution rate and customer satisfaction.",
    brand: "Relay", metric: "Tickets resolved", value: "1,458", delta: "8.6%",
    stats: [["Open tickets", "86"], ["First reply", "4 min"], ["Satisfaction", "97%"]],
    path: "M0 80 12 84 28 72 48 76 61 59 76 43 96 62 113 43 130 45 150 34 163 51 181 64 198 52 216 53 236 30 249 35 265 26 287 37 301 18 323 24 335 14 352 23 370 9",
  },
];

const accent = (color: string) => ({ "--accent": color }) as CSSProperties;

function ToolGallery() {
  const [stage, setStage] = useState("All");
  const [query, setQuery] = useState("");
  const catalog = stage === "All" ? Object.values(tools).flat() : tools[stage];
  const results = catalog.filter(tool =>
    (tool.title + " " + tool.description).toLowerCase().includes(query.trim().toLowerCase())
  );
  return (
    <section className="dc-tools" aria-labelledby="dc-tools-heading">
      <header className="dc-section-header">
        <h2 id="dc-tools-heading">Developer tools</h2>
        <label className="dc-search">
          <Search size={17} />
          <input type="search" aria-label="Search tools" placeholder="Search tools" value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
      </header>
      <div className="dc-selector" role="group" aria-label="Tools by project stage">
        {["All", ...Object.keys(tools)].map(name => (
          <button type="button" key={name} aria-pressed={stage === name} onClick={() => setStage(name)}>{name}</button>
        ))}
      </div>
      {!results.length && <p role="status">No matching tools. <button onClick={() => { setQuery(""); setStage("All"); }}>Show all tools</button></p>}
      <div className="dc-tool-grid">
        {results.map(tool => (
          <Link key={tool.path} to={`/app/${tool.path}`} className="dc-tool" style={accent(tool.color)}>
            <div className="dc-art-panel"><ToolArt kind={tool.art} /></div>
            <div className="dc-tool-body">
              <h3>{tool.title}<ArrowUpRight size={19} aria-hidden="true" /></h3>
              <p>{tool.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function StarterPreview({ starter }: { starter: typeof starters[number] }) {
  return (
    <div className="dc-preview" style={accent(starter.color)} aria-hidden="true">
      <svg className="dc-ribbons" viewBox="0 0 500 380" preserveAspectRatio="none" fill="none">
        {Array.from({ length: 36 }, (_, i) => (
          <path key={i} d={`M -10 ${35 + i * 5} C 170 ${490 - i * 6}, 320 ${-155 + i * 11}, 515 ${87 + i * 7}`} stroke="currentColor" strokeWidth=".7" />
        ))}
      </svg>
      <div className="dc-sample" key={starter.name}>
        <div className="dc-sample-bar"><Layers3 size={15} />{starter.brand}<span>Overview</span><i /></div>
        <div className="dc-metric">
          <span>{starter.metric}</span>
          <strong>{starter.value}</strong><small>↗ {starter.delta}</small>
        </div>
        <svg viewBox="0 0 370 120" className="dc-chart" fill="none">
          <defs>
            <linearGradient id="dc-plot" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".42" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 16H370M0 48H370M0 80H370M0 112H370" stroke="#ffffff20" strokeDasharray="3 4" />
          <path d={starter.path + "V120H0Z"} fill="url(#dc-plot)" />
          <path d={starter.path} stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
        <div className="dc-stats">
          {starter.stats.map(([label, value]) => <div key={label}>{label}<strong>{value}</strong></div>)}
        </div>
      </div>
    </div>
  );
}

function ProjectStarters({ onPrompt }: { onPrompt: (text: string) => void }) {
  const [selected, setSelected] = useState(0);
  return (
    <section className="dc-starters" aria-labelledby="dc-starters-heading">
      <h2 id="dc-starters-heading">Project starters</h2>
      <div className="dc-choices" role="group" aria-label="Starter projects">
        {starters.map(({ name, icon: Icon, color }, i) => (
          <button type="button" key={name} aria-pressed={i === selected} onClick={() => setSelected(i)} style={accent(color)}>
            <Icon size={18} />{name}
          </button>
        ))}
      </div>
      <div className="dc-example">
        <StarterPreview starter={starters[selected]} />
        <div className="dc-picker">
          <h3>{starters[selected].summary}</h3>
          <p aria-live="polite">{starters[selected].prompt}</p>
          <button type="button" className="dc-action" onClick={() => onPrompt(starters[selected].prompt)}>
            Use this prompt <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

const satellites = [GitBranch, Database, FileCode2, Terminal, CodeXml];

function RepoOrbit() {
  return (
    <div className="dc-orbit" aria-hidden="true">
      <div className="dc-orbit-track">
        {satellites.map((Icon, i) => (
          <div className="dc-satellite" key={i} style={{ transform: `rotate(${i * 72}deg) translateY(-50%)` }}>
            <span style={{ transform: `rotate(${-i * 72}deg)` }}><i><Icon size={18} /></i></span>
          </div>
        ))}
      </div>
      <div className="dc-orbit-core"><Github size={37} fill="currentColor" /></div>
    </div>
  );
}

export function HomeExplore({ onPrompt }: { onPrompt: (text?: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const cleanups = Array.from(root.current.querySelectorAll("section"), section =>
      observeVisibility(section, visible => {
        section.classList.toggle("is-visible", visible);
        if (visible) section.classList.add("has-entered");
      })
    );
    return () => cleanups.forEach(stop => stop());
  }, []);

  return (
    <div className="dc-explore" ref={root}>
      <div className="dc-explore-inner">
        <StackStrip />
        <ToolGallery />
        <ProjectStarters onPrompt={onPrompt} />
        <section className="dc-repo" aria-labelledby="dc-repo-heading">
          <div>
            <h2 id="dc-repo-heading">Explore a GitHub repo</h2>
            <p>Trace dependencies, inspect files and review code quality in a public repository.</p>
            <Link to="/app/repo" className="dc-action">Analyze repository <ArrowUpRight size={16} /></Link>
          </div>
          <RepoOrbit />
        </section>
        <footer className="dc-end">
          <Link to="/app/projects">My projects</Link>
          <Link to="/app/support">Support</Link>
          <Link to="/app/workspace">Open workspace <ArrowUpRight size={15} /></Link>
          <button type="button" onClick={() => onPrompt()}>Back to prompt <ArrowUp size={15} /></button>
        </footer>
      </div>
    </div>
  );
}
