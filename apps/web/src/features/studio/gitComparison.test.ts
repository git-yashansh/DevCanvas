import { expect, it, vi } from "vitest";
import { blobId, compareFiles } from "./gitComparison";
import { githubSyncService } from "./githubSyncService";

const api = vi.hoisted(() => ({
  repos: { getBranch: vi.fn() },
  git: { getCommit: vi.fn(), createTree: vi.fn(), createCommit: vi.fn(), createRef: vi.fn() },
  pulls: { create: vi.fn(), list: vi.fn() },
}));
vi.mock("@octokit/rest", () => ({ Octokit: class {
  repos = api.repos;
  git = api.git;
  pulls = api.pulls;
} }));

it("matches Git blob identities and classifies both sides against the common base", async () => {
  expect(await blobId("")).toBe("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
  const old = await blobId("old");
  const next = await blobId("new");
  const entries = ["same.ts","edit.ts","conflict.ts","incoming.ts","remote.ts","pulled.ts"]
    .map(path => ({ path, sha: path === "edit.ts" ? old : next }));
  const base = [...entries, { path: "removed.ts", sha: old }].map(e => ({ ...e, sha: old }));
  const rows = await compareFiles({
    "same.ts":"new","edit.ts":"mine","conflict.ts":"mine","incoming.ts":"old","removed.ts":"old",
    "new.ts":"", "pulled.ts":"edited", "link/app.ts":"unsafe", ".env":"private", "folder.ts":"bad"
  }, { entries, excluded:["folder.ts"], leaves:new Set(["link"]) }, base, {"pulled.ts":next});
  expect(Object.fromEntries(rows.map(r => [r.path,r.status]))).toEqual({
    "same.ts":"Synced","edit.ts":"Modified","conflict.ts":"Conflict","incoming.ts":"Incoming",
    "removed.ts":"Deleted remotely","new.ts":"New","remote.ts":"Incoming","pulled.ts":"Modified",
    "link/app.ts":"Excluded",".env":"Excluded","folder.ts":"Excluded"
  });
});

it("rejects sensitive files before making GitHub requests", async () => {
  await expect(githubSyncService("org/app","token").push("main","base",{".env":"secret"},"title",""))
    .rejects.toThrow("sensitive");
  expect(api.repos.getBranch).not.toHaveBeenCalled();
});

it("publishes only reviewed content and recovers the existing PR on retry", async () => {
  api.repos.getBranch.mockImplementation(({ branch }) => ({ data:{ commit:{ sha:branch === "main" ? "base" : "feature" } } }));
  api.git.getCommit.mockImplementation(({ commit_sha }) => ({ data:{
    tree:{ sha:commit_sha === "base" ? "original" : "changed" }, parents:[{sha:"base"}]
  } }));
  api.git.createTree.mockResolvedValue({data:{sha:"changed"}});
  api.git.createCommit.mockResolvedValue({data:{sha:"feature"}});
  api.git.createRef.mockResolvedValueOnce({}).mockRejectedValueOnce({status:422});
  api.pulls.create.mockResolvedValue({data:{html_url:"pr"}});
  api.pulls.list.mockResolvedValue({data:[{html_url:"pr"}]});
  const publish = () => githubSyncService("org/app","token").push("main","base",{"one.ts":"edit"},"title","details");
  expect(await publish()).toBe("pr");
  expect(await publish()).toBe("pr");
  expect(api.git.createTree).toHaveBeenCalledWith(expect.objectContaining({
    base_tree:"original",tree:[{path:"one.ts",content:"edit",mode:"100644",type:"blob"}]
  }));
  expect(api.pulls.create).toHaveBeenCalledTimes(1);
  expect(api.pulls.create).toHaveBeenCalledWith(expect.objectContaining({base:"main",head:"devcanvas/feat-base-changed"}));
});

it("stops before opening the PR if the target moves during publishing", async () => {
  vi.resetAllMocks();
  api.repos.getBranch.mockResolvedValueOnce({data:{commit:{sha:"base"}}})
    .mockResolvedValueOnce({data:{commit:{sha:"moved"}}});
  api.git.getCommit.mockResolvedValue({data:{tree:{sha:"original"}}});
  api.git.createTree.mockResolvedValue({data:{sha:"changed"}});
  api.git.createCommit.mockResolvedValue({data:{sha:"feature"}});
  await expect(githubSyncService("org/app","token").push("main","base",{"app.ts":"edit"},"title",""))
    .rejects.toThrow("Branch changed during publishing");
  expect(api.pulls.create).not.toHaveBeenCalled();
});
