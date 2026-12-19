import { validPath, type Files } from "./files";

export type Entry = { path: string; sha: string };
export type Tree = { entries: Entry[]; excluded: string[]; leaves: Set<string> };
const encoder = new TextEncoder();

export function supported(path: string, size: number) {
  return validPath(path) && size <= 200000 && /\.(?:[cm]?[jt]sx?|json|md|css|html|sql|yml|yaml|txt|py|example)$/.test(path);
}

// Git identifies blobs by the header (including byte length) plus raw content.
export async function blobId(text: string) {
  const bytes = encoder.encode(text);
  const header = encoder.encode("blob " + bytes.length + "\0");
  const input = new Uint8Array(header.length + bytes.length);
  input.set(header);
  input.set(bytes, header.length);
  const digest = await crypto.subtle.digest("SHA-1", input);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export async function compareFiles(files: Files, tree: Tree, base: Entry[], accepted: Files = {}) {
  const previous = new Map(base.map(e => [e.path, e.sha]));
  const remote = new Map(tree.entries.map(e => [e.path, e.sha]));
  const excluded = new Set(tree.excluded);
  const paths = [...new Set([...Object.keys(files), ...remote.keys()])].sort();
  return Promise.all(paths.map(async path => {
    const local = Object.hasOwn(files, path) ? files[path] : undefined;
    const before = Object.hasOwn(accepted, path) ? accepted[path] || undefined : previous.get(path);
    const sha = remote.get(path);
    const blocked = excluded.has(path) || path.split("/").slice(1).some((_, i) =>
      tree.leaves.has(path.split("/").slice(0, i + 1).join("/")));
    const ours = local === undefined || blocked || !supported(path, encoder.encode(local).length)
      ? undefined : await blobId(local);
    // A workspace may contain just a subset of a repository. Missing drafts never delete remote files.
    const status = blocked || (local !== undefined && !ours) ? "Excluded"
      : local === undefined ? (before === sha ? "Remote only" : "Incoming")
      : ours === sha ? "Synced"
      : before === sha ? (sha ? "Modified" : "New")
      : ours === before ? (sha ? "Incoming" : "Deleted remotely")
      : "Conflict";
    return { path, sha, status };
  }));
}
