type Entry = { type:string; path:string; size?:number };

const rules: [string,RegExp,string][] = [
  ["Documentation", /(^|\/)readme(?:\.\w+)?$/i, "Document setup, configuration and a minimal usage example."],
  ["Test files", /(?:^|\/)(?:test_[^/]+\.py|[^/]+_test\.(?:go|py|rs)|[^/]+Test\.(?:java|kt)|[^/]+\.(?:test|spec)\.[cm]?[jt]sx?|tests?\/[^/]+\.(?:py|rb|php|[jt]sx?))$/, "Check custom test conventions and document the test command."],
  ["CI configuration", /(?:^|\/)(?:\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|Jenkinsfile|\.circleci\/config\.yml|azure-pipelines\.yml)$/, "Confirm where builds and tests run before merging."],
  ["Package manifests", /(?:^|\/)(?:package\.json|pyproject\.toml|requirements[^/]*\.txt|Cargo\.toml|go\.mod|pom\.xml|composer\.json|Gemfile|build\.gradle(?:\.kts)?|[^/]+\.csproj)$/, "Check how dependencies are declared."],
  ["Lockfiles", /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|composer\.lock|Gemfile\.lock|go\.sum)$/, "Check whether your package manager supports reproducible installs."],
  ["Containers", /(?:^|\/)(?:Dockerfile(?:\..*)?|(?:docker-)?compose\.ya?ml)$/i, "Document the deployment target and build process."],
  ["License files", /(?:^|\/)(?:license|licence|copying)(?:\.\w+)?$/i, "Confirm usage terms with the project owner."],
  ["Contribution guide", /(?:^|\/)contributing(?:\.\w+)?$/i, "Document review expectations and local checks."],
];

export function inventory(tree:Entry[], partial:boolean) {
  const files = tree.filter(x=>x.type==="blob");
  const paths = files.map(x=>x.path);
  const groups = new Map<string,number>();
  for(const path of paths) {
    const folder = path.includes("/") ? path.split("/")[0]+"/" : "(root)";
    groups.set(folder,(groups.get(folder) ?? 0)+1);
  }
  const checks = rules.map(([label,re,hint])=>{
    const matches=paths.filter(p=>re.test(p));
    return {label,hint,count:matches.length,examples:matches.slice(0,8)};
  });
  const folders = [...groups].sort((a,b)=>b[1]-a[1]).slice(0,15);
  const priority = paths.filter(p=>/^(?:[^/]+|(?:src|lib|app|cmd)\/(?:index|main|app|server|router)\.\w+)$/i.test(p));
  const sample = [...new Set([...checks.flatMap(c=>c.examples),...priority.slice(0,40),
    ...folders.flatMap(([dir])=>paths.filter(p=>p.startsWith(dir)).slice(0,4)),...paths])].slice(0,200);
  return { count:files.length,partial,folders,checks,sample };
}

export function packageDetails(pkg:Record<string,unknown> | null) {
  function strings(value:unknown) {
    if(!value || typeof value!=="object" || Array.isArray(value)) return [];
    return Object.entries(value).flatMap(([name,v])=>typeof v==="string"?[[name,v.slice(0,160)]]:[]);
  }
  const dependencies = strings(pkg?.dependencies);
  const development = strings(pkg?.devDependencies);
  return pkg ? {dependencies:dependencies.slice(0,100),development:development.slice(0,100),
    runtimeCount:dependencies.length,devCount:development.length,scripts:strings(pkg.scripts).map(([name])=>name).slice(0,60)} : null;
}
