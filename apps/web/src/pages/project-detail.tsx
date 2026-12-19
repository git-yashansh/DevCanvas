import {ReviseDesign} from "@/components/project/revise-design";
import {useInterview} from "@/components/project/requirements";
import "./project-detail.css";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Boxes,
  Database,
  Code2,
  ShieldCheck,
  FileText,
  GitBranch,
  Rocket,
  Settings,
  MessageSquare,
  Loader2,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Clock,
  ArrowRight,
  Download,
  Share2,
  Copy,
  Check,
  Search,
  Command,
  Zap,
  Award,
  Layers,
  Cpu,
  Server,
  RefreshCw,
  Edit3,
  Trash2,
  ExternalLink,
  Shield,
  FileCode,
  Lock,
  Globe,
  Sliders,
  Terminal,
  Bot,
  Wand2,
  X,
  Network,
  TrendingUp,
  Package,
  type LucideIcon,
} from "lucide-react";
import { Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@ui/index";
import { useProject, confirmProjectDeletion, useDeleteProject, useUpdateProject, useCreateProject } from "@/lib/queries/projects";
import { ValidationCenterTab } from "@/components/project/validation-center-tab";
import { ProjectInsightsTab } from "@/components/project/project-insights-tab";
import { BlueprintCenterTab } from "@/components/project/blueprint-center-tab";
import { ProjectKnowledgeGraphTab } from "@/components/project/knowledge-graph-tab";
import { GENERATE_STEPS, useGenerationJobs } from "@/lib/project-generation";
import { supabase } from "@/lib/supabase";
import { formatDate, cn } from "@utils/index";

type Tab = "overview" | "validation" | "insights" | "blueprint" | "graph" | "artifacts" | "chat" | "settings";


// ── Generator Definitions ─────────────────────────────────────
interface GeneratorDef {
  kind: string;
  title: string;
  shortTitle: string;
  icon: LucideIcon;
  color: string;
  bgColor: string;
  borderColor: string;
  href: (projectId: string) => string;
  dataKey: string | null;
  description: (project: any) => string;
}

const GENERATORS: GeneratorDef[] = [
  {
    kind: "architecture",
    title: "System Architecture",
    shortTitle: "Architecture",
    icon: Boxes,
    color: "text-indigo-400",
    bgColor: "bg-indigo-500/10",
    borderColor: "border-indigo-500/20",
    href: (id) => `/app/architecture?projectId=${id}`,
    dataKey: "architecture",
    description: (p) =>
      p?.architecture
        ? `${p.architecture.services?.length ?? 0} Services · ${p.architecture.connections?.length ?? 0} Connections`
        : "Map microservices & data flows",
  },
  {
    kind: "database",
    title: "Database Schema",
    shortTitle: "Database",
    icon: Database,
    color: "text-violet-400",
    bgColor: "bg-violet-500/10",
    borderColor: "border-violet-500/20",
    href: (id) => `/app/database?projectId=${id}`,
    dataKey: "database_schema",
    description: (p) =>
      p?.database_schema
        ? `${p.database_schema.tables?.length ?? 0} Tables · Relational Schema`
        : "Design PostgreSQL tables & relationships",
  },
  {
    kind: "api",
    title: "API Specification",
    shortTitle: "API",
    icon: Code2,
    color: "text-sky-400",
    bgColor: "bg-sky-500/10",
    borderColor: "border-sky-500/20",
    href: (id) => `/app/api-generator?projectId=${id}`,
    dataKey: "api_spec",
    description: (p) =>
      p?.api_spec
        ? `${p.api_spec.endpoints?.length ?? 0} Endpoints · ${p.api_spec.version ?? "v1.0"}`
        : "Generate OpenAPI & REST endpoints",
  },
  {
    kind: "security",
    title: "Security Report",
    shortTitle: "Security",
    icon: ShieldCheck,
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500/20",
    href: (id) => `/app/security?projectId=${id}`,
    dataKey: "security_report",
    description: (p) =>
      p?.security_report
        ? `Security report saved`
        : "Audit attack surface & vulnerabilities",
  },
  {
    kind: "repo",
    title: "Repo Analyzer",
    shortTitle: "Repo",
    icon: GitBranch,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/20",
    href: (id) => `/app/repo?projectId=${id}`,
    dataKey: null,
    description: () => "Codebase structure & dependency graphs",
  },
  {
    kind: "documentation",
    title: "Documentation",
    shortTitle: "Docs",
    icon: FileText,
    color: "text-pink-400",
    bgColor: "bg-pink-500/10",
    borderColor: "border-pink-500/20",
    href: (id) => `/app/documentation?projectId=${id}`,
    dataKey: "documentation",
    description: (p) =>
      p?.documentation
        ? "Onboarding guide & API Reference ready"
        : "Auto-generate README & developer guides",
  },
  {
    kind: "deployment",
    title: "Deployment Planner",
    shortTitle: "Deploy",
    icon: Rocket,
    color: "text-orange-400",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20",
    href: (id) => `/app/deployment?projectId=${id}`,
    dataKey: "deployment_plan",
    description: (p) =>
      p?.deployment_plan
        ? "Dockerfiles & GitHub Actions configured"
        : "Docker, Kubernetes & CI/CD pipelines",
  },
];

const EXPORT_TARGET_AIS = [
  { id: "devcanvas", name: "🚀 AI Project Package (.devcanvas)", desc: "Native portable DevCanvas spec bundle with complete metadata", icon: Zap },
  { id: "chatgpt",   name: "🤖 Export for ChatGPT",   desc: "Optimized system prompt & markdown specification for GPT-4o", icon: Bot },
  { id: "claude",    name: "🧠 Export for Claude",    desc: "XML-tagged structured system prompt for Claude 3.5 Sonnet", icon: Cpu },
  { id: "gemini",    name: "♊ Export for Gemini",    desc: "Clean markdown context bundle for Gemini 2.5/3.0", icon: Sparkles },
  { id: "cursor",    name: "⚡ Export for Cursor",    desc: ".cursorrules & project context prompt file for Cursor IDE", icon: Terminal },
  { id: "copilot",   name: "🐙 Export for Copilot",   desc: "GitHub Copilot instructions & architecture context doc", icon: FileCode },
  { id: "windsurf",  name: "🌀 Export for Windsurf",  desc: "Cascade AI rules & code generation context package", icon: Wand2 },
];

const EXPORT_PRESETS = [
  { id: "full",       name: "Full Engineering Package", desc: "Complete specs, diagrams, security, and AI rules" },
  { id: "dev-handoff",name: "Developer Handoff",       desc: "DB Schema, OpenAPI endpoints, and setup instructions" },
  { id: "ai-coding",  name: "AI Coding Blueprint",      desc: "Structured prompt bundle for LLM code generators" },
  { id: "client",     name: "Client Presentation",      desc: "Executive summary, system architecture, and tech stack" },
  { id: "security",   name: "Compliance & Security",    desc: "OWASP Top 10 analysis, threat matrix, and remediations" },
];

const EXPORT_FORMATS = [
  { id: "devcanvas", name: ".devcanvas Package", ext: ".devcanvas", mime: "application/json" },
  { id: "markdown",  name: "Markdown (.md)",     ext: ".md",         mime: "text/markdown" },
  { id: "json",      name: "Raw JSON (.json)",   ext: ".json",       mime: "application/json" },
  { id: "yaml",      name: "YAML Spec (.yaml)",  ext: ".yaml",       mime: "text/yaml" },
  { id: "openapi",   name: "OpenAPI 3.0 (.json)",ext: ".json",       mime: "application/json" },
  { id: "sql",       name: "PostgreSQL DDL (.sql)",ext: ".sql",      mime: "text/plain" },
  { id: "mermaid",   name: "Mermaid Diagram (.mmd)",ext: ".mmd",     mime: "text/plain" },
];

// ── Main Page Component ──────────────────────────────────────
export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading, error, refetch } = useProject(id);
  const deleteProject = useDeleteProject();
  const updateProject = useUpdateProject();
  const createProject = useCreateProject();

  const [tab, setTab] = useState<Tab>("overview");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renameDescValue, setRenameDescValue] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  // Keyboard shortcut Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-400" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-danger-400" />
        <h2 className="mt-4 font-heading text-lg font-semibold text-neutral-100">
          Project not found
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          {error ? error.message : "This project may have been deleted."}
        </p>
        <Button variant="outline" className="mt-6" onClick={() => navigate("/app/projects")}>
          Back to projects
        </Button>
      </div>
    );
  }

  const handleDuplicateProject = async () => {
    try {
      const cloned = await createProject.mutateAsync({
        name: `${project.name} (Copy)`,
        description: project.description ?? undefined,
        tags: project.tags ?? [],
      });
      // Copy artifacts
      await supabase.from("projects").update({
        architecture: project.architecture,
        database_schema: project.database_schema,
        api_spec: project.api_spec,
        security_report: project.security_report,
      }).eq("id", cloned.id);

      navigate(`/app/projects/${cloned.id}`);
    } catch (err: any) {
      alert("Failed to duplicate project: " + err.message);
    }
  };

  const handleSaveRename = async () => {
    if (!renameValue.trim()) return;
    try {
      await updateProject.mutateAsync({
        id: project.id,
        name: renameValue.trim(),
        description: renameDescValue.trim(),
      });
      setRenameModalOpen(false);
      await refetch();
    } catch (err: any) {
      alert("Failed to rename project: " + err.message);
    }
  };

  const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
    { id: "overview",   label: "Overview",   icon: Boxes },
    { id: "validation", label: "Validation", icon: ShieldCheck },
    { id: "insights",   label: "Insights",   icon: TrendingUp },
    { id: "blueprint",  label: "Blueprint",  icon: Package },
    { id: "graph",      label: "Graph", icon: Network },
    { id: "artifacts",  label: "Artifacts",  icon: FileText },
    { id: "settings",   label: "Settings",   icon: Settings },
  ];

  return (
    <div className="project-view min-h-full text-neutral-200">
      <div className="pv-shell">
        <header className="pv-head">
          <div className="min-w-0">
            <Link to="/app/projects" className="pv-back"><ArrowLeft /> Projects</Link>
            <div className="pv-title">
              <h1>{project.name}</h1>
              <Badge variant={project.status === "active" ? "success" : "warning"}>{project.status}</Badge>
              <button title="Edit project" aria-label="Edit project" onClick={() => {
                setRenameValue(project.name);
                setRenameDescValue(project.description ?? "");
                setRenameModalOpen(true);
              }}><Edit3 /></button>
            </div>
          </div>
          <div className="pv-tools">
            <button aria-label="Search project" title="Search project (Ctrl+K)" onClick={() => setCommandPaletteOpen(true)}><Search /></button>
            <button onClick={() => setShareModalOpen(true)}><Share2 />Share</button>
            <button onClick={() => setExportModalOpen(true)}><Download />Export</button>
            <Link to={"/app/chat?projectId="+project.id}><MessageSquare />Ask AI</Link>
            <a href={"/app/code/"+project.id}><Code2 />Code workspace</a>
            <Link className="pv-action" to={"/app/projects/"+project.id+"/build"}><Sparkles />App builder</Link>
          </div>
        </header>
        <div className="min-w-0">
          {/* Navigation Tabs */}
          <div className="border-b border-white/[0.08] mb-6 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <nav className="flex gap-1 min-w-max">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  aria-current={tab===t.id ? "page" : undefined} onClick={() => setTab(t.id)}
                  className={cn(
                    "relative flex items-center gap-2 px-3 py-3 text-sm font-medium transition-colors",
                    tab === t.id ? "text-primary-400" : "text-neutral-400 hover:text-white"
                  )}
                >
                  <t.icon className="h-4 w-4" />
                  {t.label}
                  {tab === t.id && (
                    <motion.div
                      layoutId="tab-underline"
                      className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-gradient-to-r from-primary-500 to-indigo-500"
                    />
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          {tab === "overview" && (
            <OverviewTab
              key={project.id}
              project={project}
              projectId={project.id}
              setTab={setTab}
              refetch={refetch}
              onOpenExport={() => setExportModalOpen(true)}
              onDuplicate={handleDuplicateProject}
            />
          )}
          {tab === "validation" && <ValidationCenterTab project={project} />}
          {tab === "insights"   && <ProjectInsightsTab project={project} />}
          {tab === "blueprint"  && <BlueprintCenterTab project={project} />}
          {tab === "graph"      && <ProjectKnowledgeGraphTab project={project} />}
          {tab === "artifacts"  && <ArtifactsTab project={project} projectId={project.id} />}
          {tab === "settings"   && (
            <SettingsTab
              project={project}
              projectId={project.id}
              onDelete={async () => {
                if (!confirmProjectDeletion(project.name)) return;
                try { await deleteProject.mutateAsync(project.id); }
                catch { window.alert("Could not delete this project. Please retry."); return; }
                navigate("/app/projects");
              }}
              deleting={deleteProject.isPending}
            />
          )}
        </div>

      </div>


      {/* ── GLOBAL EXPORT CENTER MODAL ───────────────────────── */}
      <ExportModal
        project={project}
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />

      {/* ── SHARE MODAL ───────────────────────────────────────── */}
      <ShareModal
        project={project}
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
      />

      {/* ── RENAME MODAL ──────────────────────────────────────── */}
      <Dialog open={renameModalOpen} onOpenChange={setRenameModalOpen}>
        <DialogContent className="bg-neutral-900 border border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">Edit Project Details</DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Update project name and prompt description.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4 text-xs">
            <div>
              <label className="block text-neutral-300 font-medium mb-1">Project Name</label>
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-neutral-300 font-medium mb-1">Description Prompt</label>
              <textarea
                value={renameDescValue}
                onChange={(e) => setRenameDescValue(e.target.value)}
                rows={5}
                className="w-full rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setRenameModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="gradient" size="sm" onClick={handleSaveRename}>
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── COMMAND PALETTE MODAL (Ctrl + K) ─────────────────── */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        projectId={project.id}
        onOpenExport={() => { setCommandPaletteOpen(false); setExportModalOpen(true); }}
        onOpenShare={() => { setCommandPaletteOpen(false); setShareModalOpen(true); }}
      />
    </div>
  );
}

// ── OVERVIEW TAB ─────────────────────────────────────────────
function OverviewTab({
  project,
  projectId,
  setTab,
  refetch,
  onOpenExport,
  onDuplicate,
}: {
  project: any;
  projectId: string;
  setTab: (tab: Tab) => void;
  refetch: () => Promise<any>;
  onOpenExport: () => void;
  onDuplicate: () => void;
}) {
  const { jobs, current, command } = useGenerationJobs(projectId);
  const { state } = useLocation();
  const navigate = useNavigate();

  const [projectDescription, setProjectDescription] = useState(state?.initialPrompt ?? project.description ?? "");
  const [savingDescription, setSavingDescription] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(state?.jobError || null);
  const running = current?.status === "running";
  const stalled = running && Date.now() - Date.parse(current.updated_at) > 150000;
  const generatingAll = running || command.isPending;
  const generateStep = running ? GENERATE_STEPS[current.stage]?.label : "Starting generation...";

  // Derived scores & stats
  const stages = GENERATE_STEPS.map(step => ({
    label: step.label,
    pct: project[step.field] ? 100 : 0,
    status: project[step.field] ? "Saved" : "Pending",
  }));
  const generatedCount = stages.filter(stage => stage.pct === 100).length;
  const serviceCount   = project.architecture?.services?.length   ?? 0;
  const tableCount     = project.database_schema?.tables?.length  ?? 0;
  const endpointCount  = project.api_spec?.endpoints?.length      ?? 0;

  const completion = Math.round(100 * generatedCount / stages.length);
  const services = project.architecture?.services;
  const techStack = Array.isArray(services)
    ? [...new Set<string>(services.flatMap(service => typeof service?.technology === "string" ? service.technology.split(",").map((v:string)=>v.trim()).filter(Boolean) : []))]
    : [];

  async function handleSaveDescription() {
    setSavingDescription(true);
    setGenerateError(null);
    try {
      const { error } = await supabase
        .from("projects")
        .update({ description: projectDescription.trim() })
        .eq("id", projectId);
      if (error) throw error;
      await refetch();
    } catch (err: any) {
      setGenerateError(err.message || "Failed to save description.");
    } finally {
      setSavingDescription(false);
    }
  }

  const interview = useInterview();
  async function handleGenerateAll() {
    const reviewed = await interview.ask(projectDescription.trim(),"a complete engineering blueprint");
    if (!reviewed) return;
    setProjectDescription(reviewed);
    const input = reviewed;
    if (generatingAll || !input) return;
    setGenerateError(null);
    if (input.length < 10 || input.length > 50000) {
      setGenerateError("Use 10 to 50,000 characters.");
      return;
    }
    if (generatedCount && !confirm("Regenerate all six artifacts? This replaces existing versions as each step completes.")) return;
    if (input !== project.description) {
      const { error } = await supabase.from("projects").update({ description: input }).eq("id", projectId).select("id").single();
      if (error) return setGenerateError("Could not save the prompt.");
    }
    command.mutate({ action: "start", prompt: input });
  }

  const [filter, setFilter] = useState("All");
  const [edit, setEdit] = useState(!project.description || !!state?.jobError);
  useEffect(() => { if (!edit) setProjectDescription(project.description ?? ""); }, [project.description, edit]);
  const items = GENERATORS.filter(g => g.dataKey);
  const next = items.find(g => !project[g.dataKey!]);
  const visible = items.filter(g => filter === "All" || !!project[g.dataKey!] === (filter === "Saved"));

  return (
    <div className="pv-overview">
      <div className="pv-main">
        <section className="pv-progress">
          <div className="pv-line"><span className="pv-label">Blueprint progress</span><span>{generatedCount} of {items.length} saved</span></div>
          <div className="pv-meter" aria-label={completion+"% complete"} role="img">
            {items.map(g => <i key={g.kind} className={project[g.dataKey!] ? "filled" : ""}/>)}
          </div>
          <div className="pv-line">
            <div>
              <h2>{running ? (stalled ? "Generation interrupted" : generateStep) : next ? "Next up: "+next.title : "Your blueprint is ready for review"}</h2>
              <p>{running ? "Review the current run in the project brief." : next ? next.description(project) : "Check how your six saved artifacts fit together."}</p>
            </div>
            {!running && (next ? <Link className="pv-action" to={next.href(projectId)}>Open generator <ArrowRight /></Link> :
              <Link className="pv-action" to={"/app/projects/"+projectId+"/build"}>Build application <ArrowRight /></Link>)}
          </div>
        </section>
        <section className="pv-box">
          <div className="pv-line pv-pad">
            <h2>Project artifacts</h2>
            <div className="pv-filter">{["All","Saved","Missing"].map(label=>
              <button key={label} aria-pressed={filter===label} onClick={()=>setFilter(label)}>{label}</button>)}</div>
          </div>
          {visible.map(g=>{
            const saved = !!project[g.dataKey!];
            const active = running && GENERATE_STEPS[current.stage]?.field === g.dataKey;
            return <Link className="pv-row" key={g.kind} to={g.href(projectId)}>
              <span className={cn("pv-icon",g.bgColor,g.color)}><g.icon /></span>
              <div><strong>{g.title}</strong><p>{g.description(project)}</p></div>
              <span className={saved ? "pv-saved" : "pv-missing"}>{active ? "In progress" : saved ? <><Check />Saved</> : "Create"}</span>
              <ArrowRight />
            </Link>
          })}
          {!visible.length && <p className="pv-pad">{filter==="Missing" ? "All six artifacts are saved." : "No saved artifacts yet."}</p>}
        </section>
      </div>
      <div className="pv-side">
        <section className="pv-box pv-pad">
          {interview.modal}
          <div className="pv-line"><h2>Project brief</h2>
            <button className="pv-link" onClick={()=>{ if (!edit || projectDescription === (project.description ?? "") || confirm("Discard unsaved brief changes?")) setEdit(!edit); }}>{edit ? "Close" : "Edit brief"}</button>
          </div>
          {!edit && <p className="pv-description">{project.description || "Add a brief to generate your blueprint."}</p>}
          <div className="pv-meta">Updated {formatDate(project.updated_at)}</div>
          {!edit && !running && <button className="pv-generate" onClick={()=>setEdit(true)}><Sparkles />{generatedCount ? "Review and regenerate" : "Generate all artifacts"}</button>}
          {edit && <div className="space-y-3">
        <textarea
          aria-label="Project brief" disabled={generatingAll} value={projectDescription}
          onChange={(e) => setProjectDescription(e.target.value)}
          rows={5}
          placeholder="A multi-tenant SaaS platform with billing, RBAC authorization, PostgreSQL database, and OpenAPI endpoints..."
          className="w-full rounded-xl border border-white/10 bg-neutral-950 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none font-sans"
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveDescription}
            disabled={generatingAll || savingDescription || projectDescription === project.description}
          >
            {savingDescription ? "Saving…" : "Save brief"}
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={handleGenerateAll}
            disabled={generatingAll || jobs.isLoading || savingDescription || !projectDescription.trim()}
          >
            {generatingAll ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {generateStep || "Generating Blueprint..."}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate all · Gemini + ML
              </>
            )}
          </Button>
        </div>

          </div>}
        <ReviseDesign project={project} brief={projectDescription} disabled={generatingAll || savingDescription} onSaved={text=>{setProjectDescription(text);setEdit(false);}}/>
        {current && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-neutral-300">
            <span role="status">{current.stage}/6 saved / {stalled ? "Interrupted" : current.status}</span>
            {running && <button disabled={command.isPending} onClick={() => command.mutate({ action: "cancel" })}>Cancel</button>}
            {(stalled || ["failed", "cancelled"].includes(current.status)) && (
              <button disabled={command.isPending} className="text-emerald-300" onClick={() => command.mutate({ action: "retry" })}>Resume from {GENERATE_STEPS[current.stage]?.label}</button>
            )}
            <details className="w-full">
              <summary className="cursor-pointer">Recent generation history</summary>
              {jobs.data?.map(job => <p key={job.id}>{new Date(job.created_at).toLocaleString()} / {job.status} / {job.stage} of 6 saved / {job.attempts} attempts</p>)}
            </details>
          </div>
        )}
        {jobs.isError && <button onClick={() => void jobs.refetch()}>Retry loading job history</button>}
        {(generateError || command.error || current?.error) && (
          <p className="text-xs text-danger-400 flex items-center gap-1.5 pt-1">
            <AlertCircle className="h-3.5 w-3.5" />
            {generateError || command.error?.message || current?.error}
          </p>
        )}
        </section>
        <section className="pv-box pv-pad">
          <h2>System at a glance</h2>
          {[[Server,"Services",serviceCount,"architecture"],[Database,"Tables",tableCount,"database"],[Code2,"Endpoints",endpointCount,"api-generator"]].map(([Icon,label,count,path]:any)=>
            <Link className="pv-stat" key={label} to={"/app/"+path+"?projectId="+projectId}><Icon />{label}<strong>{count}</strong><ArrowRight /></Link>)}
          {techStack.length>0 && <details><summary>Technology stack ({techStack.length})</summary>
            <div className="pv-stack">{techStack.map(t=><span key={t}>{t}</span>)}</div></details>}
        </section>
        <section className="pv-box pv-pad">
          <h2>Project tools</h2>
          <a className="pv-stat" href={"/app/code/"+projectId+"?tab=Readiness"}><CheckCircle2 />Release checks <ArrowRight /></a>
          <Link className="pv-stat" to={"/app/repo?projectId="+projectId}><GitBranch />Analyze repository <ArrowRight /></Link>
          <button className="pv-stat" onClick={onDuplicate}><Copy />Duplicate project <ArrowRight /></button>
        </section>
      </div>
    </div>
  );
}

