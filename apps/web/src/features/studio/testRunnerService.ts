import { WebContainer } from "@webcontainer/api";
import { validPath, type Files } from "./files";
import { runnable } from "./testPlan";
import { collectCases, coverageSummary, suitePath, type Details } from "./testReport";

export async function sandbox(files: Files, signal: AbortSignal, log: (chunk: string) => void, preview?: (url: string) => void,
  options: { selected?: string[]; coverage?: boolean } = {}) {
  if (!crossOriginIsolated) throw Error("Reload this page in a browser supporting cross-origin isolation.");
  signal.throwIfAborted();
  const available = Object.keys(files).filter(runnable);
  const tests = options.selected ?? available;
  if (tests.some(p => !available.includes(p))) throw Error("Choose saved Vitest files.");
  if (!preview && !tests.length) throw Error("Add a .test.ts or .test.js file first.");
  const vm = await WebContainer.boot({ coep: "credentialless" });
  if (signal.aborted) { vm.teardown(); signal.throwIfAborted(); }
  const stop = () => vm.teardown();
  signal.addEventListener("abort", stop, { once: true });
  async function execute(command: string, args: string[]) {
    signal.throwIfAborted();
    const process = await vm.spawn(command, args);
    const stream = process.output.pipeTo(new WritableStream({ write: log }));
    const [exit] = await Promise.all([process.exit, stream]);
    return exit;
  }
  try {
    signal.throwIfAborted();
    for (const [path, source] of Object.entries(files)) {
      signal.throwIfAborted();
      if (!validPath(path)) throw Error("Invalid file path: " + path);
      if (path.includes("/")) await vm.fs.mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
      await vm.fs.writeFile(path, source);
    }
    log("Installing sandbox dependencies...\n");
    const packages = preview ? ["vite@5", "react@18", "react-dom@18"] : ["vitest@3"];
    if (!preview && options.coverage) packages.push("@vitest/coverage-istanbul@3");
    if (await execute("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--no-save", ...packages]))
      throw Error("Dependency installation failed.");
    if (preview) {
      vm.on("server-ready", (_, url) => preview(url));
      await execute("node", ["node_modules/vite/bin/vite.js", "--host", "0.0.0.0"]);
      return;
    }
    const report = "results-" + crypto.randomUUID() + ".json";
    const coverageDir = "coverage-" + crypto.randomUUID();
    const flags = options.coverage ? ["--coverage.enabled", "--coverage.provider=istanbul",
      "--coverage.reporter=json-summary", "--coverage.reportOnFailure", "--coverage.reportsDirectory=" + coverageDir,
      "--coverage.include=**/*.{ts,tsx,js,jsx}", "--coverage.exclude=**/*.{test,spec}.{ts,tsx,js,jsx}"] : [];
    const omitted = available.filter(path => !tests.includes(path)).map(path => "--exclude=" + path);
    const exit = await execute("node", ["node_modules/vitest/vitest.mjs", "run", "--maxWorkers=1", "--minWorkers=1",
      "--reporter=default", "--reporter=json", "--outputFile.json=" + report, ...flags, ...omitted, ...tests.map(p => "./" + p)]);
    const result = JSON.parse(await vm.fs.readFile(report, "utf8"));
    const parsed = buildReport(result, exit, tests, options.selected, log);
    if (options.coverage) {
      try { parsed.details.coverage = coverageSummary(await vm.fs.readFile(coverageDir + "/coverage-summary.json", "utf8")); }
      catch { log("\nCoverage report unavailable."); }
    }
    return parsed;
  } finally {
    signal.removeEventListener("abort", stop);
    if (!signal.aborted) stop();
  }
}

export function buildReport(result: { numTotalTests:number; numPassedTests:number; numFailedTests:number;
    testResults:Parameters<typeof collectCases>[0]; success:boolean }, exit:number, tests:string[], selected:string[] | undefined, log:(chunk:string)=>void) {
    if (![result.numTotalTests,result.numPassedTests,result.numFailedTests].every(n => Number.isSafeInteger(n) && n >= 0) ||
        !result.numTotalTests || result.numPassedTests + result.numFailedTests > result.numTotalTests)
      throw Error("No valid test results returned.");
    const details: Details = { selected: selected ?? [], cases: collectCases(result.testResults ?? [], tests) };
    const executed = new Set(result.testResults?.map((suite: {name:string}) => suitePath(suite.name, tests)));
    const complete = tests.every(path => executed.has(path));
    if (!complete) log("\nSome requested test files did not run.");
    return {
      details,
      status: complete && exit === 0 && result.success === true && result.numFailedTests === 0 && result.numPassedTests > 0 ? "passed" : "failed",
      total_tests: result.numTotalTests, passed_tests: result.numPassedTests, failed_tests: result.numFailedTests,
    };
}

export async function isolatedRun(token:string, request:{id:string; revision:number; selected?:string[]; coverage:boolean; timeout:number},
  files:Files, signal:AbortSignal, log:(chunk:string)=>void) {
  const response = await fetch("/api/test-runner", {method:"POST", signal, redirect:"error",
    headers:{Authorization:"Bearer " + token,"Content-Type":"application/json"}, body:JSON.stringify(request)});
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("application/x-ndjson"))
    throw Error(response.status === 429 ? "Runner busy. Retry shortly." : "Isolated runner unavailable. Check the service, checkpoint and sign-in.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) throw Error("Runner disconnected before returning results.");
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.log) log(event.log);
        if (event.report) {
          const tests = request.selected ?? Object.keys(files).filter(runnable);
          const result = buildReport(event.report, event.report.exit, tests, request.selected, log);
          if (event.report.summary) result.details.coverage = coverageSummary(JSON.stringify({total:event.report.summary}));
          return result;
        }
      }
    }
  } finally { await reader.cancel().catch(() => {}); }
}
