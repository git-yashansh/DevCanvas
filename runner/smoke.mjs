import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, prepare, handleRun } from "./service.mjs";
import { createServer } from "node:http";
import { once } from "node:events";

test("reject invalid paths and selections", () => {
  assert.throws(() => prepare({"../x.test.ts":""}));
  assert.throws(() => prepare({"a.test.ts":""},["b.test.ts"]));
});

test("execute selected suite offline with coverage and live logs", async () => {
  const files = {
    "src/sum.ts":"export const sum=(a:number,b:number)=>a+b",
    "bad.test.ts":"throw Error('excluded')",
    "tests/sum.test.ts":`import {expect,test} from "vitest";
import {networkInterfaces} from "node:os";
import {sum} from "../src/sum";
test("limits",()=>{
 console.log("running offline");
 expect(process.getuid()).toBe(1000);
 expect(Object.keys(networkInterfaces()).filter(k=>k!=="lo")).toEqual([]);
 expect(process.env.VITE_SUPABASE_ANON_KEY).toBeUndefined();
 expect(sum(2,3)).toBe(5);
});`
  };
  let logs = "";
  const result = await execute(prepare(files,["tests/sum.test.ts"],true), AbortSignal.timeout(60000), chunk=>logs+=chunk);
  assert.equal(result.exit,0,logs);
  assert.equal(result.numPassedTests,1);
  assert.equal(result.summary.lines.pct,100);
  assert.match(logs,/running offline/);
});

test("the HTTP runner uses the caller's saved revision and streams a failed test", async t => {
  const db = createServer((req,res) => {
    res.setHeader("content-type","application/json");
    if (req.headers.authorization !== "Bearer fixture") {res.writeHead(401);res.end("{}");return;}
    if (req.url === "/auth/v1/user") return res.end(JSON.stringify({id:"fixture-user"}));
    if (!req.url.startsWith("/rest/v1/project_snapshots?") || !req.url.includes("revision=eq.2")) {
      res.writeHead(404);res.end("{}");return;
    }
    res.end(JSON.stringify({files:{"a.test.ts":'import {test,expect} from "vitest";test("example",()=>expect(1).toBe(2))'}}));
  });
  const server = createServer(handleRun);
  for (const s of [db,server]) {
    s.listen(0,"127.0.0.1");
    await once(s,"listening");
    t.after(()=>s.close());
  }
  process.env.VITE_SUPABASE_URL = "http://127.0.0.1:"+db.address().port;
  process.env.VITE_SUPABASE_ANON_KEY = "fixture-key";
  const url = "http://127.0.0.1:"+server.address().port;
  assert.equal((await fetch(url,{method:"POST"})).status,401);
  const response = await fetch(url,{method:"POST", headers:{authorization:"Bearer fixture"},
    body:JSON.stringify({id:"00000000-0000-4000-8000-000000000001",revision:2,timeout:60,files:{}})});
  assert.equal(response.status,200);
  const events = (await response.text()).trim().split("\n").map(JSON.parse);
  assert.ok(events[0].log);
  assert.equal(events.at(-1).report.numFailedTests,1);
});

test("cancel an active run when the client stops", async () => {
  const controller = new AbortController();
  const execution = execute(prepare({"wait.test.ts":'import {test} from "vitest";test("wait",async()=>{console.log("started");await new Promise(r=>setTimeout(r,5000))})'}),
    controller.signal, chunk=>{if (chunk.includes("started")) controller.abort();});
  await assert.rejects(execution,/stopped/);
});
