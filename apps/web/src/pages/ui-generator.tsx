import {useNavigate} from "react-router-dom";
import {useProjects} from "@/lib/queries/projects";
import { useState } from "react";
import { Download, Loader2, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { useAIQueue } from "@/lib/ai-queue-context";

export function UiGeneratorPage() {
  const queue = useAIQueue();
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    if (!prompt.trim() || loading) return;
    setLoading(true); setError(""); setOutput("");
    try {
      const request = `Create a polished, accessible React and Tailwind UI for this request: ${prompt.trim()}. Use a default-exported component with an explicit React import. Return complete code in one fenced tsx block, followed by brief usage notes.`;
      const data = await queue.enqueue("gemini-chat", request, { mode:"ui", messages: [{ role:"user", content:request }] });
      if (!data?.reply?.trim()) throw Error("The generator returned an empty response.");
      const code = data.reply.match(/```(?:tsx|jsx|typescript|javascript)?\s*([\s\S]*?)```/i)?.[1]?.trim();
      if (!code || !/\bexport\s+default\b/.test(code)) throw Error("Incomplete React component. Please retry with a smaller screen.");
      setOutput(data.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      setLoading(false);
    }
  }

  const projects = useProjects();
  const navigate = useNavigate();
  const source = output.match(/```(?:tsx|jsx|typescript|javascript)?\s*([\s\S]*?)```/i)?.[1] || output;
  function download() {
    const blob = new Blob([source], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "GeneratedUI.tsx"; anchor.click();
    URL.revokeObjectURL(url);
  }

  return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
    <PageHeader title="UI Generator" description="Turn a product idea into an accessible React interface." />
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <label htmlFor="ui-prompt" className="text-sm font-semibold text-white">Describe the interface</label>
        <textarea id="ui-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={9} maxLength={6000} placeholder="A responsive analytics dashboard for a small ecommerce team, with revenue charts, filters, and recent orders…" className="mt-3 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60" />
        <button onClick={generate} disabled={loading || !prompt.trim()} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{loading ? "Generating…" : "Generate interface"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
        <p className="mt-4 text-xs text-neutral-500">Generated code is a starting point. Review dependencies and accessibility before shipping.</p>
      </section>
      <section className="min-h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-[#080b12]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><h2 className="text-sm font-semibold text-white">Generated component</h2>{output && <button onClick={download} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-neutral-200 hover:bg-white/5"><Download className="h-3.5 w-3.5" />Download TSX</button>}</div>
        {output && <select aria-label="Generate tests in project" className="m-4 rounded bg-neutral-900 p-2 text-sm" value="" onChange={e => e.target.value && navigate("/app/code/"+e.target.value,{state:{source}})}>
          <option value="">Generate tests in project...</option>
          {projects.data?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>}
        {output ? <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap p-5 text-xs leading-relaxed text-emerald-100"><code>{output}</code></pre> : <div className="flex min-h-[350px] items-center justify-center px-8 text-center text-sm text-neutral-500">Your generated React UI will appear here.</div>}
      </section>
    </div>
  </div>;
}
