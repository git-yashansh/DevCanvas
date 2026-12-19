export const isolatedAvailable = import.meta.env.VITE_ISOLATED_RUNNER === "true";
export const choices = {
  dialect: ["postgresql","mysql","sqlite"],
  api: ["yaml","json"],
  architecture: ["Auto","Modular monolith","Microservices","Serverless"],
  deployment: ["Auto","AWS","Vercel","Supabase","Docker Compose"],
  font: ["14","12","13","15","16","18"],
  indent: ["2","4","8"],
  timeout: ["120","60","180","300"],
  preview: ["10","5","15"],
  runner: ["browser","isolated"],
} as const;

export const defaults = {
  dialect: "postgresql", api: "yaml", architecture: "Auto", deployment: "Auto",
  font: "14", indent: "2", wrap: false, numbers: true,
  timeout: "120", preview: "10", coverage: false, follow: true, storeLogs: true,
  runner: isolatedAvailable ? "isolated" : "browser",
};
export type Preferences = typeof defaults;
export const preferenceKey = (id: string) => "devcanvas:preferences:v1:" + id;

export function readPreferences(id?: string): Preferences {
  const result = { ...defaults };
  if (!id) return result;
  try {
    const saved = localStorage.getItem(preferenceKey(id));
    if (!saved) {
      const legacy = (key: string) => localStorage.getItem("devcanvas_" + key);
      const db = legacy("db_dialect");
      if (db === "mysql" || db === "sqlite") result.dialect = db;
      const arch = legacy("arch_style");
      if (arch) result.architecture = arch === "monolith" ? "Modular monolith" :
        choices.architecture.find(a => a.toLowerCase() === arch) ?? "Auto";
      const deploy = legacy("deploy_target");
      if (deploy) result.deployment = deploy === "docker" ? "Docker Compose" :
        choices.deployment.find(a => a.toLowerCase() === deploy) ?? "Auto";
      return result;
    }
    const data = JSON.parse(saved);
    for (const k of Object.keys(choices) as Array<keyof typeof choices>) {
      if ((choices[k] as readonly string[]).includes(data[k])) result[k] = data[k];
    }
    for (const k of ["wrap","numbers","coverage","follow","storeLogs"] as const) {
      if (typeof data[k] === "boolean") result[k] = data[k];
    }
  } catch { return { ...defaults }; }
  return result;
}

export function architecturePrompt(input: string, prefs: Preferences) {
  const hints = [prefs.architecture !== "Auto" && "Architecture: " + prefs.architecture,
    prefs.deployment !== "Auto" && "Deployment: " + prefs.deployment].filter(Boolean);
  return hints.length ? input + "\nDefaults only where requirements leave a choice: " + hints.join(". ") : input;
}
