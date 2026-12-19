export type Files = Record<string, string>;
export function validPath(path: string) {
  return path.length <= 220 && !path.split("/").some(part =>
    !/^[a-z0-9_.@-]+$/i.test(part) || /^(?:\.{1,2}|\.git|node_modules|__proto__|constructor|prototype|\.npmrc|\.github|.*\.(?:key|pem))$/i.test(part)
    || (/^\.env/i.test(part) && part !== ".env.example"));
}

export function diffFiles(base: Files, local: Files, remote: Files) {
  const paths = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)]);
  return [...paths].sort().flatMap(path => {
    const ours = Object.hasOwn(local, path) ? local[path] : undefined;
    const theirs = Object.hasOwn(remote, path) ? remote[path] : undefined;
    const before = Object.hasOwn(base, path) ? base[path] : undefined;
    if (ours === theirs) return [];
    return [{ path, ours, theirs, status: ours === before ? "behind" : theirs === before ? "ahead" : "conflict" }];
  });
}

export function environment(files: Files) {
  const keys = new Set<string>();
  const warnings: string[] = [];
  for (const [path, text] of Object.entries(files)) {
    if (path.endsWith(".env.example") && /^\s*\w+\s*=[^\r\n]+/m.test(text)) { warnings.push(path); continue; }
    for (const match of text.matchAll(/(?:process|import\.meta)\.env(?:\.([\w]+)|\[['"]([\w]+)['"]\])/g)) {
      keys.add(match[1] || match[2]);
    }
    if (/(?:api[_-]?key|password|secret|token)["']?\s*[:=]\s*["'][^"']{6,}["']|-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[\w]{25,}/i.test(text)) warnings.push(path);
  }
  return { template: [...keys].sort().map(key => key + "=").join("\n"), warnings };
}

export function download(name: string, content: string | Blob) {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content]) : content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function dependencies(files: Files) {
  const imports = new Set<string>();
  for (const [path, text] of Object.entries(files)) {
    if (!/\.[jt]sx?$/.test(path)) continue;
    for (const match of text.matchAll(/(?:from\s+|import\s*\(?|require\()['"]([^'"]+)['"]/g)) {
      const name = match[1];
      if (!/^[.@/]|^node:/.test(name) || name.startsWith("@")) {
        imports.add(name.split("/").slice(0, name.startsWith("@") ? 2 : 1).join("/"));
      }
    }
  }
  try {
    const pkg = JSON.parse(files["package.json"] || "{}");
    return [...imports].filter(name => !(name in (pkg.dependencies ?? {})) && !(name in (pkg.devDependencies ?? {})));
  } catch { return ["Invalid package.json"]; }
}
