import {migrationDiff} from "@/features/studio/migrationDiffEngine";
import {renderSql} from "@/features/design-ml/schema";
export type Kind="architecture"|"database_schema"|"api_spec";
export const groups={
  architecture:{services:"Service",connections:"Connection"},
  database_schema:{tables:"Table",relations:"Relationship",indexes:"Index"},
  api_spec:{endpoints:"Route"}
};
export function emptyDesign(kind:Kind){
  return {
    architecture:{summary:"",services:[],connections:[],dataFlows:[],considerations:{scaling:[],security:[],reliability:[]},estimatedCost:{monthly:0,breakdown:[]}},
    database_schema:{summary:"",tables:[],relations:[],indexes:[],considerations:{normalization:[],indexing:[],scaling:[]},sql:""},
    api_spec:{title:"Project API",version:"1.0.0",baseUrl:"",summary:"",endpoints:[],schemas:[],authentication:{type:"",description:""},considerations:{security:[],versioning:[],performance:[]}}
  }[kind];
}
export function newItem(group:string):any{
  const id="item_"+crypto.randomUUID().replaceAll("-","");
  const col={name:"",type:"text",primaryKey:false,nullable:true,unique:false,description:"",defaultValue:null};
  return ({
    services:{id,name:"",type:"api",description:"",technology:"",scaling:""},
    connections:{from:"",to:"",label:"",type:"sync"},
    columns:col,
    tables:{id,name:"",description:"",columns:[{...col,name:"id",type:"uuid",primaryKey:true,nullable:false}]},
    relations:{from:"",to:"",fromColumn:"",toColumn:"",type:"one-to-many"},
    indexes:{table:"",columns:[],type:"btree"},
    endpoints:{id,path:"/",method:"GET",summary:"",description:"",tags:["Custom"],auth:"none",pathParams:[],queryParams:[],requestBody:null,responses:[{status:200,description:"Success",schema:null}]}
  } as Record<string,unknown>)[group];
}
function unique(names:string[],label:string){
  if(names.some(n=>!n?.trim())||new Set(names).size!==names.length)throw Error("Provide distinct, non-empty "+label+".");
}
export function validate(kind:Kind,source:any){
  const data=structuredClone(source);
  if(kind==="architecture"){
    unique(data.services.map((s:any)=>s.name.trim()),"service names");
    const ids=data.services.map((s:any)=>s.id);
    unique(ids,"service IDs");
    for(const c of data.connections)if(!ids.includes(c.from)||!ids.includes(c.to)||c.from===c.to)throw Error("Choose two different services for each connection.");
  }else if(kind==="database_schema"){
    const table=(id:string)=>data.tables.find((t:any)=>t.id===id||t.name===id);
    unique(data.tables.map((t:any)=>t.name.trim()),"table names");
    if(!data.tables.length)throw Error("Keep at least one table.");
    for(const t of data.tables){
      unique(t.columns.map((c:any)=>c.name.trim()),"column names");
      if(!t.columns.length)throw Error("A table needs at least one column.");
      for(const c of t.columns)if(c.primaryKey)c.nullable=false;
    }
    const has=(id:string,col:string)=>table(id)?.columns.some((c:any)=>c.name===col);
    for(const r of data.relations)if(!has(r.from,r.fromColumn)||!has(r.to,r.toColumn))throw Error("Update relationships to use existing tables and columns.");
    for(const index of data.indexes)if(!index.columns.length||!index.columns.every((c:string)=>has(index.table,c)))throw Error("Update indexes to use existing columns.");
    data.sql=data.localDesign ? renderSql(data,data.localDesign.dialect) : migrationDiff(undefined,data).up;
  }else{
    unique(data.endpoints.map((e:any)=>e.method+" "+e.path.replace(/\{[^}]+\}/g,"{}")),"method and route combinations");
    for(const e of data.endpoints){
      if(!/^\/(?:[\w.~-]+|\{[\w-]+\}|\/)*$/.test(e.path)||e.path.includes("//"))throw Error("Use a path like /users/{id}, without a query string.");
      if(e.requestBody!==null && (!e.requestBody || typeof e.requestBody.contentType!=="string" || !e.requestBody.schema || typeof e.requestBody.schema!=="object"))throw Error("Request body must be null or include contentType and schema.");
      if(!Array.isArray(e.responses)||e.responses.some((r:any)=>!Number.isInteger(r?.status)||r.status<100||r.status>599||typeof r.description!=="string")||!Array.isArray(e.queryParams)||e.queryParams.some((p:any)=>!p?.name||!p.type))throw Error("Check JSON response status, description and query parameter names and types.");
      if(!e.summary.trim()||!e.tags.length||!Array.isArray(e.responses)||!e.responses.length||!Array.isArray(e.queryParams))throw Error("Each route needs a summary, tag and response.");
      const keys=Array.from(e.path.matchAll(/\{([\w-]+)\}/g),(m:any)=>m[1]);
      unique(keys,"path parameters");
      e.pathParams=keys.map(name=>e.pathParams?.find((p:any)=>p.name===name)??{name,type:"string",description:""});
    }
  }
  return data;
}
