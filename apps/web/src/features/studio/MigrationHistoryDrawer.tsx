import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { migrationDiff } from "./migrationDiffEngine";
import { download, type Files } from "./files";
import type { DatabaseSchema } from "@/lib/types/database-schema";

export interface Migration {
  schema: DatabaseSchema;
  version: number;
  up: string;
  down: string;
  warnings: string[];
}

export function MigrationHistoryDrawer({ id, schema, files, save }: {
  id: string; schema?: DatabaseSchema; files: Files;
  save: (label: string, files: Files, migration: Migration) => Promise<boolean>;
}) {
  const history = useQuery({
    queryKey: ["studio-migrations",id],
    queryFn: async () => {
      const { data,error } = await supabase.from("project_migrations").select("*")
        .eq("project_id",id).order("version_number",{ascending:false});
      if (error) throw error;
      return data;
    },
  });
  if (!history.data) return <button onClick={() => history.refetch()}>{history.isError ? "Retry migration history" : "Loading..."}</button>;
  const latest = history.data[0];
  const version = (latest?.version_number ?? 0) + 1;
  function proposed() {
    if (!schema?.tables?.length) return <p>Save a schema in Database Designer first.</p>;
    const target = schema;
    try {
      const { up, down, warnings, rollbackWarnings } = migrationDiff(latest?.target_schema, target);
      if (!up) return <p>No changes to the last recorded schema.</p>;
      async function record() {
        if ((warnings.length || rollbackWarnings.length) && !confirm("I understand this may cause data loss. Record both scripts?")) return;
        const timestamp = new Date().toISOString().replace(/\D/g,"").slice(0,14);
        const name = timestamp + "_schema_v" + version + ".sql";
        const updated = { ...files, ["supabase/migrations/" + name]: up, ["rollback/" + name]: down };
        if (await save("Schema v" + version, updated, { version, schema: target, up, down, warnings })) await history.refetch();
      }
      return <>
        <h3>Forward SQL</h3>
        <p className="warn">{warnings.join(" / ")}</p>
        <pre>{up}</pre>
        <h3>Rollback SQL</h3>
        <p className="warn">{rollbackWarnings.join(" / ")}</p>
        <pre>{down}</pre>
        <button className="primary" onClick={record}>Save migration and checkpoint</button>
      </>;
    } catch (e) { return <p role="alert">{e instanceof Error ? e.message : "Unsupported schema"}</p>; }
  }
  return <div className="studio-panel">
    <h2>Schema migrations</h2>
    <p>Comparing Database Designer with {latest ? "recorded schema v" + latest.version_number : "an empty schema"}. Review scripts against staging before use. Rollback cannot recover deleted data.</p>
    <a href={"/app/database?projectId=" + id}>Open Database Designer</a>
    {proposed()}
    <h3>Version history</h3>
    {history.data.map(item => <details key={item.version_number}>
      <summary>Schema v{item.version_number} · Checkpoint {item.revision} · {new Date(item.created_at).toLocaleDateString()}</summary>
      {["up","down"].map(direction => <button key={direction} onClick={() => {
        if (confirm("I understand this may cause data loss. Export this script?"))
          download("v" + item.version_number + "." + direction + ".sql", item[direction + "_sql"]);
      }}>Export {direction}</button>)}
    </details>)}
  </div>;
}
