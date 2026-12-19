import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles, Plus, ChevronRight, Boxes, Bot, CreditCard, ShoppingCart, Layout,
  Database, Server, Laptop, FileText, Cloud, MessageSquare, FileSearch, Cpu,
} from "lucide-react";
import { useCreateProject } from "@/lib/queries/projects";
import { useInterview } from "@/components/project/requirements";
import { runJob } from "@/lib/project-generation";
import { observeVisibility } from "@/lib/observe-visibility";
import { cn } from "@utils/cn";
import { HomeExplore } from "@/components/dashboard/home-explore";

const placeholderSentences = [
  "A multi-tenant SaaS platform with custom subscription plans...",
  "A subscription-based AI SaaS platform to generate audio tracks...",
  "A wealth management fintech platform with real-time ledger...",
  "A modern digital marketplace with product catalog search and cart...",
  "An enterprise CRM with pipeline deal boards and lead scoring..."
];

function useTypingPlaceholder(ref: React.RefObject<HTMLTextAreaElement>, empty: boolean) {
  useEffect(() => {
    const input = ref.current;
    if (!input || !empty) return;
    let sentence = 0;
    let length = 0;
    let deleting = false;
    let timer: number;

    const tick = () => {
      const text = placeholderSentences[sentence];
      length += deleting ? -1 : 1;
      input.placeholder = text.slice(0, length);
      if (length === text.length) {
        deleting = true;
      } else if (length === 0) {
        deleting = false;
        sentence = (sentence + 1) % placeholderSentences.length;
      }
      timer = window.setTimeout(tick, length === text.length ? 2025 : deleting ? 25 : 50);
    };
    const stopObserving = observeVisibility(input, visible => {
      if (visible) timer = window.setTimeout(tick, deleting ? 25 : 50);
      else window.clearTimeout(timer);
    });
    return () => {
      stopObserving();
      window.clearTimeout(timer);
      input.placeholder = "";
    };
  }, [ref, empty]);
}

interface PromptActions {
  focus: (starter?: string) => void;
}

