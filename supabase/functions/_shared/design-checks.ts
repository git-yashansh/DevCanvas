// Shared by browser proposals and background jobs. Reject broken references before saving.
export function checkDesign(target:"architecture"|"schema", value:any):string | undefined {
  const named = (s:unknown) => typeof s==="string" && s.trim().length>0;
  const unique = (items:any[],key:string) => Array.isArray(items) && items.length>0 &&
    items.every(i=>named(i?.[key])) && new Set(items.map(i=>i[key])).size===items.length;
  if (target==="architecture") {
    if (!unique(value?.services,"id") || !unique(value.services,"name"))
      return "Supply unique service IDs and names.";
    const ids = new Set(value.services.map((s:any)=>s.id));
    if (!Array.isArray(value.connections) || value.connections.some((c:any)=>!ids.has(c?.from)||!ids.has(c?.to)||c.from===c.to))
      return "Each connection must reference two distinct service IDs.";
    if (!Array.isArray(value.dataFlows) || value.dataFlows.some((f:any)=>!Array.isArray(f?.steps)||f.steps.some((id:any)=>!ids.has(id))))
      return "Use existing service IDs in all data flow steps.";
    if (!Array.isArray(value.estimatedCost?.breakdown) || !Number.isFinite(value.estimatedCost.monthly) ||
      !["security","scaling","reliability"].every(k=>Array.isArray(value.considerations?.[k])))
      return "Include cost estimates and all three considerations arrays.";
    return;
  }
  if (!unique(value?.tables,"id") || !unique(value.tables,"name") ||
      value.tables.some((t:any)=>!unique(t.columns,"name") || !t.columns.some((c:any)=>c.primaryKey===true)))
    return "Supply unique table IDs, names, distinct column names and a primary key per table.";
  const has = (id:string,column:string)=>value.tables.some((t:any)=>(t.id===id||t.name===id) && t.columns.some((c:any)=>c.name===column));
  if (!Array.isArray(value.relations) || value.relations.some((r:any)=>!has(r?.from,r?.fromColumn)||!has(r?.to,r?.toColumn)))
    return "Every foreign key must reference existing tables and columns.";
  if (!Array.isArray(value.indexes) || value.indexes.some((i:any)=>!Array.isArray(i?.columns)||!i.columns.length||i.columns.some((c:string)=>!has(i.table,c))))
    return "Every index must reference defined columns on its table.";
  if (!named(value.sql) || !/\bcreate\s+table\b/i.test(value.sql) ||
    /(?:^|;)\s*(?:drop|delete|truncate|insert|update)\b/i.test(value.sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g," ")))
    return "Return creation SQL without destructive statements or data changes.";
}
