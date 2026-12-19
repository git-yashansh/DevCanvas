import { RunDetails, RunSummary, TestLibrary as Library, type Tools } from "./TestLibrary";
import { encodeRun, type Details } from "./testReport";
import { runnable } from "./testPlan";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { download, environment, type Files } from "./files";
import { useAuth } from "@/lib/auth-context";
import { readPreferences, isolatedAvailable } from "@/lib/preferences";
import { Link } from "react-router-dom";

const TestLibrary = memo(Library);

export function useRuns(id: string) {
  return useQuery({
    queryKey: ["test-runs", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("test_runs").select("*")
        .eq("project_id", id).order("created_at",{ ascending: false }).limit(15);
      if (error) throw error;
      return data;
    },
  });
}

export function TestRunnerPanel({ id, files, revision, preview, fix, tools }: {
  id: string; files: Files; revision: number; preview: boolean; tools: Tools; fix: (logs: string, path?: string) => void;
}) {
  const runs = useRuns(id);
  const { session } = useAuth();
  const [prefs] = useState(() => readPreferences(session?.user.id));
  const isolated = !preview && prefs.runner === "isolated";
  const ready = isolated ? isolatedAvailable : window.crossOriginIsolated;
  const seconds = preview ? Number(prefs.preview) * 60 : Number(prefs.timeout);
  const [elapsed, setElapsed] = useState(0);
  const [follow, setFollow] = useState(prefs.follow);
  const consoleRef = useRef<HTMLPreElement>(null);
  const client = useQueryClient();
  const [output, setOutput] = useState("");
  const [url, setUrl] = useState("");
  const [active, setActive] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const [selected, select] = useState<string[]>([]);
  useEffect(() => {
    if (follow && consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
  }, [output,follow]);
  const [coverage, setCoverage] = useState(prefs.coverage);
  const current = runs.data?.find(r => r.revision === revision && r.status !== "running");
  const blocked = useMemo(() => !!environment(files).warnings.length, [files]);
  async function run(selection?: string[]) {
    if (controller.current || !revision || blocked || tools.busy || !ready || !session) return;
    let details: Details = { cases: [], selected: selection ?? [] };
    if (!confirm(isolated ? "Run this checkpoint in a temporary offline container?" :
      "Run this checkpoint and its dependencies in a network-enabled browser sandbox? Only run trusted files.")) return;
    const abort = new AbortController();
    controller.current = abort;
    setActive(true);
    setUrl("");
    setElapsed(0);
    const start = Date.now();
    const clock = window.setInterval(() => setElapsed(Math.floor((Date.now()-start)/1000)),1000);
    setOutput("Preparing checkpoint…");
    let flush = 0;
    let logs = "";
    let runId: string | undefined;
    let result: {status: string} = {status: "failed"};
    function log(chunk: string) {
      logs = (logs + chunk).slice(-20000);
      if (!flush) flush = window.setTimeout(() => { flush = 0; setOutput(cleanOutput(logs)); },100);
    }
    const timer = window.setTimeout(() => abort.abort("timeout"), seconds * 1000);
    try {
      if (!preview) {
        const { data, error } = await supabase.from("test_runs").insert({
          project_id: id, revision, framework: selection ? "vitest-selected" : "vitest", status: "running",
        }).select("id").abortSignal(abort.signal).single();
        if (error) throw Error(error.message);
        runId = data.id;
      }
      const { sandbox, isolatedRun } = await import("./testRunnerService");
      const report = isolated
        ? await isolatedRun(session.access_token, {id, revision, selected:selection, coverage, timeout:seconds}, files, abort.signal, log)
        : await sandbox(files, abort.signal, log, preview ? setUrl : undefined, { selected: selection, coverage });
      if (report) {
        const { details: reportDetails, ...totals } = report;
        details = reportDetails;
        result = totals;
        log("\nTests " + totals.status + " · " + totals.passed_tests + "/" + totals.total_tests + " passed");
      }
    } catch (error) {
      if (!abort.signal.aborted) log("\n" + (error instanceof Error ? error.message : "Sandbox unavailable."));
    } finally {
      window.clearTimeout(timer);
      window.clearInterval(clock);
      if (abort.signal.aborted) {
        result = { status: abort.signal.reason === "timeout" ? "timeout" : "cancelled" };
        log("\n" + result.status);
      }
      try {
        if (runId) {
          const saved = prefs.storeLogs ? encodeRun(cleanOutput(logs), { ...details, cases: details.cases.map(item => ({
            ...item, name:cleanOutput(item.name), failure:item.failure && cleanOutput(item.failure)
          })) }) : null;
          const { error } = await supabase.from("test_runs").update({ ...result, logs: saved })
            .eq("id", runId).abortSignal(AbortSignal.timeout(12000));
          if (error) log("\nFailed to save test results.");
          void client.invalidateQueries({ queryKey: ["test-runs",id] });
        }
      } catch { log("\nFailed to save test results."); }
      window.clearTimeout(flush);
      setOutput(cleanOutput(logs));
      controller.current = null;
      setActive(false);
      setUrl("");
    }
  }
  return <div className="studio-panel">
    <h2>{preview ? "Live preview" : "Test & verify"}</h2>
    <div className="test-controls"><strong>{isolated ? "Offline container · 1 CPU · 768 MB" : "Browser sandbox · Network enabled"}</strong>
      <span>{seconds}s limit</span><Link to="/app/settings?tab=runner">Runner settings</Link></div>
    {isolated && <p>Includes Vitest and React 18. Other npm dependencies require a custom runner image.</p>}
    {preview ? <p>Vite serves index.html from your checkpoint.</p> : <>
      {current && <RunSummary run={current}/>}
      <fieldset disabled={active || tools.busy}>
        <TestLibrary files={files} tools={tools} selected={selected} select={select}/>
        <label className="test-controls"><input type="checkbox" checked={coverage} onChange={e => setCoverage(e.target.checked)}/>
          Measure code coverage with Istanbul</label>
      </fieldset>
    </>}
    {!revision ? <p>Save your changes before running.</p> : isolated && !ready ? <p>The isolated service is disabled here. Choose a different runner in Settings.</p> : !ready ?
      <a href={location.href}>Reload in isolated mode</a> :
      active ? <button onClick={() => controller.current?.abort()}>Stop</button> :
      <>
        <button className="primary" disabled={tools.busy || blocked || (preview ? !files["index.html"] : !Object.keys(files).some(runnable))}
          onClick={() => run()}>{preview ? "Start preview" : "Run all Vitest files"} · v{revision}</button>
        {!preview && !!selected.length && <button disabled={tools.busy || blocked} onClick={() => run(selected)}>Run selected ({selected.length})</button>}
      </>}
    {url && <iframe title="Application preview" sandbox="allow-scripts allow-forms" src={url} />}
    {(output || active) && <>
      <div className="test-controls"><strong>{active ? "Running · " + elapsed + "s" : "Console"}</strong>
        <label><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/> Follow output</label>
        <button disabled={!output} onClick={()=>download("devcanvas-v"+revision+".log",output)}>Download log</button></div>
      <pre ref={consoleRef} className="studio-log" tabIndex={0} aria-label="Live console">{output}</pre>
    </>}
    {!preview && <fieldset disabled={active || tools.busy}>
      <h3>Run history</h3>
      {runs.isError && <button onClick={() => runs.refetch()}>Retry loading history</button>}
      {runs.isSuccess && !runs.data.length && <p>No saved runs yet.</p>}
      {runs.data?.map(runRecord => <details key={runRecord.id}>
        <summary>v{runRecord.revision} · {runRecord.framework === "vitest-selected" ? "Selected" : "Full suite"} · {runRecord.status === "running" && Date.now() - Date.parse(runRecord.created_at) > 330000 ? "Interrupted" : runRecord.status} · {new Date(runRecord.created_at).toLocaleString()}</summary>
        <RunDetails run={runRecord} revision={revision} fix={fix} rerun={paths => run(paths)}/>
      </details>)}
    </fieldset>}
  </div>;
}

function cleanOutput(text: string) {
  return text.replace(/\x1b\[[0-9;?]*[a-z]/gi,"")
    .replace(/(bearer\s+|(?:token|password|secret|api[_-]?key)\s*[:=]\s*)[^\s,;]+/gi,"$1[redacted]")
    .replace(/gh[pousr]_[\w]{20,}/g,"[redacted]");
}
