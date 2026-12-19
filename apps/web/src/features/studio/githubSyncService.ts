import { Octokit } from "@octokit/rest";
import { environment, type Files } from "./files";
import { supported } from "./gitComparison";

export async function accountRepositories(token: string, page = 1) {
  if (!token) throw Error("Enter a GitHub token first.");
  const api = new Octokit({ auth: token, request: { timeout: 25000 } });
  const [user, repos] = await Promise.all([
    api.users.getAuthenticated(),
    api.repos.listForAuthenticatedUser({ sort: "updated", per_page: 100, page }),
  ]);
  return { login: user.data.login, names: repos.data.map(r => r.full_name), page, more: !!repos.headers.link?.includes('rel="next"') };
}

export function githubSyncService(repository: string, token: string) {
  if (!/^[\w-]+\/[\w.-]+$/.test(repository) || /^\.{1,2}$/.test(repository.split("/")[1])) throw Error("Use owner/repository.");
  const [owner, repo] = repository.split("/");
  const api = new Octokit({ auth: token || undefined, request: { timeout: 25000 } });
  const target = { owner, repo };
  async function head(branch: string) {
    return (await api.repos.getBranch({ ...target, branch })).data.commit.sha;
  }
  async function connect(branch: string) {
    const info = await api.repos.get(target);
    const active = branch || info.data.default_branch;
    return { repository, branch: active, base_sha: await head(active) };
  }
  async function tree(sha: string) {
    const { data } = await api.git.getTree({ ...target, tree_sha: sha, recursive: "1" });
    if (data.truncated) throw Error("Repository tree too large for a complete comparison.");
    const entries = data.tree.flatMap(file => file.type === "blob" && file.mode === "100644" && file.path &&
      supported(file.path, file.size ?? Infinity)
      ? [{ path: file.path, sha: file.sha! }] : []);
    const allowed = new Set(entries.map(entry => entry.path));
    const leaves = new Set(data.tree.flatMap(item => item.path && item.type !== "tree" ? [item.path] : []));
    return { entries, leaves, excluded: data.tree.flatMap(item => item.path && !allowed.has(item.path) ? [item.path] : []) };
  }
  async function blob(sha: string) {
    const { data } = await api.git.getBlob({ ...target, file_sha: sha });
    const bytes = Uint8Array.from(atob(data.content), ch => ch.charCodeAt(0));
    if (bytes.includes(0)) throw Error("Binary files cannot be reviewed.");
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  }
  async function branches() {
    return (await api.repos.listBranches({ ...target, per_page: 100 })).data.map(b => b.name);
  }
  async function history(branch: string) {
    const [commits, pulls] = await Promise.all([
      api.repos.listCommits({ ...target, sha: branch, per_page: 10 }),
      api.pulls.list({ ...target, base: branch, state: "all", sort: "updated", per_page: 30 }),
    ]);
    return {
      commits: commits.data.map(c => ({ url: c.html_url, title: c.commit.message.split("\n")[0], label: c.sha.slice(0, 7) })),
      pulls: pulls.data.filter(p => p.head.ref.startsWith("devcanvas/") && p.head.repo?.full_name.toLowerCase() === repository.toLowerCase())
        .map(p => ({ url: p.html_url, title: p.title, label: "#" + p.number + " · " + (p.merged_at ? "merged" : p.state) })),
    };
  }
  async function push(branch: string, base: string, files: Files, title: string, body: string) {
    if (!token || !title.trim() || !Object.keys(files).length) throw Error("Provide credentials, files and a commit message.");
    if (environment(files).warnings.length || Object.entries(files).some(([path, text]) =>
      !supported(path, new TextEncoder().encode(text).length) || text.includes("\0")))
      throw Error("Check the selection for sensitive or unsupported files.");
    if (await head(branch) !== base) throw Error("Branch changed. Refresh the comparison first.");
    const commit = (await api.git.getCommit({ ...target, commit_sha: base })).data;
    const tree = await api.git.createTree({ ...target, base_tree: commit.tree.sha,
      tree: Object.entries(files).map(([path, content]) => ({ path, content, mode: "100644", type: "blob" })),
    });
    if (tree.data.sha === commit.tree.sha) throw Error("No changes to publish.");
    const feature = "devcanvas/feat-" + base.slice(0, 12) + "-" + tree.data.sha.slice(0, 16);
    const change = await api.git.createCommit({ ...target, message: title, parents: [base], tree: tree.data.sha });
    try {
      await api.git.createRef({ ...target, ref: "refs/heads/" + feature, sha: change.data.sha });
    } catch (error) {
      if ((error as { status?: number }).status !== 422) throw error;
      // Recover a previous interrupted publish only if the entire reviewed tree still matches.
      const existing = (await api.git.getCommit({ ...target, commit_sha: await head(feature) })).data;
      if (existing.tree.sha !== tree.data.sha || existing.parents.length !== 1 || existing.parents[0].sha !== base)
        throw Error("Feature branch changed. Review it on GitHub.");
      const open = await api.pulls.list({ ...target, head: owner + ":" + feature, base: branch, state: "open" });
      if (open.data.length) return open.data[0].html_url;
    }
    if (await head(branch) !== base) throw Error("Branch changed during publishing. Refresh before opening a PR. Saved branch " + feature);
    try {
      return (await api.pulls.create({ ...target, head: feature, base: branch, title, body })).data.html_url;
    } catch {
      throw Error("Branch " + feature + " was created. Open a pull request for it in GitHub.");
    }
  }
  async function create() {
    if (!token || (await api.users.getAuthenticated()).data.login.toLowerCase() !== owner.toLowerCase())
      throw Error("Choose your personal GitHub account.");
    await api.repos.createForAuthenticatedUser({ name: repo, private: true, auto_init: true });
    return connect("");
  }
  return { connect, head, tree, blob, push, create, branches, history };
}
