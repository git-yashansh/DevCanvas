import { RepositoryEvidence } from "./repository-evidence";
import smudgeTexture from "@/styles/smudge.png";
import generatorGrainTexture from "@/styles/generator-grain.png";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  GitBranch,
  Search,
  Sparkles,
  AlertCircle,
  FolderTree,
  ShieldAlert,
  Clock,
  Database,
  Cpu,
  RefreshCw,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Download,
  Info,
  Check,
  TrendingUp,
  FileCode,
  Box,
  Layers,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  Zap,
  Activity,
  Award
} from "lucide-react";
import { Button, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@ui/index";
import { PageHeader } from "@/components/dashboard/page-header";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useAIQueue } from "@/lib/ai-queue-context";
import { cn } from "@utils/index";
import { AILoader } from "@/components/dashboard/AILoader";

interface RepoFile {
  id: string;
  name: string;
  type: "file" | "folder";
  path: string;
  isOpen?: boolean;
  children?: string[]; // IDs of children files
  // Metadata for info panel
  purpose: string;
  responsibilities: string[];
  imports: string[];
  exports: string[];
  functions: string[];
  classes: string[];
  hooks: string[];
  components: string[];
  complexity: "Low" | "Medium" | "High" | "Critical";
  loc: number;
  dependencies: string[]; // Related file IDs
  dependents: string[];   // File IDs consuming this
  aiSummary: string;
  improvements: string[];
  layer: "Component" | "Hook" | "Service" | "API" | "Database Layer" | "Root";
}

