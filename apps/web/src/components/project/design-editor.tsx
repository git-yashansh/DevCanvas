import {useRef,useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {supabase} from "@/lib/supabase";
import {projectKeys} from "@/lib/queries/projects";
import {emptyDesign,groups,newItem,validate,type Kind} from "./design-model";
import "./design.css";

export function DesignEditor({kind,value,projectId,onApply,focusId}:{kind:Kind;value:any;projectId?:string|null;onApply?:(v:any)=>void;focusId?:string}){
  const ref=useRef<HTMLDialogElement>(null);
  const client=useQueryClient();
  const [draft,set]=useState<any>();
  const [group,select]=useState("");
  const [index,pick]=useState(0);
  const [error,fail]=useState("");
  const [saving,wait]=useState(false);
  const list=draft?.[group]??[];
  const item=list[index];
  function change(fn:(d:any)=>void){const copy=structuredClone(draft);fn(copy);set(copy);fail("");}
  function field(key:string,label:string,options?:string[][],col?:number){
    const obj=col===undefined?item:item.columns[col];
    const val=Array.isArray(obj[key])?obj[key].join(","):obj[key]??"";
    function update(v:string){change(d=>{
      const row=d[group][index];
      const target=col===undefined?row:row.columns[col];
      const old=target[key];
      target[key]=Array.isArray(old)?v.split(",").map(x=>x.trim()):v;
      if(group==="tables"&&key==="name"){
        for(const r of d.relations)for(const side of ["from","to"]){
          if(col===undefined&&r[side]===old&&r[side]!==row.id)r[side]=v;
          if(col!==undefined&&[row.name,row.id].includes(r[side])&&r[side+"Column"]===old)r[side+"Column"]=v;
        }
        for(const idx of d.indexes){
          if(col===undefined&&idx.table===old)idx.table=v;
          if(col!==undefined&&idx.table===row.name)idx.columns=idx.columns.map((x:string)=>x===old?v:x);
        }
      }
    });}
    return <label>{label}{options?<select value={val} onChange={e=>update(e.target.value)}><option value="" disabled>Choose</option>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>:<input value={val} onChange={e=>update(e.target.value)}/>}</label>;
  }
  const opts=(s:string)=>s.split(" ").map(x=>[x,x]);
  const services=draft?.services?.map((s:any)=>[s.id,s.name]);
  const tables=draft?.tables?.map((t:any)=>[t.id,t.name]);
  const columns=(id:string)=>draft?.tables?.find((t:any)=>t.id===id)?.columns.map((c:any)=>[c.name,c.name])??[];
  const label=(groups[kind] as Record<string,string>)[group];
  async function apply(){
    wait(true);
    try{
      const result=validate(kind,draft);
      if(projectId){
        const {error}=await supabase.from("projects").update({[kind]:result}).eq("id",projectId).select("id").single();
        if(error)throw error;
        void client.invalidateQueries({queryKey:projectKeys.detail(projectId)});
        void client.invalidateQueries({queryKey:projectKeys.list()});
      }
      onApply?.(result);ref.current?.close();
    }catch(e){fail(e instanceof Error?e.message:"Unable to save these changes.");}
    finally{wait(false);}
  }
  return <>
    <button type="button" className="design-trigger" onClick={()=>{
      const d=structuredClone(value||emptyDesign(kind));
      const key=Object.keys(groups[kind])[0];
      for(const k of Object.keys(groups[kind]))d[k]??=[];
      if(kind==="database_schema")for(const r of d.relations)for(const side of ["from","to"]){
        r[side]=d.tables.find((t:any)=>t.id===r[side]||t.name===r[side])?.id??r[side];
      }
      if(!value && !d[key].length)d[key].push(newItem(key));
      select(key);pick(Math.max(0,d[key].findIndex((r:any)=>r.id===focusId)));set(d);fail("");
      ref.current?.showModal();
    }}>{focusId?"Edit selected":kind==="architecture"?"Edit architecture":kind==="database_schema"?"Edit database":"Edit API routes"}</button>
    <dialog ref={ref} className="design-dialog" aria-label="Edit design" onCancel={e=>{if(saving)e.preventDefault();}}>
      {draft&&<fieldset disabled={saving}>
        <header><h2>{projectId?"Edit project design":"Edit local design"}</h2><button onClick={()=>ref.current?.close()}>Cancel</button></header>
        <p>{projectId?"Save replaces this project artifact.":"Apply updates this page only. Export to keep your changes."} {kind==="database_schema"?"SQL is rebuilt from the diagram. No database changes are executed.":"Review related specifications after editing."}</p>
        <div className="design-bar">{Object.entries(groups[kind]).map(([key,name])=><button className={group===key?"design-primary":""} key={key} onClick={()=>{select(key);pick(0);}}>{name} ({draft[key].length})</button>)}</div>
        <label>Selected {label}<select value={index} onChange={e=>pick(Number(e.target.value))}>{list.map((r:any,i:number)=><option key={i} value={i}>{i+1}. {r.name||r.path&&r.method+" "+r.path||r.table||r.label||[r.from,r.to].join(" → ")}</option>)}</select></label>
        <header><button onClick={()=>{change(d=>d[group].push(newItem(group)));pick(list.length);}}>+ Add {label}</button>
          {item&&<button onClick={()=>{if(confirm("Remove this item from the draft?")){change(d=>d[group].splice(index,1));pick(0);}}}>Remove {label}</button>}</header>
        {item&&<>
          <div className="design-fields">
          {group==="services"&&<>{field("name","Service name")}{field("type","Type",opts("api gateway worker database cache queue storage client external"))}{field("technology","Technology")}{field("scaling","Scaling")}{field("description","Description")}</>}
          {group==="connections"&&<>{field("from","From",services)}{field("to","To",services)}{field("type","Mode",opts("sync async"))}{field("label","Label")}</>}
          {group==="tables"&&<>{field("name","Table name")}{field("description","Description")}</>}
          {group==="relations"&&<>{field("from","Referencing table",tables)}{field("fromColumn","Foreign key",columns(item.from))}{field("to","Referenced table",tables)}{field("toColumn","Referenced column",columns(item.to))}{field("type","Relationship",opts("one-to-many one-to-one"))}</>}
          {group==="indexes"&&<>{field("table","Table",draft.tables.map((t:any)=>[t.name,t.name]))}{field("columns","Columns (comma separated)")}{field("type","Index",opts("btree unique gin"))}</>}
          {group==="endpoints"&&<>{field("method","Method",opts("GET POST PUT PATCH DELETE"))}{field("path","Path, e.g. /orders/{id}")}{field("summary","Summary")}{field("auth","Authentication",opts("none bearer api-key session"))}{field("tags","Tags (comma separated)")}{field("description","Description")}</>}
          </div>
          {group==="tables"&&<>
            {item.columns.map((c:any,i:number)=><fieldset key={i}>
              <div className="design-fields">{field("name","Column",undefined,i)}{field("type","SQL type",undefined,i)}{field("defaultValue","Default",undefined,i)}</div>
              <header>{["primaryKey","nullable","unique"].map(key=><label key={key}><input type="checkbox" checked={!!c[key]} onChange={()=>change(d=>d.tables[index].columns[i][key]=!c[key])}/> {key}</label>)}
              <button onClick={()=>change(d=>d.tables[index].columns.splice(i,1))}>Remove column</button></header>
            </fieldset>)}
            <button onClick={()=>change(d=>d.tables[index].columns.push(newItem("columns")))}>+ Add column</button>
          </>}
          {group==="endpoints"&&<details key={item.id}><summary>Request and responses</summary>
            {["requestBody","queryParams","responses"].map(k=><label key={k}>{k} (JSON)<textarea rows={4} defaultValue={JSON.stringify(item[k],null,2)} onChange={e=>{
              try{const val=JSON.parse(e.target.value);change(d=>d.endpoints[index][k]=val);}
              catch{change(d=>d.endpoints[index][k]=undefined);fail("Invalid JSON in "+k);}
            }}/></label>)}
          </details>}
        </>}
        {error&&<p role="alert">{error}</p>}
        <footer><button className="design-primary" onClick={apply}>{saving?"Saving…":projectId?"Save to project":"Apply changes"}</button></footer>
      </fieldset>}
    </dialog>
  </>;
}