const ProjectHero = React.forwardRef<PromptActions>(function ProjectHero(_, ref) {
  const createProjectMutation = useCreateProject();
  const interview = useInterview();
  const navigate = useNavigate();

  const [promptText, setPromptText] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitError, setSubmitError] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadedFile(null);
    if (!/\.(txt|md|json|sql|yaml|yml)$/i.test(file.name) || file.size > 32768) {
      setSubmitError("Choose a TXT, Markdown, JSON, SQL or YAML file up to 32 KB.");
      return;
    }
    setSubmitError("");
    setUploadedFile(file);
  };

  const [promptOffset, setPromptOffset] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);

  useTypingPlaceholder(textareaRef, !promptText);

  React.useImperativeHandle(ref, () => ({
    focus(starter) {
      if (starter) {
        setPromptText(current => {
          const draft = current.trimEnd();
          if (draft.endsWith(starter)) return current;
          return draft ? draft + "\n\n" + starter : starter;
        });
      }
      const input = textareaRef.current;
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    },
  }), []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // The dashboard header overlays the top of the scroll container.
    const main = video.closest("main");
    const inset = main ? Math.ceil(parseFloat(getComputedStyle(main).paddingTop)) : 0;
    return observeVisibility(video, visible => {
      if (visible) void video.play().catch(() => {});
      else video.pause();
    }, { rootMargin: `-${inset}px 0px 0px` });
  }, []);

  useEffect(() => {
    if (!optionsMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!optionsRef.current?.contains(event.target as Node)) setOptionsMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOptionsMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [optionsMenuOpen]);

  useLayoutEffect(() => {
    const input = textareaRef.current;
    if (!input) return;
    input.style.height = "auto";
    if (promptText) input.style.height = input.scrollHeight + "px";
  }, [promptText]);

  const handleStartGeneration = async () => {
    if (submitting.current) return;
    let desc = promptText.trim();
    const name = desc.split(/\s+/).slice(0, 3).join(" ") || "New Project";
    if (!desc && !uploadedFile) {
      textareaRef.current?.focus({ preventScroll: true });
      textareaRef.current?.scrollIntoView({ block: "center" });
      return;
    }

    submitting.current = true;

    setIsGenerating(true);
    try {
      setSubmitError("");
      if (uploadedFile) {
        const contents = (await uploadedFile.text()).trim();
        if (!contents || /[\u0000\uFFFD]/.test(contents)) {
          setSubmitError("Choose a nonempty UTF-8 text file.");
          return;
        }
        desc = [desc, contents].filter(Boolean).join("\n\n");
      }
      const reviewed=await interview.ask(desc,"a full project architecture, database, API and application implementation");
      if(!reviewed)return;
      if(reviewed.length<10){setSubmitError("Add at least 10 characters to your project brief.");return;}
      const newProj = await createProjectMutation.mutateAsync({
        name,
        description: reviewed,
        tags: [],
      });
      let jobError="";
      try { await runJob("start",newProj.id,reviewed); }
      catch(error){ jobError=error instanceof Error?error.message:"Generation could not start."; }
      if (textareaRef.current) navigate(`/app/projects/${newProj.id}`,{ state:{jobError,initialPrompt:jobError?reviewed:undefined} });
    } catch {
      setSubmitError("Could not create your project. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setIsGenerating(false);
    }
  };

  const ALL_EXAMPLE_PROMPTS = [
    {
      label: "SaaS Platform",
      prompt:
        "A multi-tenant SaaS platform with custom subscription plans and Stripe billing.",
      icon: Layout,
    },
    {
      label: "AI SaaS",
      prompt:
        "A subscription-based AI SaaS platform where users input text prompts to generate audio tracks.",
      icon: Bot,
    },
    {
      label: "Fintech",
      prompt:
        "A secure wealth management fintech platform featuring KYC checks and real-time ledger synchronization.",
      icon: CreditCard,
    },
    {
      label: "E-commerce",
      prompt:
        "A modern digital marketplace with product catalog search, shopping carts, and Checkout API integration.",
      icon: ShoppingCart,
    },
    {
      label: "CRM",
      prompt:
        "An enterprise CRM with pipeline deal boards, lead scoring mechanisms, and team collaboration logs.",
      icon: Boxes,
    },
    {
      label: "Blog Engine",
      prompt:
        "A high-performance markdown blogging engine with dynamic routing, comments, and analytics dashboard.",
      icon: FileText,
    },
    {
      label: "Real-time Chat",
      prompt:
        "A collaborative real-time chat application with group channels, message search, and push notifications.",
      icon: MessageSquare,
    },
    {
      label: "Job Board",
      prompt:
        "A specialized developer job board with search filters, resume uploads, and employer application portals.",
      icon: Laptop,
    },
    {
      label: "API Gateway",
      prompt:
        "A lightweight developer API gateway routing HTTP traffic with rate-limiting, key validation, and telemetry.",
      icon: Server,
    },
    {
      label: "Cloud Storage",
      prompt:
        "A secure cloud storage manager with file uploads, chunked downloads, directory structures, and shared links.",
      icon: Cloud,
    }
  ];

  const examplePrompts = React.useMemo(() => {
    const subset = [];
    for (let i = 0; i < 5; i++) {
      const idx = (promptOffset + i) % ALL_EXAMPLE_PROMPTS.length;
      subset.push(ALL_EXAMPLE_PROMPTS[idx]);
    }
    return subset;
  }, [promptOffset]);

  const handleMoreIdeas = () => {
    setPromptOffset((prev) => (prev + 5) % ALL_EXAMPLE_PROMPTS.length);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden no-scrollbar bg-[#0a0608] text-white font-inter select-none">
      {interview.modal}
      {/* ── 1. Background Video ── */}
      <video
        ref={videoRef}
        muted
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0 opacity-80 pointer-events-none"
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260613_180732_a54afbf6-b30d-470e-861f-669871f09f67.mp4"
      />

      {/* ── 2. Dark Overlay ── */}
      <div aria-hidden="true" className="home-prompt-dots absolute inset-0 bg-black/35 z-10 pointer-events-none" />

      {/* ── 3. Main Center Content with AI Search Bar (Shifted up with wider text) ── */}
      <div className="relative z-20 min-h-screen flex flex-col items-center justify-center px-6 text-center pt-8 pb-12 max-w-6xl mx-auto space-y-8 -mt-10">
        {/* Main Heading */}
        <div className="space-y-2 max-w-8xl">
          <h1 className="home-prompt-font italic text-white text-4xl sm:text-6xl md:text-7xl lg:text-[92px] leading-[0.95] tracking-wide text-glow select-none">
            <span className="home-prompt-original">Describe what you want to build?</span>
            <span aria-hidden="true" className="home-prompt-phase home-prompt-ai">
              <span className="home-ai-glitch">Build an AI code reviewer</span>
            </span>
            <span aria-hidden="true" className="home-prompt-phase home-prompt-system">Design a URL shortener</span>
          </h1>
          <p className="text-white/70 text-sm sm:text-base text-center max-w-2xl mx-auto font-normal leading-relaxed">
            Turn your ideas into production-ready software{" "}
            <span className="text-white font-medium">with the power of AI.</span>
          </p>
        </div>

        {/* ── AI Search Area with Ambient Aura Light ── */}
        <div className="w-full max-w-3xl mt-4 relative z-20 search-container-wrapper">
          {/* Glowing Ambient Aura Backdrop */}
          <div className="absolute -inset-6 bg-gradient-to-r from-amber-500/25 via-pink-500/30 to-indigo-500/30 rounded-3xl blur-2xl opacity-75 pointer-events-none z-[-1]" />
          
          <form
            id="home-project"
            className="search-container-gradient"
            onSubmit={event => {
              event.preventDefault();
              void handleStartGeneration();
            }}
          >
            <div className="search-container-inner px-5 pt-5 pb-4 bg-[#0d1117]/90 backdrop-blur-md rounded-xl border border-white/10 shadow-2xl relative">
              {/* Hidden file input */}
              <input 
                type="file"
                accept=".txt,.md,.json,.sql,.yaml,.yml"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                aria-label="Project description"
                rows={2}
                className="w-full bg-transparent border-none outline-none text-[18px] font-normal text-white placeholder-white/40 resize-none min-h-[60px] max-h-[250px] font-sans leading-relaxed focus:ring-0 focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                     e.preventDefault();
                     if (!e.repeat) void handleStartGeneration();
                  }
                }}
              />

              {submitError && <p role="alert" className="mb-2 text-sm text-red-300">{submitError}</p>}
              {/* Uploaded File Badge */}
              {uploadedFile && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 text-xs max-w-full mb-3 mt-1 shadow-[0_0_15px_rgba(99,102,241,0.15)] animate-fade-in">
                  <FileText className="h-3.5 w-3.5 text-indigo-400" />
                  <span className="font-medium max-w-[180px] truncate">{uploadedFile.name}</span>
                  <span>Text saved in description</span>
                  <button type="button" aria-label="Remove attachment"
                    onClick={() => setUploadedFile(null)} 
                    className="hover:text-white ml-1.5 text-indigo-400 font-bold text-sm cursor-pointer select-none transition-colors"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Bottom Action Row */}
              <div className="flex items-center justify-between mt-3 relative">
                {/* Left: Plus */}
                <div className="flex items-center gap-2">
                  <button type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-md active:scale-95"
                    title="Upload Specification File"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Right: Create + Options */}
                <div ref={optionsRef} className="flex items-center gap-2 relative">
                  <button type="submit"
                    disabled={isGenerating || (!promptText.trim() && !uploadedFile)}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:pointer-events-none text-white text-sm font-medium transition-all cursor-pointer select-none border border-white/10 active:scale-95"
                  >
                    <Sparkles
                      className={cn(
                        "h-3.5 w-3.5",
                        (promptText.trim() || uploadedFile) ? "text-violet-400 animate-pulse" : "text-neutral-400"
                      )}
                    />
                    <span>Create</span>
                  </button>
                  <button type="button"
                    aria-label="Project options"
                    aria-expanded={optionsMenuOpen}
                    onClick={() => setOptionsMenuOpen(!optionsMenuOpen)}
                    className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center transition-all cursor-pointer active:scale-95",
                      optionsMenuOpen ? "bg-white/20 text-white" : "bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white"
                    )}
                  >
                    <span className="text-[13px] font-bold tracking-wide select-none">
                      ···
                    </span>
                  </button>

                  {/* Advanced Dropdown Options Menu */}
                  {optionsMenuOpen && (
                    <div className="absolute right-0 bottom-11 w-64 bg-[#0d1117] border border-white/10 rounded-xl shadow-2xl p-1.5 z-30 flex flex-col gap-0.5 text-left animate-fade-in backdrop-blur-md">
                      <button type="button"
                        onClick={() => {
                          setOptionsMenuOpen(false);
                          navigate("/app/repo");
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-neutral-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <FileSearch className="h-3.5 w-3.5 text-indigo-400" />
                        <span>Analyze Existing Repo</span>
                      </button>
                      <button type="button"
                        onClick={() => {
                          setOptionsMenuOpen(false);
                          setPromptText("An API spec for an e-commerce platform using Next.js, FastAPI, and PostgreSQL...");
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-neutral-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Load Preset Tech Stack</span>
                      </button>
                      <button type="button"
                        onClick={() => {
                          setOptionsMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-neutral-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Database className="h-3.5 w-3.5 text-amber-400" />
                        <span>Import Schema / API Spec</span>
                      </button>
                      <div className="h-px bg-white/5 my-1" />
                      <button type="button"
                        onClick={() => {
                          setOptionsMenuOpen(false);
                          setPromptText("");
                          setUploadedFile(null);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 rotate-45 text-red-500" />
                        <span>Reset Canvas Inputs</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Quick Suggestion Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 relative z-20 text-xs">
          {examplePrompts.map((p, idx) => {
            const Icon = p.icon;
            return (
              <button
                key={idx}
                onClick={() => setPromptText(p.prompt)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 bg-black/40 backdrop-blur-md hover:bg-white/10 hover:border-white/30 text-white/80 hover:text-white transition-all cursor-pointer select-none"
              >
                <Icon className="h-3.5 w-3.5 text-white/60" />
                <span>{p.label}</span>
              </button>
            );
          })}
          <button 
            onClick={handleMoreIdeas}
            className="flex items-center gap-0.5 text-indigo-300 hover:text-white font-semibold px-2 py-1.5 transition-colors cursor-pointer select-none active:scale-95"
          >
            <span>More ideas</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
});

export function HomePage() {
  const prompt = useRef<PromptActions>(null);
  return (
    <>
      <ProjectHero ref={prompt} />
      <HomeExplore onPrompt={starter => prompt.current?.focus(starter)} />
    </>
  );
}

export default HomePage;
