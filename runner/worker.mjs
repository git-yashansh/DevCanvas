import { mkdir, writeFile, readFile, stat } from "node:fs/promises";
import { dirname } from "node:path";
import { spawn } from "node:child_process";

let input = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) input += chunk;
const { files, tests, excluded, coverage } = JSON.parse(input);
for (const [path, text] of Object.entries(files)) {
  if (!/^[\w@.-]+(?:\/[\w@.-]+)*$/.test(path) || path.split("/").some(p => [".","..","node_modules"].includes(p)))
    throw Error("Invalid workspace path");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}
const flags = coverage ? ["--coverage.enabled","--coverage.provider=istanbul","--coverage.reporter=json-summary",
  "--coverage.reportOnFailure","--coverage.reportsDirectory=/tmp/coverage",
  "--coverage.include=**/*.{ts,tsx,js,jsx}","--coverage.exclude=**/*.{test,spec}.{ts,tsx,js,jsx}"] : [];
const child = spawn(process.execPath, ["/opt/dc/node_modules/vitest/vitest.mjs","run","--maxWorkers=1","--minWorkers=1",
  "--reporter=default","--reporter=json","--outputFile.json=/tmp/results.json",...flags,
  ...excluded.map(p => "--exclude=" + p),...tests.map(p => "./" + p)], { stdio:["ignore",2,2] });
const exit = await new Promise(resolve => child.on("exit", resolve));
if ((await stat("/tmp/results.json")).size > 12000000) throw Error("Test report exceeds the size limit");
const report = JSON.parse(await readFile("/tmp/results.json","utf8"));
const { numTotalTests, numPassedTests, numFailedTests, success, testResults } = report;
let summary;
if (coverage) {
  try { summary = JSON.parse(await readFile("/tmp/coverage/coverage-summary.json","utf8")).total; }
  catch { console.error("Coverage unavailable."); }
}
process.stdout.write(JSON.stringify({ exit, numTotalTests, numPassedTests, numFailedTests, success, testResults, summary }));