export function RepoAnalyzerPage() {
  const [searchParams] = useSearchParams();
  const { session } = useAuth();
  const aiQueue = useAIQueue();
  
  const [repoUrl, setRepoUrl] = useState("");
  const [generating, setGenerating] = useState(false);
  const [finishedLoading, setFinishedLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<any | null>(null);
  const [repoFiles, setRepoFiles] = useState<Record<string, RepoFile>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const nodes = useMemo(() => Object.values(repoFiles).map((file,index) => ({
    id:file.id, name:file.name, type:file.layer || file.type, col:1 + index % 5, row:1 + Math.floor(index / 5),
    targetId:file.id, label:file.path, explainer:file.aiSummary || file.purpose,
  })), [repoFiles]);

  // Explorer states
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [hoveredFileId, setHoveredFileId] = useState<string | null>(null);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({
    "src": false,
    "src-components": false,
    "src-hooks": false,
    "src-services": false,
    "src-api": false,
    "src-db": false
  });

  // Replay walkthrough engine state
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayStepIndex, setReplayStepIndex] = useState(-1);
  const [playbackSpeed, setPlaybackSpeed] = useState(1500); // ms

  const projectId = searchParams.get("projectId");

  // Load project repo spec if exists
  useEffect(() => {
    if (!projectId) return;
    async function loadProjectRepo() {
      const { data, error } = await supabase
        .from("projects")
        .select("description")
        .eq("id", projectId)
        .maybeSingle();
      if (error) console.warn("Failed to load project repo:", error);
    }
    loadProjectRepo();
  }, [projectId]);

  // Understand walkthrough timing loop
  useEffect(() => {
    if (!isReplaying) return;
    const interval = setInterval(() => {
      setReplayStepIndex((prev) => {
        if (prev >= nodes.length - 1) {
          setIsReplaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, playbackSpeed);
    return () => clearInterval(interval);
  }, [isReplaying, playbackSpeed, nodes.length]);

  const handleStartReplay = () => {
    setIsReplaying(true);
    setReplayStepIndex(0);
  };

  const handlePauseReplay = () => {
    setIsReplaying(false);
  };

  const handleStepReplay = () => {
    setIsReplaying(false);
    setReplayStepIndex((prev) => (prev >= nodes.length - 1 ? 0 : prev + 1));
  };

  const handleResetReplay = () => {
    setIsReplaying(false);
    setReplayStepIndex(-1);
  };

  const handleAnalyze = async () => {
    if (!repoUrl.trim() || generating) return;
    handleResetReplay();
    setSelectedFileId(null);
    setHoveredFileId(null);
    setError(null);
    setGenerating(true);
    setFinishedLoading(false);
    setReport(null);
    setRepoFiles({});

    try {
      const url = repoUrl.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "").split(/[?#]/)[0].replace(/\/$/, "").replace(/\.git$/i, "");
      if (!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(url) || /\/\.{1,2}$/.test(url)) throw Error("Enter a GitHub repository URL or owner/repository.");
      const normalized = "https://github.com/" + url;
      const data = await aiQueue.enqueue('analyze-repository', normalized, { repoUrl: normalized });
      if (!data.analysis) throw new Error("No analysis returned from AI.");

      const analysis = data.analysis;

      // Build repoFiles map from AI-generated files list
      if (Array.isArray(analysis.files) && analysis.files.length > 0) {
        const filesMap: Record<string, RepoFile> = Object.create(null);
        analysis.files.forEach((f: any) => {
          if (!f?.id || typeof f.path !== "string") return;
          const file = { ...f, type:f.type === "folder" ? "folder" : "file", name:f.name || f.path.split("/").pop() };
          for (const key of ["dependencies","dependents","responsibilities","imports","exports","functions","classes","hooks","components","improvements","children"]) {
            file[key] = Array.isArray(f[key]) ? f[key].filter((v:unknown) => typeof v === "string") : [];
          }
          filesMap[f.id] = file;
        });
        setRepoFiles(filesMap);
      }

      setReport(analysis);
      setFinishedLoading(true);
      setGenerating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze repository.");
      setGenerating(false);
    }
  };

  const toggleFolder = (id: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeFile = useMemo(() => {
    if (!selectedFileId) return null;
    return repoFiles[selectedFileId] ?? null;
  }, [selectedFileId, repoFiles]);

  const replayActiveId = useMemo(() => {
    if (replayStepIndex >= 0 && replayStepIndex < nodes.length) {
      return nodes[replayStepIndex].targetId;
    }
    return null;
  }, [replayStepIndex, nodes]);

  return (
    <div className="relative w-full px-5 py-6 lg:px-8 overflow-hidden min-h-full">
      <PageHeader
        title="Repository Analyzer"
        description="Explore the structure and dependencies of a public GitHub repository."
      />

      {/* ── TOP REPOSITORY LINK INPUT BOX ── */}
      <div className="mt-6">
        <div 
          className="relative rounded-[28px] overflow-hidden border border-white/[0.04] p-5 sm:p-6 transition-all duration-300 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.5)] group hover:border-white/10 text-left"
          style={{
            backgroundColor: "#0e131f",
            boxShadow: "0 0 10px 0 rgba(0, 0, 0, 0.5)",
          }}
        >
          {/* Subtle glass reflection overlay */}
          <div
            className="absolute inset-0 z-30 pointer-events-none transition-opacity duration-300 group-hover:opacity-75 opacity-50"
            style={{
              background: "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 40%, rgba(255,255,255,0) 80%, rgba(255,255,255,0.05) 100%)",
              backdropFilter: "blur(2px)",
            }}
          />

          {/* Dark background with black gradient */}
          <div
            className="absolute inset-0 z-0 pointer-events-none"
            style={{
              background: "linear-gradient(180deg, #000000 0%, #000000 70%)",
            }}
          />

          {/* Noise texture overlay */}
          <div
            className="absolute inset-0 opacity-20 mix-blend-overlay z-10 pointer-events-none"
            style={{
              backgroundSize: "contain",
              backgroundImage: `url(${generatorGrainTexture})`,
            }}
          />

          {/* Subtle finger smudge texture for realism */}
          <div
            className="absolute inset-0 opacity-[0.06] mix-blend-soft-light z-11 pointer-events-none"
            style={{
              backgroundSize: "contain",
              backgroundImage: `url(${smudgeTexture})`,
              backdropFilter: "blur(1px)",
            }}
          />

          {/* Cyan/sky/blue glow effect */}
          <div
            className="absolute bottom-0 left-0 right-0 h-2/3 z-20 pointer-events-none transition-opacity duration-300 group-hover:opacity-90 opacity-80"
            style={{
              background: `
                radial-gradient(ellipse at bottom right, rgba(6, 182, 212, 0.45) -10%, rgba(6, 182, 212, 0) 70%),
                radial-gradient(ellipse at bottom left, rgba(56, 189, 248, 0.45) -10%, rgba(56, 189, 248, 0) 70%)
              `,
              filter: "blur(30px)",
            }}
          />

          {/* Central blue glow */}
          <div
            className="absolute bottom-0 left-0 right-0 h-2/3 z-21 pointer-events-none transition-opacity duration-300 group-hover:opacity-85 opacity-75"
            style={{
              background: `
                radial-gradient(circle at bottom center, rgba(59, 130, 246, 0.3) -20%, rgba(56, 189, 248, 0.25) 30%, rgba(56, 189, 248, 0) 70%)
              `,
              filter: "blur(35px)",
            }}
          />

          {/* Tilted Grid background overlay */}
          <div 
            className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.045)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none z-0"
            style={{ transform: "rotate(-12deg) scale(1.6)", transformOrigin: "center center" }}
          />

          {/* Large Background Icon Watermark */}
          <GitBranch className="absolute bottom-[-24px] right-[-24px] z-10 opacity-[0.03] group-hover:opacity-[0.05] pointer-events-none select-none text-cyan-400 w-36 h-36 transform rotate-[-5deg] group-hover:rotate-[-15deg] group-hover:scale-110 transition-all duration-300" />

          {/* Bottom border line */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[2px] z-25 transition-opacity duration-300 group-hover:opacity-100 opacity-90"
            style={{
              background: "linear-gradient(90deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.6) 50%, rgba(255, 255, 255, 0.05) 100%)",
            }}
          />

          {/* Content wrapper */}
          <div className="relative z-30 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-emerald-400" />
              <span className="text-base font-bold text-white">
                Enter GitHub Repository Details
              </span>
            </div>
            <div className="flex gap-3 flex-col sm:flex-row">
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleAnalyze();
                  }
                }}
                placeholder="e.g. https://github.com/facebook/react or username/repository"
                className="flex-grow rounded-xl border border-white/10 bg-neutral-900/90 px-4 py-3.5 text-base text-white placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-sans"
                disabled={generating}
              />
              <Button
                variant="black"
                onClick={handleAnalyze}
                disabled={!repoUrl.trim() || generating}
                className="shrink-0 font-semibold text-base h-11 px-6"
              >
                {generating ? "Analyzing..." : "Analyze Repo"}
              </Button>
            </div>
            <p className="text-sm font-medium text-neutral-400">
              AI estimates are based on repository metadata, file paths, README and package.json. Test counts reflect filenames only.
            </p>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      <AnimatePresence mode="wait">
        {generating && !finishedLoading ? (
          <div className="mt-8 py-12 bg-transparent border-none">
            <AILoader isFinished={false} />
          </div>
        ) : report ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 space-y-8"
          >
            {report.evidence && <RepositoryEvidence key={report.evidence.ref} data={report.evidence} report={report} />}
            {report.partialReason && <p role="status" className="text-sm text-amber-300">{report.partialReason}</p>}
            {nodes.length > 0 && <div className="space-y-4">
            <p className="text-xs text-neutral-400">AI walkthrough of selected paths. Relationships and file responsibilities are inferred from metadata.</p>
            {/* 2. Walkthrough Exploration Controls bar */}
            <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 text-left flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[9px] font-bold bg-primary-500/10 border-primary-500/20 text-primary-400">Walkthrough Replay</Badge>
                  <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-neutral-200">Selected files</h3>
                </div>
                <p className="text-[10.5px] text-neutral-500">Follow the selected paths in order or open a file for its AI summary.</p>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetReplay}
                  className="flex items-center gap-1 h-8 text-[11px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>

                {isReplaying ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePauseReplay}
                    className="flex items-center gap-1 h-8 text-[11px]"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </Button>
                ) : (
                  <Button
                    variant="gradient"
                    size="sm"
                    disabled={!nodes.length} onClick={handleStartReplay}
                    className="flex items-center gap-1 h-8 text-[11px]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    ðŸ§  Understand Repository
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  disabled={!nodes.length} onClick={handleStepReplay}
                  className="flex items-center gap-1 h-8 text-[11px]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Next Step
                </Button>
              </div>
            </div>

            {/* Replay Console Log */}
            {nodes[replayStepIndex] && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-neutral-950 border border-primary-500/20 rounded-xl p-4 text-left flex gap-3 text-xs"
              >
                <Zap className="h-5 w-5 text-primary-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold text-white font-mono">{nodes[replayStepIndex].label}</span>
                  <p className="text-neutral-450 leading-relaxed">{nodes[replayStepIndex].explainer}</p>
                </div>
              </motion.div>
            )}

            {/* 3. Hero Repository Explorer Visualization Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-neutral-800 rounded-xl overflow-hidden min-h-[750px] bg-neutral-950">
              {/* Left Side: Directory Folder Tree Explorer */}
              <div className="lg:col-span-4 border-r border-neutral-800 p-4 text-left overflow-y-auto max-h-[780px]">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-850 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                    <FolderTree className="h-3.5 w-3.5 text-neutral-500" /> Directory tree
                  </span>
                  <span className="text-[9px] text-neutral-600">Select file to inspect profile</span>
                </div>

                <div className="space-y-1 text-xs select-none">
                  {Object.keys(repoFiles).length > 0 ? (
                    // Dynamic tree: group files by folder layer, render folders then files
                    (() => {
                      const folders = Object.values(repoFiles).filter(f => f.type === "folder");
                      const rootFiles = Object.values(repoFiles).filter(f => f.type === "file" && !Object.values(repoFiles).some(folder => folder.children?.includes(f.id)));
                      const renderFile = (file: RepoFile) => (
                        <div
                          key={file.id}
                          onClick={() => setSelectedFileId(file.id)}
                          onMouseEnter={() => setHoveredFileId(file.id)}
                          onMouseLeave={() => setHoveredFileId(null)}
                          className={cn(
                            "flex items-center justify-between py-1 px-2 rounded cursor-pointer transition-colors",
                            selectedFileId === file.id && "bg-primary-500/10 text-white border border-primary-500/20",
                            selectedFileId !== file.id && "hover:bg-neutral-900/60 text-neutral-400"
                          )}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <FileCode className={cn("h-3.5 w-3.5 shrink-0",
                              file.complexity === "High" || file.complexity === "Critical" ? "text-danger-400" :
                              file.complexity === "Medium" ? "text-warning-400" : "text-indigo-400"
                            )} />
                            <span className="truncate">{file.name}</span>
                          </span>
                          <Badge variant="outline" className={cn(
                            "text-[8px] scale-90 border-neutral-800 text-neutral-500 uppercase shrink-0",
                            file.complexity === "High" && "border-danger-500/20 text-danger-400",
                            file.complexity === "Critical" && "border-danger-500/20 text-danger-400"
                          )}>
                            {file.loc > 0 ? `LOC: ${file.loc}` : file.complexity}
                          </Badge>
                        </div>
                      );

                      return (
                        <>
                          {folders.map(folder => (
                            <div key={folder.id}>
                              <div
                                onClick={() => toggleFolder(folder.id)}
                                className="flex items-center gap-1.5 py-1 px-1.5 rounded hover:bg-neutral-900 cursor-pointer text-neutral-300 font-semibold"
                              >
                                {collapsedFolders[folder.id] ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                <span>{folder.name}/</span>
                              </div>
                              {!collapsedFolders[folder.id] && (
                                <div className="pl-4 space-y-1 border-l border-neutral-850 ml-3">
                                  {(folder.children ?? []).map(childId => {
                                    const child = repoFiles[childId];
                                    return child ? renderFile(child) : null;
                                  })}
                                </div>
                              )}
                            </div>
                          ))}
                          {rootFiles.map(renderFile)}
                        </>
                      );
                    })()
                  ) : (
                    <div className="py-8 text-center space-y-2">
                      <FolderTree className="h-8 w-8 text-neutral-700 mx-auto" />
                      <p className="text-xs text-neutral-600">Analyze a repository to explore its file structure.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side: Dependency Explorer Canvas */}


              <div className="lg:col-span-8 relative overflow-hidden bg-neutral-950 p-4">
                <div className="absolute left-4 top-4 z-10 text-left">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Codebase Modules Dependency graph</h4>
                  <p className="text-[9.5px] text-neutral-500">Shows relationships from components down to database layers. Active paths show directional arrows flow.</p>
                </div>

                <div className="overflow-x-auto h-full flex items-center justify-center">
                  <svg className="w-full h-[680px]" style={{ minWidth: "850px" }}>
                    <defs>
                      <pattern id="repo-grid" width="30" height="30" patternUnits="userSpaceOnUse">
                        <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#161619" strokeWidth="1" />
                      </pattern>
                      <marker id="arrow-blue" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" />
                      </marker>
                      <marker id="arrow-gray" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#27272a" />
                      </marker>
                    </defs>

                    <rect width="100%" height="100%" fill="url(#repo-grid)" />

                    {/* Nodes configuration */}
                    {nodes.map((node) => {
                      const xCoord = 50 + (node.col - 1) * 130;
                      const yCoord = 120 + (node.row - 1) * 160;

                      // Check highlights
                      const isActiveReplay = replayActiveId === node.id;
                      const isHovered = hoveredFileId === node.id;
                      const isSelected = selectedFileId === node.id;

                      const hasDirectDepHighlight = hoveredFileId !== null && 
                        (repoFiles[hoveredFileId]?.dependencies.includes(node.id) || 
                         repoFiles[hoveredFileId]?.dependents.includes(node.id));

                      const outlineColor = isSelected ? "#3b82f6" : isActiveReplay ? "#eab308" : isHovered ? "#60a5fa" : hasDirectDepHighlight ? "#2563eb" : "#27272a";
                      const fillBg = isSelected ? "#1e3a8a" : isActiveReplay ? "#713f12" : "#111827";

                      // Trace edges to target dependencies
                      const nodeData = repoFiles[node.id];
                      const edgeList = nodeData ? nodeData.dependencies : [];

                      return (
                        <g key={node.id}>
                          {/* Draw connections */}
                          {edgeList.map((depId) => {
                            const targetNode = repoFiles[depId];
                            if (!targetNode) return null;

                            // Calculate target column/row coords
                            const tNodeConfig = nodes.find(t => t.id === depId);

                            if (!tNodeConfig) return null;

                            const txCoord = 50 + (tNodeConfig.col - 1) * 130;
                            const tyCoord = 120 + (tNodeConfig.row - 1) * 160;

                            const isEdgeHighlighted = isHovered || hoveredFileId === depId || isActiveReplay;

                            return (
                              <g key={`${node.id}-${depId}`}>
                                <path
                                  d={`M ${xCoord + 55} ${yCoord + 25} C ${(xCoord + txCoord) / 2} ${yCoord + 25}, ${(xCoord + txCoord) / 2} ${tyCoord + 25}, ${txCoord} ${tyCoord + 25}`}
                                  fill="none"
                                  stroke={isEdgeHighlighted ? "#3b82f6" : "#1f1f23"}
                                  strokeWidth={isEdgeHighlighted ? 2 : 1}
                                  markerEnd={isEdgeHighlighted ? "url(#arrow-blue)" : "url(#arrow-gray)"}
                                  className="transition-colors duration-350"
                                />
                              </g>
                            );
                          })}

                          {/* Render node box */}
                          <g
                            transform={`translate(${xCoord}, ${yCoord})`}
                            onClick={() => setSelectedFileId(node.id)}
                            onMouseEnter={() => setHoveredFileId(node.id)}
                            onMouseLeave={() => setHoveredFileId(null)}
                            className="cursor-pointer transition-transform duration-200 hover:scale-105"
                          >
                            <rect
                              width="110"
                              height="50"
                              rx="6"
                              fill={fillBg}
                              stroke={outlineColor}
                              strokeWidth={isSelected || isActiveReplay || isHovered ? 2 : 1.2}
                            />
                            <text x="10" y="22" fill="#ffffff" fontSize="9.5" fontWeight="bold" fontFamily="sans-serif">{node.name.length > 19 ? node.name.slice(0,16) + "..." : node.name}</text>
                            <text x="10" y="38" fill="#71717a" fontSize="7.5" fontFamily="monospace">{node.type.toUpperCase()}</text>

                            {/* Flash dot during active replay exploration */}
                            {isActiveReplay && (
                              <circle cx="95" cy="12" r="3" fill="#eab308" className="animate-ping" />
                            )}
                          </g>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            </div>}
            {!report.partialReason && <>
            {/* 5. Additional workspace tabs details */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Dependency checks - uses real AI data */}
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-6 text-left space-y-4">
                <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-neutral-300">AI dependency review</h3>
                <div className="space-y-2">
                  {(report.circularDeps?.length > 0 ? report.circularDeps : []).length > 0 ? (
                    report.circularDeps.map((item: any, idx: number) => (
                      <div key={idx} className="p-3 bg-neutral-900/70 border border-neutral-850 rounded-lg space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold text-xs text-white">{item.title}</span>
                          <Badge variant="outline" className="text-[8px] border-warning-500/20 text-warning-400 bg-warning-500/5">{item.type}</Badge>
                        </div>
                        <p className="text-[11px] text-neutral-450 font-mono leading-relaxed">{item.details}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-neutral-600 italic py-2">Circular dependencies require a source-level check. No evidence was supplied here.</p>
                  )}
                </div>
              </div>

              {/* Code Quality Refactoring Opportunities - uses real AI data */}
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-6 text-left space-y-4">
                <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-neutral-300">Suggested review areas</h3>
                <div className="space-y-2">
                  {(report.codeSmells?.length > 0 ? report.codeSmells : []).length > 0 ? (
                    report.codeSmells.map((item: any, idx: number) => (
                      <div key={idx} className="p-3.5 bg-neutral-900/70 border border-neutral-850 rounded-lg space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-xs text-neutral-200 truncate max-w-[220px]">{item.file}</span>
                          <Badge variant="outline" className={cn(
                            "text-[9px] font-bold uppercase",
                            (item.severity === "High" || item.severity === "Critical") && "bg-danger-500/10 border-danger-500/20 text-danger-400",
                            item.severity === "Medium" && "bg-warning-500/10 border-warning-500/20 text-warning-400",
                            item.severity === "Low" && "bg-primary-500/10 border-primary-500/20 text-primary-400"
                          )}>{item.severity} Smell</Badge>
                        </div>
                        <div className="text-[11px] text-neutral-400 flex justify-between gap-2">
                          <span>Smell: {item.smell}</span>
                          <span className="text-[10px] text-neutral-500 italic shrink-0">{item.impact}</span>
                        </div>
                        <div className="text-[11px] text-primary-300 bg-neutral-950 p-2 rounded leading-normal">
                          Remediation: {item.recommendation}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-neutral-600 italic py-2">No file-specific concerns supported by the available metadata.</p>
                  )}
                </div>
              </div>
            </div>

            {/* 6. Executive Report Summary */}
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-6 text-left space-y-6 max-w-4xl mx-auto">
              <div className="border-b border-neutral-850 pb-4 text-center">
                <h3 className="font-heading text-base font-black text-white">Repository guide</h3>
                <p className="text-[9.5px] text-neutral-500 font-mono mt-1">AI interpretation of GitHub metadata and selected paths.</p>
              </div>

              <div className="space-y-4 text-xs text-neutral-300 leading-relaxed font-sans">
                <section className="space-y-1">
                  <h4 className="font-heading font-bold text-neutral-200">1. Executive Summary</h4>
                  <p>{report.summary}</p>
                </section>
                {report.layers?.length > 0 && (
                  <section className="space-y-1">
                    <h4 className="font-heading font-bold text-neutral-200">2. Architecture Layer Overview</h4>
                    <ul className="list-disc pl-4 space-y-1 text-neutral-450">
                      {report.layers.map((layer: any, i: number) => (
                        <li key={i}><span className="text-neutral-300 font-semibold">{layer.name}:</span> {layer.purpose}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {report.recommendations && (
                  <section className="space-y-2">
                    <h4 className="font-heading font-bold text-neutral-200">3. Suggested next steps</h4>
                    {report.recommendations.immediate?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-danger-400 uppercase tracking-wider">Immediate</span>
                        <ul className="list-disc pl-4 space-y-1 text-neutral-450 mt-1">
                          {report.recommendations.immediate.map((r: string, i: number) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>
                    )}
                    {report.recommendations.shortTerm?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-warning-400 uppercase tracking-wider">Short Term</span>
                        <ul className="list-disc pl-4 space-y-1 text-neutral-450 mt-1">
                          {report.recommendations.shortTerm.map((r: string, i: number) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>
                    )}
                    {report.recommendations.longTerm?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-primary-400 uppercase tracking-wider">Long Term</span>
                        <ul className="list-disc pl-4 space-y-1 text-neutral-450 mt-1">
                          {report.recommendations.longTerm.map((r: string, i: number) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>
                    )}
                  </section>
                )}
                {report.githubMeta && (
                  <section className="space-y-1 border-t border-neutral-850 pt-4">
                    <h4 className="font-heading font-bold text-neutral-200">4. Repository Metadata</h4>
                    <div className="grid grid-cols-2 gap-3 text-[11px]">
                      <div><span className="text-neutral-500">Owner:</span> <span className="text-neutral-300">{report.githubMeta.owner}</span></div>
                      <div><span className="text-neutral-500">Repo:</span> <span className="text-neutral-300">{report.githubMeta.repo}</span></div>
                      <div><span className="text-neutral-500">Stars:</span> <span className="text-neutral-300">{report.githubMeta.stars?.toLocaleString() ?? "â€”"}</span></div>
                      <div><span className="text-neutral-500">Forks:</span> <span className="text-neutral-300">{report.githubMeta.forks?.toLocaleString() ?? "â€”"}</span></div>
                      {report.githubMeta.topics?.length > 0 && (
                        <div className="col-span-2"><span className="text-neutral-500">Topics:</span> <span className="text-neutral-300">{report.githubMeta.topics.join(", ")}</span></div>
                      )}
                    </div>
                  </section>
                )}
              </div>
            </div>

            </>}
          </motion.div>
        ) : !generating ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 text-left space-y-6"
          >
            <div className="bg-neutral-900/30 border border-neutral-800/80 rounded-2xl p-8 flex flex-col items-center justify-center text-center max-w-3xl mx-auto space-y-4">
              <div className="p-4 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <GitBranch className="h-10 w-10 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-sans font-bold text-white tracking-normal">Enter a repository link to inspect codebase structure</h3>
                <p className="text-xs text-neutral-400 max-w-md leading-relaxed">Paste a public GitHub URL or owner/repository to explore the default branch, review project files and get a contributor guide.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { title: "Project structure", desc: "Explore top-level folders, language shares and a searchable sample of files.", icon: Cpu },
                { title: "Guided walkthrough", desc: "Follow likely entry points and see how selected modules may fit together.", icon: Play },
                { title: "Project checks", desc: "Find test files, CI workflows, lockfiles and documentation with links to GitHub.", icon: ShieldAlert },
                { title: "Commit snapshot", desc: "Export a JSON report tied to the analyzed commit for future comparison.", icon: Clock }
              ].map((f, idx) => (
                <div key={idx} className="bg-neutral-950/40 border border-neutral-900 rounded-xl p-5 space-y-3">
                  <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-850 text-emerald-400 w-fit">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h4 className="text-xs font-sans font-extrabold text-neutral-200 uppercase tracking-widest leading-normal">{f.title}</h4>
                  <p className="text-xs text-neutral-400 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Floating File Details Modal Dialog */}
      <Dialog open={!!activeFile} onOpenChange={(open) => { if (!open) setSelectedFileId(null); }}>
        <DialogContent className="max-w-2xl bg-neutral-900 border border-neutral-850 text-neutral-200 max-h-[85vh] overflow-y-auto">
          <DialogHeader className="border-b border-neutral-850 pb-3 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg border border-neutral-800 text-primary-400 bg-primary-500/10">
                <FileCode className="h-5 w-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="font-heading text-lg font-bold text-white leading-tight">
                  {activeFile?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-455 mt-0.5">
                  Path: {activeFile?.path}
                </DialogDescription>
              </div>
            </div>
            {activeFile && (
              <Badge variant="outline" className={cn(
                "text-xs font-semibold px-2 py-0.5 uppercase",
                activeFile.complexity === "Critical" && "bg-danger-500/10 border-danger-500/20 text-danger-400",
                activeFile.complexity === "High" && "bg-orange-500/10 border-orange-500/20 text-orange-400",
                activeFile.complexity === "Medium" && "bg-warning-500/10 border-warning-500/20 text-warning-400",
                activeFile.complexity === "Low" && "bg-primary-500/10 border-primary-500/20 text-primary-400"
              )}>
                {activeFile.complexity} Complexity
              </Badge>
            )}
          </DialogHeader>

          {activeFile && (
            <div className="mt-4 space-y-4 text-xs text-left">
              {/* Purpose */}
              <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-850 space-y-1">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">File Purpose</span>
                <p className="text-neutral-300 leading-relaxed font-sans">{activeFile.purpose}</p>
              </div>

              {/* Responsibilities */}
              <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-850 space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">Responsibilities</span>
                <ul className="list-disc pl-4 space-y-1 text-neutral-350">
                  {activeFile.responsibilities.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>

              {/* Imports / Exports list */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-850 space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">Imports</span>
                  <div className="flex flex-wrap gap-1">
                    {activeFile.imports.length > 0 ? (
                      activeFile.imports.map((imp, idx) => (
                        <Badge key={idx} variant="outline" className="text-[9px] bg-neutral-900 border-neutral-800 text-neutral-400">{imp}</Badge>
                      ))
                    ) : (
                      <span className="text-neutral-600 italic">None</span>
                    )}
                  </div>
                </div>

                <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-850 space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">Exports</span>
                  <div className="flex flex-wrap gap-1">
                    {activeFile.exports.length > 0 ? (
                      activeFile.exports.map((exp, idx) => (
                        <Badge key={idx} variant="outline" className="text-[9px] bg-neutral-900 border-neutral-800 text-neutral-400">{exp}</Badge>
                      ))
                    ) : (
                      <span className="text-neutral-600 italic">None</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Functions, classes, hooks */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-850">
                  <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider block">Functions</span>
                  <span className="text-neutral-300 font-mono text-[10.5px] mt-1 block">{activeFile.functions.join(", ") || "None"}</span>
                </div>
                <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-850">
                  <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider block">Classes</span>
                  <span className="text-neutral-300 font-mono text-[10.5px] mt-1 block">{activeFile.classes.join(", ") || "None"}</span>
                </div>
                <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-850">
                  <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider block">Custom Hooks</span>
                  <span className="text-neutral-300 font-mono text-[10.5px] mt-1 block">{activeFile.hooks.join(", ") || "None"}</span>
                </div>
              </div>

              {/* AI Summary */}
              <div className="bg-neutral-950 p-3.5 rounded-xl border border-neutral-850 space-y-2">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">AI Codebase context summary</span>
                <div className="flex gap-2 text-xs text-neutral-300 leading-relaxed leading-normal">
                  <Sparkles className="h-4 w-4 text-primary-400 shrink-0 mt-0.5" />
                  <p>{activeFile.aiSummary}</p>
                </div>
              </div>

              {/* Potential improvements */}
              <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-850 space-y-2">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">Potential Improvements &amp; Refactoring</span>
                <ul className="list-disc pl-4 space-y-1 text-neutral-350">
                  {activeFile.improvements.map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                </ul>
              </div>

              {/* Statistics */}
              <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-850 text-neutral-450 flex justify-between text-[11px]">
                <span>Estimated lines: <strong className="text-white">{activeFile.loc} lines</strong></span>
                <span>Layer: <strong className="text-white">{activeFile.layer}</strong></span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
