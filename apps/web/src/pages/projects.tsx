import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FolderOpen, LayoutGrid, List, Plus, Search, X } from "lucide-react";
import { ProjectCard } from "@/components/dashboard/project-card";
import { useProjects } from "@/lib/queries/projects";
import "./projects.css";

const statuses = ["all","active","draft","archived"];
const pageSize = 18;

export function ProjectsPage() {
  const {data, isLoading, isError, refetch} = useProjects();
  const [search,setSearch] = useState("");
  const [status,setStatus] = useState("all");
  const [sort,setSort] = useState("updated");
  const [limit,setLimit] = useState(pageSize);
  const [list,setList] = useState(()=>{
    try { return localStorage.getItem("project-view")==="list"; } catch { return false; }
  });
  function changeView(next:boolean){
    setList(next);
    try { localStorage.setItem("project-view",next?"list":"grid"); } catch { /* Session only */ }
  }
  const results = useMemo(()=>{
    const term=search.trim().toLowerCase();
    const matches=(data??[]).filter(p=> (status==="all"||p.status===status) &&
      [p.name,p.description,p.id,...(p.tags??[])].join(" ").toLowerCase().includes(term));
    return matches.sort((a,b)=>sort==="name"?a.name.localeCompare(b.name,undefined,{numeric:true}):
      sort==="created"?Date.parse(b.created_at)-Date.parse(a.created_at):Date.parse(b.updated_at)-Date.parse(a.updated_at));
  },[data,status,search,sort]);

  return <section className="project-library" aria-labelledby="project-heading">
    <header className="pl-head">
      <h1 id="project-heading">Projects {data && <small>{data.length}</small>}</h1>
      <Link className="pl-create" to="/app/projects/new"><Plus/>New project</Link>
    </header>
    <div className="pl-tools">
      <label className="pl-search"><Search/>
        <input type="search" placeholder="Search name, tag or project ID" aria-label="Search projects" value={search}
          onChange={e=>{setSearch(e.target.value);setLimit(pageSize);}}/>
      </label>
      <select value={status} aria-label="Filter by project status" onChange={e=>{setStatus(e.target.value);setLimit(pageSize);}}>
        {statuses.map(s=><option key={s} value={s}>{s==="all"?"All statuses":s[0].toUpperCase()+s.slice(1)}</option>)}
      </select>
      <select value={sort} aria-label="Sort projects" onChange={e=>{setSort(e.target.value);setLimit(pageSize);}}>
        <option value="updated">Last updated</option><option value="created">Newest first</option><option value="name">Name A-Z</option>
      </select>
      <div className="pl-toggle" role="group" aria-label="Project view">
        <button title="Grid view" aria-label="Grid view" aria-pressed={!list} onClick={()=>changeView(false)}><LayoutGrid/></button>
        <button title="List view" aria-label="List view" aria-pressed={list} onClick={()=>changeView(true)}><List/></button>
      </div>
    </div>
    {(search||status!=="all")&&<div className="pl-filter"><span role="status">{results.length} matching {results.length===1?"project":"projects"}</span>
      <button onClick={()=>{setSearch("");setStatus("all");setLimit(pageSize);}}><X/>Clear filters</button></div>}
    {isError && <div className="pl-empty" role="alert">Could not refresh projects. <button onClick={()=>void refetch()}>Try again</button></div>}
    <div className={list?"pl-results pl-list":"pl-results"}>
      {isLoading?Array.from({length:6},(_,i)=><div key={i} className="pl-placeholder" aria-label="Loading project"/>):
        results.slice(0,limit).map(project=><ProjectCard project={project} key={project.id}/>)}
    </div>
    {!isLoading&&!isError&&!results.length&&<div className="pl-empty"><FolderOpen/>
      {data?.length?<><h2>No matching projects</h2><p>Try a different name or clear your filters.</p></>:
        <><h2>Start your first project</h2><p>Describe your idea to create a blueprint, database and API.</p>
          <Link to="/app/projects/new" className="pl-create"><Plus/>Create project</Link></>}
    </div>}
    {results.length>limit && <button className="pl-more" onClick={()=>setLimit(n=>n+pageSize)}>Show more ({results.length-limit} remaining)</button>}
  </section>;
}
