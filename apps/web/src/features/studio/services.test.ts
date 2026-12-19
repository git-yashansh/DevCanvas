import { expect, it, vi } from "vitest";
import { sandbox, isolatedRun } from "./testRunnerService";
import { githubSyncService } from "./githubSyncService";

const mocks = vi.hoisted(() => ({
  boot: vi.fn(),
  getBranch: vi.fn(),
  getCommit: vi.fn(),
}));
vi.mock("@webcontainer/api", () => ({ WebContainer: {boot:mocks.boot} }));

it("tears down a browser sandbox cancelled during startup", async () => {
  const abort = new AbortController();
  const teardown = vi.fn();
  vi.stubGlobal("crossOriginIsolated", true);
  mocks.boot.mockImplementationOnce(async () => { abort.abort(); return {teardown}; });
  await expect(sandbox({"a.test.ts":"test"},abort.signal,vi.fn())).rejects.toThrow();
  expect(teardown).toHaveBeenCalledOnce();
  mocks.boot.mockClear();
  vi.unstubAllGlobals();
});

it("handles split streamed messages and sends only checkpoint selectors", async () => {
  const report = {exit:0,numTotalTests:1,numPassedTests:1,numFailedTests:0,success:true,
    testResults:[{name:"/work/a.test.ts",assertionResults:[{fullName:"works",status:"passed"}]}]};
  const stream = new ReadableStream({start(c){
    for (const chunk of ['{"lo','g":"ready"}\n'+JSON.stringify({report})+'\n']) c.enqueue(new TextEncoder().encode(chunk));
    c.close();
  }});
  const fetcher = vi.fn(async (_url:string,_config:RequestInit)=> new Response(stream,{headers:{"content-type":"application/x-ndjson"}}));
  vi.stubGlobal("fetch",fetcher);
  const log = vi.fn();
  const result = await isolatedRun("session",{id:"p",revision:1,timeout:60,coverage:false},
    {"a.test.ts":"local draft"},new AbortController().signal,log);
  expect(log).toHaveBeenCalledWith("ready");
  expect(result.status).toBe("passed");
  expect(fetcher.mock.calls[0][1].body).not.toContain("local draft");
  vi.unstubAllGlobals();
});
vi.mock("@octokit/rest", () => ({
  Octokit: class {
    repos = {getBranch:mocks.getBranch};
    git = {getCommit:mocks.getCommit};
  },
}));

it("stops before writing when the reviewed branch changes", async () => {
  mocks.getBranch.mockResolvedValue({data:{commit:{sha:"new"}}});
  await expect(githubSyncService("owner/repo","test").push("main","old",{"app.ts":"source"},"title",""))
    .rejects.toThrow("Branch changed");
  expect(mocks.getCommit).not.toHaveBeenCalled();
});

it("skips sandbox startup when there are no Vitest files", async () => {
  vi.stubGlobal("crossOriginIsolated",true);
  await expect(sandbox({},new AbortController().signal,vi.fn())).rejects.toThrow("Add a .test");
  expect(mocks.boot).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it.each([0,1])("streams logs and checks the test process exit code %i", async exit => {
  vi.stubGlobal("crossOriginIsolated",true);
  const teardown = vi.fn();
  const log = vi.fn();
  mocks.boot.mockResolvedValue({
    teardown,
    fs: {
      writeFile: vi.fn(),
      readFile: async () => JSON.stringify({numTotalTests:1,numPassedTests:1,numFailedTests:0,success:true,
        testResults:[{name:"/app/a.test.ts",assertionResults:[{fullName:"works",status:"passed"}]}]}),
    },
    spawn: async (cmd:string) => ({
      exit:Promise.resolve(cmd === "npm" ? 0 : exit),
      output:new ReadableStream({start(controller){controller.enqueue(cmd);controller.close();}}),
    }),
  });
  const report = await sandbox({"a.test.ts":"test"},new AbortController().signal,log);
  expect(report?.status).toBe(exit ? "failed" : "passed");
  expect(log.mock.calls.map(([chunk]) => chunk)).toEqual(["Installing sandbox dependencies...\n","npm","node"]);
  expect(teardown).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
