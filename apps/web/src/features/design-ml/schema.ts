import type { DatabaseSchema, SchemaColumn } from "@/lib/types/database-schema";
import { modules, type LocalDesign } from "./modules";

// Rebuild SQL after manual edits using only known scalar types and quoted identifiers.
export function renderSql(schema:DatabaseSchema, dialect:LocalDesign["dialect"]) {
  const mark = dialect === "mysql" ? "`" : '"';
  function quote(name:string) {
    if (!name || name.includes("\0") || new TextEncoder().encode(name).length > 63) throw Error("Choose a shorter SQL identifier.");
    return mark + name.replaceAll(mark,mark+mark) + mark;
  }
  const tableName = (id:string) => quote(schema.tables.find(t=>t.id===id || t.name===id)?.name ?? id);
  function field(c:SchemaColumn) {
    const type = c.type.trim().toUpperCase();
    if (!/^(?:TEXT|INTEGER|INT|BIGINT|BOOLEAN|DATE|TIMESTAMP|REAL|VARCHAR\(\d{1,4}\)|DECIMAL\(\d+,\d+\))$/.test(type))
      throw Error("Unsupported local SQL type for " + c.name);
    const value = c.defaultValue?.trim();
    if (value && !/^(?:CURRENT_TIMESTAMP|TRUE|FALSE|-?\d+|'(?:[^']|'')*')$/i.test(value))
      throw Error("Review the default for " + c.name);
    return quote(c.name) + " " + type + (c.nullable ? "" : " NOT NULL") + (c.unique ? " UNIQUE" : "") +
      (value ? " DEFAULT " + value : "");
  }
  const statements = schema.tables.map(t => {
    const fields = t.columns.map(field);
    const primary = t.columns.filter(c=>c.primaryKey).map(c=>quote(c.name));
    if (primary.length) fields.push("PRIMARY KEY ("+primary.join(", ")+")");
    for (const r of schema.relations.filter(r=>r.from===t.id || r.from===t.name)) {
      if (r.type==="many-to-many") throw Error("Add a join table for many-to-many relationships.");
      fields.push("FOREIGN KEY ("+quote(r.fromColumn)+") REFERENCES "+tableName(r.to)+" ("+quote(r.toColumn)+")");
    }
    return "CREATE TABLE "+quote(t.name)+" (\n  "+fields.join(",\n  ")+"\n);";
  });
  for (const idx of schema.indexes) {
    if (idx.type==="gin") throw Error("GIN indexes require a separate PostgreSQL migration.");
    statements.push("CREATE "+(idx.type==="unique"?"UNIQUE ":"")+"INDEX "+quote("idx_"+idx.table+"_"+idx.columns.join("_"))+
      " ON "+tableName(idx.table)+" ("+idx.columns.map(quote).join(", ")+");");
  }
  return statements.join("\n\n");
}

export function buildSchema(plan:LocalDesign):DatabaseSchema {
  const {modules:enabled,dialect} = plan;
  const schema:DatabaseSchema = {
    localDesign:plan, summary:"Local model draft for "+enabled.map(k=>modules[k][0]).join(", ")+". IDs are supplied by the application.",
    tables:[],relations:[],indexes:[],sql:"",
    considerations:{
      normalization:["Use foreign keys for shared records and join tables for memberships."],
      indexing:["Foreign keys are indexed. Check query plans before adding composite indexes."],
      scaling:["Review expected growth and retention for each table before deployment."]
    }
  };
  // Field markers encode integer, timestamp, long text, unique and foreign keys.
  function add(definition:string,description:string) {
    const [id,raw] = definition.split(":");
    const fields = raw.split(",");
    if (enabled.includes("teams") && !["users","workspaces","memberships"].includes(id)) fields.unshift("workspace_id>workspaces");
    if (id==="stock_items" && enabled.includes("commerce")) fields.push("product_id>products");
    if (id==="invoices" && enabled.includes("commerce")) fields.push("order_id>orders");
    const columns = ["id",...fields,"created_at@"].map((spec):SchemaColumn=>{
      const unique = spec.endsWith("!");
      const [name,target] = spec.replace(/[#!@*]$/,"").split(">");
      const type = name==="id" || target ? "varchar(36)" : spec.endsWith("#") ? "integer" :
        spec.endsWith("@") ? "timestamp" : spec.endsWith("*") ? "text" : "varchar(191)";
      if (target) {
        schema.relations.push({from:id,to:target,fromColumn:name,toColumn:"id",type:unique?"one-to-one":"one-to-many"});
        if (!unique) schema.indexes.push({table:id,columns:[name],type:"btree"});
      }
      return {name,type,primaryKey:name==="id",unique,nullable:false,defaultValue:name==="created_at"?"CURRENT_TIMESTAMP":null,
        description:target?"References "+target+".id":name.replaceAll("_"," ")};
    });
    schema.tables.push({id,name:id,description,columns});
  }
  add("users:email!,display_name","User identities and display names.");
  for (const key of new Set(["teams","commerce",...enabled] as const)) {
    if (!enabled.includes(key)) continue;
    for (const def of modules[key][2].split(";")) add(def,modules[key][1]);
  }
  for (const [table,...columns] of [
    ["memberships","workspace_id","user_id"],["participants","conversation_id","user_id"],
    ["enrollments","course_id","student_id"],["lesson_progress","lesson_id","student_id"],
    ["stock_items","warehouse_id","sku"],["asset_versions","asset_id","version_number"],
    ["time_slots","resource_id","starts_at"],["reactions","post_id","user_id","kind"]
  ]) if (schema.tables.some(t=>t.id===table)) schema.indexes.push({table,columns,type:"unique"});
  if (enabled.includes("teams")) schema.considerations.normalization.push("Check membership and enforce consistent workspace IDs on writes. Add tenant policies before deployment.");
  schema.sql = renderSql(schema,dialect);
  return schema;
}
