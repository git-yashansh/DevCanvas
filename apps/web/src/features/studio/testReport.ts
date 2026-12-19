export type Case = { path: string; name: string; status: string; duration?: number; failure?: string };
export const metrics = ["lines", "statements", "functions", "branches"] as const;
type Metric = typeof metrics[number];
type Coverage = Record<Metric, number | null>;
export type Details = { cases: Case[]; coverage?: Coverage; selected: string[]; omitted?: boolean };
type Suite = { name: string; assertionResults?: { fullName: string; status: string; duration?: number; failureMessages?: string[] }[] };

export function suitePath(name: string, paths: string[]) {
  return paths.filter(p => name === p || name.endsWith("/" + p)).sort((a,b) => b.length - a.length)[0];
}

export function collectCases(suites: Suite[], paths: string[]) {
  const cases: Case[] = [];
  for (const suite of suites) {
    const path = suitePath(suite.name, paths);
    if (!path) throw Error("Unexpected test file in report.");
    for (const item of suite.assertionResults ?? []) {
      cases.push({ path, name: item.fullName.slice(0, 220), status: item.status,
        duration: item.duration, failure: item.failureMessages?.[0]?.slice(0, 900) });
    }
  }
  return cases.sort((a,b) => Number(b.status === "failed") - Number(a.status === "failed"));
}

export function coverageSummary(json: string) {
  const { total } = JSON.parse(json);
  return Object.fromEntries(metrics.map(key => {
    const value = total[key];
    const pct = value?.total > 0 && Number.isFinite(value.pct) && value.pct >= 0 && value.pct <= 100 ? value.pct : null;
    return [key, pct];
  })) as Coverage;
}

// Keep structured results and console output within test_runs.logs' 24k limit.
export function encodeRun(logs: string, details: Details) {
  const data = { ...details, cases: details.cases.slice(0, 60), selected: details.selected.slice(0, 60),
    omitted: details.cases.length > 60 || details.selected.length > 60 };
  while (JSON.stringify(data).length > 15000) {
    data.omitted = true;
    if (data.cases.length) data.cases.pop();
    else if (data.selected.length) data.selected.pop();
    else throw Error("Invalid test report.");
  }
  let tail = logs.slice(-20000);
  for (;;) {
    const text = JSON.stringify({ version: "dc-tests-1", details: data, logs: tail });
    if (text.length <= 24000) return text;
    tail = tail.slice(Math.max(1, Math.ceil((text.length - 24000) / 3)));
  }
}

export function decodeRun(raw: string | null): { logs: string; details?: Details } {
  try {
    const value = JSON.parse(raw || "");
    if (value.version === "dc-tests-1" && typeof value.logs === "string" && Array.isArray(value.details?.cases)
      && Array.isArray(value.details.selected)) return value;
  } catch { /* Earlier runs stored plain console text. */ }
  return { logs: raw || "" };
}
