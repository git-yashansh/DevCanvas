import { Link } from "react-router-dom";
import { Code2, Trash2 } from "lucide-react";
import { formatRelative } from "@utils/index";
import { confirmProjectDeletion, useDeleteProject, type ProjectSummary } from "@/lib/queries/projects";

const outputs = [
  ["architecture","Architecture"],["database_schema","Database"],["api_spec","API"],
  ["security_report","Security"],["documentation","Documentation"],["deployment_plan","Deployment"]
] as const;

function ProjectMark({id}:{id:string}) {
  const seed = Array.from(id).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)>>>0,17);
  const palette=["#8fe5cc","#ab9cff","#79bef7","#f5b988","#e694b3","#9edb87"];
  return <svg viewBox="0 0 40 40" className="pl-mark" aria-hidden="true" style={{color:palette[seed%palette.length]}}>
    <rect width="40" height="40" rx="11" fill="currentColor" opacity=".1"/>
    {Array.from({length:25},(_,i)=>{
      const x=i%5,y=Math.floor(i/5);
      const bit=y*3+Math.min(x,4-x);
      return ((seed>>>bit)&1)||i===12?<rect key={i} x={8+x*5} y={8+y*5} rx=".85" width="4" height="4" fill="currentColor"/>:null;
    })}
  </svg>;
}

export function ProjectCard({project:p}:{project:ProjectSummary}) {
  const deletion=useDeleteProject();
  const saved=outputs.filter(([field])=>p[field]).length;
  const tags=[...new Set(p.tags??[])].filter(Boolean);
  const shortId=p.id.slice(0,8);
  return <article className="pl-card">
    <div className="pl-identity">
      <ProjectMark id={p.id}/>
      <div className="pl-id" title={p.id}>{shortId}</div>
      <span className="pl-status" data-status={p.status}>{p.status}</span>
    </div>
    <div className="pl-copy">
      <h2><Link to={"/app/projects/"+p.id} title={p.name}>{p.name}</Link></h2>
      <p><span className="pl-inline-id">{shortId} · </span>{p.description?.trim()||"No project description yet."}</p>
    </div>
    <div className="pl-tags">
      {tags.slice(0,3).map(tag=><span title={tag} key={tag}>{tag}</span>)}
      {tags.length>3&&<span title={tags.slice(3).join(", ")}>+{tags.length-3}</span>}
    </div>
    <div className="pl-progress">
      <div className="pl-meter" aria-hidden="true">{outputs.map(([key])=><i key={key} data-filled={!!p[key]}/>)}</div>
      <span>{saved}/6 artifacts</span>
      <span className="sr-only">{outputs.map(([key,label])=>label+(p[key]?" saved":" missing")).join(", ")}</span>
    </div>
    <footer>
      <time dateTime={p.updated_at} title={new Date(p.updated_at).toLocaleString()}>Updated {formatRelative(p.updated_at)}</time>
      <a href={"/app/code/"+p.id} aria-label={"Open code workspace for "+p.name}><Code2/> Code</a>
      <button type="button" title="Delete project" aria-label={"Delete project: "+p.name} disabled={deletion.isPending}
        onClick={()=>{if(confirmProjectDeletion(p.name+" ("+shortId+")"))deletion.mutate(p.id);}}><Trash2/></button>
    </footer>
    {deletion.isError&&<p className="pl-error" role="alert">Could not delete this project. Please try again.</p>}
  </article>;
}
