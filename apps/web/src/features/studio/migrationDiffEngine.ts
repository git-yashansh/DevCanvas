import type { DatabaseSchema, SchemaColumn, SchemaTable } from "@/lib/types/database-schema";

export function destructiveWarnings(sql: string) {
  // Preserve quoted identifiers and collapse SQL comments between keywords.
  const normalized = sql.replace(/\/\*[\s\S]*?\*\/|--[^\n]*/g, " ").replace(/\s+/g, " ");
  const rules: [RegExp, string][] = [
    [/\bdrop (?:table|schema|database)\b/i, "Drops a table or schema"],
    [/\balter table\b[^;]*\bdrop (?!constraint\b)/i, "Removes a column"],
    [/\balter table\b[^;]*\balter\b[^;]*\btype\b/i, "Changes a column type"],
    [/\btruncate\b|\bdelete from\b/i, "Removes rows"],
    [/\b(?:cascade|execute|do)\b/i, "Requires manual review of dependent or dynamic SQL"],
    [/\bset not null\b/i, "Existing null values may prevent this change"],
  ];
  return rules.filter(([pattern]) => pattern.test(normalized)).map(([, warning]) => warning);
}

function quote(name: string) {
  if (!name || name.includes("\0") || new TextEncoder().encode(name).length > 63) throw Error("Invalid PostgreSQL identifier");
  return '"' + name.replaceAll('"','""') + '"';
}
function type(column: SchemaColumn) {
  const value = column.type.trim().toLowerCase();
  if (!/^(?:uuid|text|int[248]?|integer|bigint|smallint|bigserial|serial|boolean|bool|jsonb?|date|time|timestamp(?:tz| with time zone| without time zone)?|real|double precision|bytea|(?:varchar|character varying|char|numeric|decimal)(?:\(\d+(?:,\s*\d+)?\))?)(?:\[\])?$/.test(value))
    throw Error("Review unsupported column type: " + value);
  return value;
}
function defaultValue(column: SchemaColumn) {
  const value = column.defaultValue?.trim();
  if (!value) return "";
  if (!/^(?:true|false|null|now\(\)|current_timestamp|current_date|gen_random_uuid\(\)|uuid_generate_v4\(\)|-?\d+(?:\.\d+)?|'(?:[^']|'')*')$/i.test(value))
    throw Error("Review the default for " + column.name + " before generating SQL.");
  return " DEFAULT " + value;
}
function definition(c: SchemaColumn) {
  return quote(c.name) + " " + type(c) + defaultValue(c) + (c.nullable ? "" : " NOT NULL") + (c.unique ? " UNIQUE" : "");
}
function byName<T extends {name: string}>(items: T[]) {
  const map = new Map(items.map(item => [item.name,item]));
  if (map.size !== items.length) throw Error("Duplicate table or column name.");
  return map;
}
function references(schema: DatabaseSchema) {
  const name = (id: string) => quote(schema.tables.find(t => t.id === id || t.name === id)?.name ?? id);
  return (schema.relations ?? []).map(r => {
    if (r.type === "many-to-many") throw Error("Model many-to-many relationships with a join table first.");
    const key = quote("dc_" + r.fromColumn + "_" + r.toColumn + "_fk");
    return {
      add: "ALTER TABLE " + name(r.from) + " ADD CONSTRAINT " + key + " FOREIGN KEY (" + quote(r.fromColumn) + ") REFERENCES " + name(r.to) + " (" + quote(r.toColumn) + ");",
      drop: "ALTER TABLE " + name(r.from) + " DROP CONSTRAINT " + key + ";",
    };
  });
}
function indexes(schema: DatabaseSchema) {
  return (schema.indexes ?? []).map(idx => {
    const name = quote("dc_" + idx.table + "_" + idx.columns.join("_") + "_" + idx.type);
    return {
      add: "CREATE " + (idx.type === "unique" ? "UNIQUE " : "") + "INDEX " + name + " ON " + quote(idx.table)
        + (idx.type === "gin" ? " USING gin" : "") + " (" + idx.columns.map(quote).join(", ") + ");",
      drop: "DROP INDEX " + name + ";",
    };
  });
}
function changes(from: DatabaseSchema, to: DatabaseSchema) {
  const previous = byName(from.tables);
  const next = byName(to.tables);
  const lines: string[] = [];
  const before = [...references(from), ...indexes(from)];
  const after = [...indexes(to), ...references(to)];
  for (const old of before) if (!after.some(item => item.add === old.add)) lines.push(old.drop);
  for (const name of previous.keys()) if (!next.has(name)) lines.push("DROP TABLE " + quote(name) + ";");
  for (const [name, table] of next) {
    const old = previous.get(name);
    const columns = byName(table.columns);
    const primary = (t: SchemaTable) => t.columns.filter(c => c.primaryKey).map(c => quote(c.name)).join(", ");
    if (!old) {
      const fields = table.columns.map(definition);
      if (primary(table)) fields.push("PRIMARY KEY (" + primary(table) + ")");
      lines.push("CREATE TABLE " + quote(name) + " (\n  " + fields.join(",\n  ") + "\n);");
      continue;
    }
    if (primary(old) !== primary(table)) throw Error("Primary key changes require a manual migration.");
    const prefix = "ALTER TABLE " + quote(name);
    const prior = byName(old.columns);
    for (const key of prior.keys()) if (!columns.has(key)) lines.push(prefix + " DROP COLUMN " + quote(key) + ";");
    for (const [key, col] of columns) {
      const existing = prior.get(key);
      if (!existing) { lines.push(prefix + " ADD COLUMN " + definition(col) + ";"); continue; }
      if (!!col.unique !== !!existing.unique) throw Error("Unique constraint changes require a manual migration.");
      const alter = prefix + " ALTER COLUMN " + quote(key);
      if (type(existing) !== type(col)) lines.push(alter + " TYPE " + type(col) + ";");
      if (existing.nullable !== col.nullable) lines.push(alter + (col.nullable ? " DROP" : " SET") + " NOT NULL;");
      if (defaultValue(existing) !== defaultValue(col)) lines.push(alter + (defaultValue(col) ? " SET" + defaultValue(col) : " DROP DEFAULT") + ";");
    }
  }
  for (const item of after) if (!before.some(old => old.add === item.add)) lines.push(item.add);
  return lines.join("\n");
}
export function migrationDiff(previous: DatabaseSchema | undefined, schema: DatabaseSchema) {
  const base = previous ?? { ...schema, tables: [], indexes: [], relations: [] };
  const up = changes(base, schema);
  const down = changes(schema, base);
  return { up, down, warnings: destructiveWarnings(up), rollbackWarnings: destructiveWarnings(down) };
}
