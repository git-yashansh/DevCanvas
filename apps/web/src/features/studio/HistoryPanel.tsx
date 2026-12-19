import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/lib/supabase";
import {diffFiles,type Files} from "./files";
import {restoreFile} from "./workspace";
import {DiffViewerModal} from "./GitSyncDrawer";

export default function HistoryPanel({id,revision,files,restore,selected,select,read}:{
  id:string;revision:number;files:Files;selected:number;select:(v:number)=>void;
  restore:(files:Files,name?:string)=>void;read:(id:string,v:number)=>Promise<Files>;
}){
  const [page,setPage]=useState(0);
  const [error,fail]=useState("");
  const [filter,search]=useState("");
  const history=useQuery({
    queryKey:["version-list",id,revision,page],
    queryFn:async()=>{
      const {data,error}=await supabase.from("project_snapshots").select("revision,label,created_at")
        .eq("project_id",id).order("revision",{ascending:false}).range(page*12,page*12+12);
      if(error)throw error;
      return data;
    }
  });
  const snapshot=useQuery({queryKey:["snapshot",id,selected],enabled:!!selected,staleTime:Infinity,queryFn:()=>read(id,selected)});
  const rows=snapshot.data?diffFiles(snapshot.data,files,snapshot.data):[];
  const matches=rows.filter(r=>r.path.toLowerCase().includes(filter.toLowerCase()));
  return <section className="studio-panel">
    <h2>Version history</h2>
    <p>Compare a saved checkpoint with your current draft. Restoring changes the draft only. Save a new checkpoint to keep it.</p>
    <div className="ws-versions">
      <div>
        {history.isLoading&&"Loading checkpoints…"}
        {history.isError&&<button onClick={()=>history.refetch()}>Retry history</button>}
        {history.data?.length===0&&<p>No checkpoints yet. Save your first version above.</p>}
        {history.data?.slice(0,12).map(row=><button key={row.revision} aria-pressed={row.revision===selected}
          onClick={()=>{select(row.revision);fail("");search("");}}>
          <strong>v{row.revision} · {row.label}</strong><small>{new Date(row.created_at).toLocaleString()}</small>
        </button>)}
        {page>0&&<button onClick={()=>setPage(page-1)}>Newer</button>}
        {(history.data?.length??0)>12&&<button onClick={()=>setPage(page+1)}>Older</button>}
      </div>
      <div>
        {snapshot.isError&&<button onClick={()=>snapshot.refetch()}>Retry checkpoint</button>}
        {snapshot.isLoading&&"Reading checkpoint…"}
        {snapshot.data&&<>
          <header><strong>v{selected} → Draft · {rows.length} differences</strong>
            <button disabled={!rows.length} onClick={()=>{
              if(confirm("Replace the entire draft with v"+selected+"? Unsaved edits will be lost."))restore(snapshot.data!);
            }}>Restore all</button>
          </header>
          {error&&<p role="alert" className="warn">{error}</p>}
          {rows.length>0&&<input type="search" aria-label="Filter differences" placeholder="Filter differences" value={filter} onChange={e=>search(e.target.value)}/>}
          {!matches.length&&<p>{rows.length?"No matching paths.":"Draft matches this revision."}</p>}
          {matches.map(row=><FileDifference key={selected+row.path} row={row} restore={()=>{
            const removing=row.theirs===undefined;
            if(!confirm((removing?"Remove from draft: ":"Replace with v"+selected+": ")+row.path+"?"))return;
            try{restore(restoreFile(files,snapshot.data!,row.path),removing?undefined:row.path);}
            catch(e){fail(e instanceof Error?e.message:"Could not restore file.");}
          }}/>)}
        </>}
      </div>
    </div>
  </section>;
}

function FileDifference({row,restore}:{row:ReturnType<typeof diffFiles>[number];restore:()=>void}){
  const [open,toggle]=useState(false);
  return <details onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>{row.theirs===undefined?"Added":row.ours===undefined?"Deleted":"Modified"} · {row.path}</summary>
    {open&&<>
      <DiffViewerModal before={row.theirs??""} after={row.ours??""}/>
      <button onClick={restore}>{row.theirs===undefined?"Remove from draft":"Restore this file"}</button>
    </>}
  </details>;
}
