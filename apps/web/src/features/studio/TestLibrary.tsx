import { useState } from "react";
import { download, type Files } from "./files";
import { browserSpec, defaultKind, goals, runnable, sourceFile, type Kind } from "./testPlan";
import { decodeRun, metrics } from "./testReport";

export type Tools = {
  generate: (source: string, kind: Kind, focus: string, partner: string) => void;
  edit: (path: string) => void;
  busy: boolean;
  path: string;
};

export function TestLibrary({ files, tools, selected, select }: {
  files: Files; tools: Tools; selected: string[]; select: (names: string[]) => void;
}) {
  const paths = Object.keys(files).sort();
  const sources = paths.filter(sourceFile);
  const tests = paths.filter(name => runnable(name) || browserSpec(name));
  const [target, setTarget] = useState(sources.includes(tools.path) ? tools.path : sources[0] ?? "");
  const [kind, setKind] = useState<Kind>(defaultKind(target));
  const [partner, setPartner] = useState("");
  const [focus, setFocus] = useState("");
  return <>
    <div className="test-builder">
      <h3>Generate tests</h3>
      {sources.length ? <>
        <div className="test-controls">
          <select aria-label="Source file" value={target} onChange={e => {
            setTarget(e.target.value); setKind(defaultKind(e.target.value)); setPartner("");
          }}>{sources.map(p => <option key={p}>{p}</option>)}</select>
          <select aria-label="Test type" value={kind} onChange={e => setKind(e.target.value as Kind)}>
            {Object.keys(goals).map(k => <option key={k}>{k}</option>)}
          </select>
          {kind === "Integration" && <select aria-label="Second source file" value={partner} onChange={e => setPartner(e.target.value)}>
            <option value="">Choose second module</option>
            {sources.filter(p => p !== target).map(p => <option key={p}>{p}</option>)}
          </select>}
        </div>
        <p>{goals[kind]}</p>
        <div className="test-controls">
          <input maxLength={500} aria-label="Test focus" placeholder={kind === "Regression" ? "Bug and expected behavior" : "Optional scenario or edge case"}
            value={focus} onChange={e => setFocus(e.target.value)}/>
          <button className="primary" onClick={() => tools.generate(target, kind, focus, partner)}>{tools.busy ? "Generating…" : "Generate with AI"}</button>
        </div>
        <small>AI receives the selected source excerpts. Review the new draft in Code before saving.</small>
      </> : <p>Add a JavaScript, TypeScript or JSON file in Code to start.</p>}
    </div>
    <header><h3>Test files · {tests.length}</h3>
      {selected.length > 0 && <button onClick={() => select([])}>Clear selection</button>}
    </header>
    {!tests.length && <p>No test files yet. Generate a draft above or add a .test.ts file in Code.</p>}
    <div className="test-files">{tests.map(p => <div className="test-controls" key={p}>
      {runnable(p) && <input type="checkbox" aria-label={"Select " + p} checked={selected.includes(p)}
        onChange={e => select(e.target.checked ? [...selected,p] : selected.filter(f => f !== p))}/>}
      <code>{p}</code>
      <small>{runnable(p) ? "Vitest" : "Browser CI"}</small>
      <button onClick={() => tools.edit(p)}>Edit</button>
      <button onClick={() => download(p.split("/").pop()!, files[p])}>Export</button>
    </div>)}</div>
  </>;
}

type Run = { revision: number; status: string; framework: string; total_tests: number | null;
  passed_tests: number | null; failed_tests: number | null; logs: string | null };

export function RunSummary({ run }: { run: Run }) {
  const { details } = decodeRun(run.logs);
  const { total_tests: total, passed_tests: passed, failed_tests: failed } = run;
  return <div className="test-results">
    <strong>v{run.revision} · {run.framework === "vitest-selected" ? "Selected files" : "Full suite"} · {run.status}</strong>
    {total != null && passed != null && failed != null && <>
      <div className="test-metrics">{Object.entries({ Total: total, Passed: passed, Failed: failed, "Skipped / todo": total - passed - failed })
        .map(([label, n]) => <div key={label}><small>{label}</small><b>{n}</b></div>)}</div>
      {total > 0 && <><progress aria-label="Pass rate" value={passed} max={total}/> {Math.round(100 * passed / total)}% passed</>}
    </>}
    {details?.coverage && <><h3>Code coverage</h3><div className="test-metrics">{metrics.map(key =>
      <div key={key}><small>{key}</small><b>{details.coverage![key] == null ? "—" : details.coverage![key] + "%"}</b></div>)}</div></>}
  </div>;
}

export function RunDetails({ run, revision, fix, rerun }: {
  run: Run; revision: number; fix: (logs: string, path?: string) => void; rerun: (paths: string[]) => void;
}) {
  const { details, logs } = decodeRun(run.logs);
  const failures = [...new Set(details?.cases.filter(c => c.status === "failed").map(c => c.path))];
  const current = !!revision && revision === run.revision;
  return <>
    <RunSummary run={run}/>
    {!!details?.selected.length && <p>Selection · {details.selected.join(", ")}</p>}
    {details?.omitted && <p>Only part of the report is shown. Totals include all cases.</p>}
    {current && failures.length > 0 && <button onClick={() => rerun(failures)}>Rerun listed failing files ({failures.length})</button>}
    {details?.cases.map((c,i) => <div className="test-case" key={i}>
      <small>{c.path} · {c.status} {c.duration != null && " · " + Math.round(c.duration) + " ms"}</small>
      <p>{c.name}</p>
      {c.failure && <><pre>{c.failure}</pre>
        {current && <button onClick={() => fix(c.name + "\n" + c.failure, c.path)}>Explain & suggest fix</button>}</>}
    </div>)}
    {logs && <pre className="studio-log">{logs}</pre>}
    {run.status === "failed" && <button disabled={!current || !logs} onClick={() => fix(logs)}>Review failure with AI</button>}
  </>;
}