function ArtifactsTab({ project, projectId }: { project: any; projectId: string }) {
  const navigate = useNavigate();
  return (
    <div className="space-y-6 text-left">
      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-400 font-medium">
          {GENERATORS.filter((g) => g.dataKey && project[g.dataKey]).length} of {GENERATORS.filter((g) => g.dataKey).length} Core Artifacts Generated
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GENERATORS.map((gen, i) => {
          const hasData = gen.dataKey ? !!project[gen.dataKey] : false;
          return (
            <motion.div
              key={gen.kind}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="group rounded-xl border border-white/10 bg-white/[0.02] p-5 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.04] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg", gen.bgColor, gen.color)}>
                  <gen.icon className="h-5 w-5" />
                </span>
                <Badge variant={hasData ? "success" : "outline"} className="text-[10px]">
                  {hasData ? "Generated" : "Pending"}
                </Badge>
              </div>

              <div>
                <h4 className="font-heading text-sm font-bold text-white">{gen.title}</h4>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed">{gen.description(project)}</p>
              </div>

              <Button
                variant={hasData ? "outline" : "ghost"}
                size="sm"
                className="w-full text-xs"
                onClick={() => navigate(gen.href(projectId))}
              >
                {hasData ? "View Artifact" : "Open Generator"}
              </Button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ── SETTINGS TAB ────────────────────────────────────────────
function SettingsTab({
  project,
  projectId,
  onDelete,
  deleting,
}: {
  project: any;
  projectId: string;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <div className="max-w-xl space-y-6 text-left">
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 space-y-3">
        <h3 className="font-heading text-sm font-bold text-white">General Configuration</h3>
        <div className="text-xs space-y-2 text-neutral-400">
          <div className="flex justify-between py-1 border-b border-white/5">
            <span>Project ID</span>
            <span className="font-mono text-neutral-200">{projectId}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-white/5">
            <span>Created Date</span>
            <span className="text-neutral-200">{project.created_at && Number.isFinite(Date.parse(project.created_at)) ? formatDate(project.created_at) : "Unavailable"}</span>
          </div>
          <div className="flex justify-between py-1">
            <span>Visibility</span>
            <span className="text-neutral-200 uppercase font-semibold">{project.visibility ?? "Private"}</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-danger-500/20 bg-danger-500/5 p-6 space-y-3">
        <h3 className="font-heading text-sm font-bold text-danger-400">Danger Zone</h3>
        <p className="text-xs text-neutral-400">
          Deleting a project permanently removes it and all associated artifacts.
        </p>
        <Button
          variant="danger"
          size="sm"
          onClick={onDelete}
          disabled={deleting}
          className="text-xs"
        >
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete Project Permanently"}
        </Button>
      </div>
    </div>
  );
}

// ── GLOBAL EXPORT CENTER MODAL ───────────────────────────────
function ExportModal({ project, open, onClose }: { project: any; open: boolean; onClose: () => void }) {
  const [selectedFormat, setSelectedFormat] = useState("devcanvas");
  const [selectedPreset, setSelectedPreset] = useState("full");
  const [selectedTargetAI, setSelectedTargetAI] = useState("devcanvas");

  const [includeArch, setIncludeArch] = useState(true);
  const [includeDB, setIncludeDB] = useState(true);
  const [includeAPI, setIncludeAPI] = useState(true);
  const [includeSecurity, setIncludeSecurity] = useState(true);
  const [includeRecommendations, setIncludeRecommendations] = useState(true);

  // Helper download blob builder
  const handleDownload = () => {
    let content = "";
    let filename = `${project.name.toLowerCase().replace(/\s+/g, "-")}-spec`;
    let mime = "text/plain";

    if (selectedFormat === "devcanvas" || selectedTargetAI === "devcanvas") {
      filename += ".devcanvas";
      mime = "application/json";
      content = JSON.stringify({
        devcanvasVersion: "1.0",
        projectName: project.name,
        description: project.description,
        createdAt: project.created_at,
        architecture: includeArch ? project.architecture : null,
        databaseSchema: includeDB ? project.database_schema : null,
        apiSpec: includeAPI ? project.api_spec : null,
        securityReport: includeSecurity ? project.security_report : null,
        targetAI: selectedTargetAI,
      }, null, 2);
    } else if (selectedFormat === "markdown") {
      filename += ".md";
      mime = "text/markdown";
      content = `# DevCanvas AI Engineering Blueprint: ${project.name}\n\n` +
        `## Description\n${project.description ?? "N/A"}\n\n` +
        `## Architecture\n${JSON.stringify(project.architecture ?? {}, null, 2)}\n\n` +
        `## Database Schema\n${JSON.stringify(project.database_schema ?? {}, null, 2)}\n\n` +
        `## API Spec\n${JSON.stringify(project.api_spec ?? {}, null, 2)}\n\n` +
        `## Security Report\n${JSON.stringify(project.security_report ?? {}, null, 2)}`;
    } else {
      filename += ".json";
      mime = "application/json";
      content = JSON.stringify(project, null, 2);
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-neutral-900 border border-white/10 text-white p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b border-white/10 pb-3">
          <DialogTitle className="font-heading text-lg font-bold flex items-center gap-2">
            <Download className="h-5 w-5 text-primary-400" />
            Global Engineering Blueprint Export
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-400">
            Export the complete project blueprint optimized for developers, clients, or AI coding assistants.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs text-left">
          {/* Target AI One-Click Exporters */}
          <div className="space-y-3 lg:col-span-1 border-r border-white/10 pr-4">
            <h4 className="font-bold text-neutral-300 uppercase tracking-wider text-[10.5px]">Target AI One-Click Exporters</h4>
            <div className="space-y-1.5">
              {EXPORT_TARGET_AIS.map((ai) => (
                <button
                  key={ai.id}
                  onClick={() => setSelectedTargetAI(ai.id)}
                  className={cn(
                    "w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5",
                    selectedTargetAI === ai.id
                      ? "border-primary-500 bg-primary-500/10 text-white"
                      : "border-white/5 bg-white/[0.02] text-neutral-400 hover:border-white/15 hover:text-white"
                  )}
                >
                  <ai.icon className="h-4 w-4 text-primary-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold block text-xs truncate">{ai.name}</span>
                    <span className="text-[10px] text-neutral-500 leading-tight block truncate">{ai.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Configuration Options */}
          <div className="space-y-4 lg:col-span-2">
            {/* Presets */}
            <div className="space-y-1.5">
              <h4 className="font-bold text-neutral-300 uppercase tracking-wider text-[10.5px]">Smart Export Presets</h4>
              <div className="flex flex-wrap gap-1.5">
                {EXPORT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPreset(p.id)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all",
                      selectedPreset === p.id
                        ? "border-indigo-500 bg-indigo-500/20 text-indigo-300"
                        : "border-white/10 bg-white/[0.02] text-neutral-400 hover:text-white"
                    )}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Included Artifacts Checkboxes */}
            <div className="space-y-2 pt-1">
              <h4 className="font-bold text-neutral-300 uppercase tracking-wider text-[10.5px]">Included Specs</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: "System Architecture", val: includeArch, set: setIncludeArch },
                  { label: "Database Schema", val: includeDB, set: setIncludeDB },
                  { label: "API Specification", val: includeAPI, set: setIncludeAPI },
                  { label: "Security & OWASP Audit", val: includeSecurity, set: setIncludeSecurity },
                  { label: "Suggested next steps", val: includeRecommendations, set: setIncludeRecommendations },
                ].map((item) => (
                  <label key={item.label} className="flex items-center gap-2 cursor-pointer text-neutral-300">
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="rounded border-white/20 bg-neutral-950 text-primary-500 focus:ring-primary-500"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Preview Box */}
            <div className="rounded-xl border border-white/10 bg-neutral-950 p-3 space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-neutral-400 uppercase">
                <span>Blueprint Preview</span>
                <span>Estimated Size: ~165 KB</span>
              </div>
              <p className="font-mono text-[10.5px] text-neutral-400 truncate">
                # DevCanvas AI Engineering Blueprint: {project.name} (Format: {selectedFormat})
              </p>
            </div>

            {/* Download CTA */}
            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
              <Button variant="gradient" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4" /> Download Export Package
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── SHARE MODAL ──────────────────────────────────────────────
function ShareModal({ project, open, onClose }: { project: any; open: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/app/projects/${project.id}?share=1`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-neutral-900 border border-white/10 text-white p-6">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold flex items-center gap-2">
            <Share2 className="h-5 w-5 text-indigo-400" /> Share Project Blueprint
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-400">
            Generate a shareable read-only link for clients or team members.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4 text-xs text-left">
          <div>
            <label className="block text-neutral-300 font-medium mb-1">Shareable URL</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-neutral-300 font-mono"
              />
              <Button variant="outline" size="sm" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex justify-between items-center">
              <span className="text-neutral-300 font-medium">Access Permission</span>
              <Badge variant="outline">Read-Only</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-neutral-300 font-medium">Link Expiration</span>
              <span className="text-neutral-400">30 Days</span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="gradient" size="sm" onClick={onClose}>Done</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── COMMAND PALETTE (Ctrl + K) ───────────────────────────────
function CommandPalette({
  open,
  onClose,
  projectId,
  onOpenExport,
  onOpenShare,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  onOpenExport: () => void;
  onOpenShare: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  if (!open) return null;

  const items = [
    { label: "System Architecture Generator", href: `/app/architecture?projectId=${projectId}`, icon: Boxes },
    { label: "Database Schema Designer", href: `/app/database?projectId=${projectId}`, icon: Database },
    { label: "API Generator", href: `/app/api-generator?projectId=${projectId}`, icon: Code2 },
    { label: "Security Center Audit", href: `/app/security?projectId=${projectId}`, icon: ShieldCheck },
    { label: "Repository Analyzer", href: `/app/repo?projectId=${projectId}`, icon: GitBranch },
    { label: "Export Project Blueprint", action: onOpenExport, icon: Download },
    { label: "Share Project Link", action: onOpenShare, icon: Share2 },
  ];

  const filtered = items.filter((i) => i.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xl bg-neutral-900 border border-white/10 text-white p-0 overflow-hidden">
        <div className="flex items-center border-b border-white/10 px-4 py-3 gap-3">
          <Search className="h-4 w-4 text-neutral-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search generator..."
            className="flex-1 bg-transparent text-sm text-white focus:outline-none placeholder:text-neutral-500"
          />
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-neutral-400 font-mono">ESC</kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {filtered.map((item, idx) => (
            <button
              key={idx}
              onClick={() => {
                onClose();
                if (item.action) item.action();
                else if (item.href) navigate(item.href);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs text-neutral-300 hover:bg-white/10 hover:text-white transition-colors text-left"
            >
              <item.icon className="h-4 w-4 text-primary-400" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
