import {useRef,useState} from "react";
import {useAIQueue} from "@/lib/ai-queue-context";
import {supabase} from "@/lib/supabase";
import {useQueryClient} from "@tanstack/react-query";
import {projectKeys} from "@/lib/queries/projects";
import {useInterview} from "./requirements";
import {diffLines} from "diff";

const steps=[
  ["architecture","generate-architecture","architecture","services"],
  ["database_schema","generate-database-schema","schema","tables"],
  ["api_spec","generate-api-spec","spec","endpoints"]
] as const;

export function ReviseDesign({project,brief,disabled,onSaved}:{project:any;brief:string;disabled:boolean;onSaved:(text:string)=>void}){
  const interview=useInterview();
  const queue=useAIQueue();
  const client=useQueryClient();
  const modal=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [error,fail]=useState("");
  const [proposal,set]=useState<any>();
  async function revise(){
    const text=await interview.ask(brief,"revising this project's architecture, database and API. Clarify the requested changes and compatibility constraints","What would you like to change? Include anything that must stay the same.");
    if(!text || text===brief.trim()){if(text)window.alert("Describe a change or edit the brief before generating a revision.");return;}
    fail("");setBusy(true);set(null);modal.current?.showModal();
    const patch:Record<string,any>={description:text};
    const before=project;
    try{
      const {planFor,generateHybrid,counterpart}=await import("@/features/design-ml/hybrid");
      const dialect=project.database_schema?.hybridDesign?.dialect ?? project.database_schema?.localDesign?.dialect ?? "postgresql";
      const plan=await planFor(text,dialect);
      for(const [field,endpoint,key,collection] of steps){
        if(!modal.current?.open)return;
        setStatus("Drafting "+field.replaceAll("_"," ")+"…");
        const prompt="Revise the design for the requirements below. Preserve existing IDs, custom fields, routes and behavior unless a requirement changes them. Keep the designs consistent.\n"+text+
          "\nPrevious "+field+": "+JSON.stringify(project[field]??null).slice(0,24000)+
          "\nUpdated design so far: "+JSON.stringify(patch).slice(0,32000);
        const data=key==="spec" ? await queue.enqueue(endpoint,prompt,{dialect}) :
          {[key]:await generateHybrid(key,prompt,plan,counterpart(key==="schema"?patch.architecture:project.database_schema),queue.enqueue)};
        if(!Array.isArray(data[key]?.[collection])||!data[key][collection].length)throw Error("Incomplete "+field+" proposal. No changes saved.");
        patch[field]=data[key];
      }
      if(!modal.current?.open)return;
      set({patch,before});setStatus("Review the proposed replacements. Other reports may need refreshing. No SQL will be executed.");
    }catch(e){fail(e instanceof Error?e.message:"Generation failed.");setStatus("No changes saved.");}
    finally{setBusy(false);}
  }
  async function save(){
    setBusy(true);fail("");
    try{
      const {data,error}=await supabase.from("projects").update(proposal.patch)
        .eq("id",project.id).eq("updated_at",proposal.before.updated_at).select("*").single();
      if(error)throw Error("Could not save. Refresh and check for concurrent project changes.");
      client.setQueryData(projectKeys.detail(project.id),data);
      void client.invalidateQueries({queryKey:projectKeys.list()});
      onSaved(proposal.patch.description);
      modal.current?.close();
    }catch(e){fail(e instanceof Error?e.message:"Save failed.");}
    finally{setBusy(false);}
  }
  return <>
    {interview.modal}
    <button className="pv-generate mt-3" disabled={busy||disabled} onClick={revise}>Revise requirements with AI</button>
    <dialog className="design-dialog" ref={modal} aria-label="Review design changes" onCancel={e=>{if(busy&&proposal)e.preventDefault();}}>
      <h2>Design changes</h2>
      <p role="status">{status}</p>
      {proposal&&Object.entries(proposal.patch).map(([key,value])=>{
        const before=JSON.stringify(proposal.before[key]??null,null,2);
        const after=JSON.stringify(value,null,2);
        const parts=diffLines(before,after,{maxEditLength:1200});
        return <details key={key}><summary className="cursor-pointer py-2">{key.replaceAll("_"," ")} {before===after?"(unchanged)":"(changed)"}</summary>
          {parts?<pre>{parts.map((part,i)=><span key={i} className={part.added?"text-emerald-300":part.removed?"text-rose-300 line-through":"text-neutral-400"}>{part.value}</span>)}</pre>:<><p>Current</p><pre>{before}</pre><p>Proposed</p><pre>{after}</pre></>}
        </details>;
      })}
      {error&&<p role="alert">{error}</p>}
      <footer><button disabled={busy&&!!proposal} onClick={()=>modal.current?.close()}>Discard</button>
        {proposal&&<button className="design-primary" disabled={busy||disabled} onClick={save}>Replace brief and three designs</button>}
      </footer>
    </dialog>
  </>;
}
