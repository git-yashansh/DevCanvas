import {SourcePanel} from "@/features/repository/SourcePanel";
import type {Scan} from "@/features/repository/source";
import { useState } from "react";
import type { inventory, packageDetails } from "../../../../supabase/functions/analyze-repository/inventory";

type Evidence = ReturnType<typeof inventory> & {
  branch:string; ref:string; updated?:string; archived:boolean; license?:string;
  description?:string; manifest:ReturnType<typeof packageDetails>; hasReadme:boolean;
  languages:Record<string,number>; owner:string; repo:string;
};

export function RepositoryEvidence({ data, report }: { data:Evidence; report:unknown }) {
  const [scan,save]=useState<Scan>();
  const [query,setQuery] = useState("");
  const [tab,setTab] = useState("Project checks");
  const root = "https://github.com/"+encodeURIComponent(data.owner)+"/"+encodeURIComponent(data.repo);
  const link = (path:string,folder=false) => root+(folder?"/tree/":"/blob/")+data.ref+"/"+path.split("/").map(encodeURIComponent).join("/");
  const langs=Object.entries(data.languages).sort((a,b)=>b[1]-a[1]);
  const total=langs.reduce((n,[,bytes])=>n+bytes,0);
  const colors=["#34d399","#818cf8","#38bdf8","#fbbf24","#fb7185","#c084fc"];
  const pkg=data.manifest;
  const paths=data.sample.filter(p=>p.toLowerCase().includes(query.trim().toLowerCase()));
  function exportReport() {
    const url=URL.createObjectURL(new Blob([JSON.stringify(scan?{...(report as object),sourceAnalysis:scan}:report,null,2)],{type:"application/json"}));
    const a=document.createElement("a");
    a.href=url; a.download=data.repo+"-"+data.ref.slice(0,8)+".json"; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const anchor="break-all font-mono text-xs text-emerald-300 hover:underline";
  return <section className="rounded-2xl border border-white/10 bg-neutral-950 p-5 text-left text-sm text-neutral-300 sm:p-7">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="break-all text-xl font-semibold tracking-tight text-white">{data.owner} / {data.repo}</h2>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-400">
          <a className={anchor} href={root+"/tree/"+data.ref} target="_blank" rel="noreferrer">{data.branch} @ {data.ref.slice(0,8)} ↗</a>
          {data.updated && <span>Last commit {new Date(data.updated).toLocaleDateString()}</span>}
          {data.license && data.license!=="NOASSERTION" && <span>{data.license}</span>}
          {data.archived && <span className="text-amber-300">Archived</span>}
        </div>
      </div>
      <button onClick={exportReport} className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium hover:bg-white/10">Export report ↓</button>
    </header>
    {data.description && <p className="mt-4 break-words text-neutral-400">{data.description}</p>}
    <div className="my-6 grid grid-cols-2 gap-4 border-y border-white/10 py-5 sm:grid-cols-4">
      {[[data.partial?"Files returned":"Files",data.count],["Test file matches",data.checks[1].count],["CI configurations",data.checks[2].count],["Package manifests",data.checks[3].count]].map(([label,count])=>
        <div key={label}><div className="text-2xl font-semibold tabular-nums text-white">{count.toLocaleString()}</div><div className="text-xs text-neutral-400">{label}</div></div>)}
    </div>
    {total>0 && <>
      <div className="flex h-2 overflow-hidden rounded-full">{langs.map(([name,n],i)=><div key={name} style={{width:n/total*100+"%",background:colors[i]||"#666"}} />)}</div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs">{langs.slice(0,6).map(([name,n],i)=><span key={name}><span style={{color:colors[i]}}>● </span>{name} {(100*n/total).toFixed(1)}%</span>)}{langs.length>6 && <span>+{langs.length-6} more</span>}</div>
    </>}
    <p className="my-5 text-xs leading-5 text-neutral-400">
      {data.partial && <strong className="text-amber-300">GitHub returned a partial tree. Counts are lower bounds. </strong>}
      Checked {data.count.toLocaleString()} paths by filename. AI context includes {data.sample.length} paths{data.hasReadme?", a README excerpt":""}{pkg?", and root package metadata":""}. No source execution or coverage measurement.
    </p>
    <div className="flex flex-wrap gap-2">
      {["Project checks","Source analysis","Folders","File sample","Packages"].map(name=><button key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}
        className="rounded-lg px-3 py-2 text-xs font-medium text-neutral-400 hover:bg-white/5 aria-pressed:bg-white/10 aria-pressed:text-white">{name}</button>)}
    </div>
    <div className="mt-4 divide-y divide-white/10">
      <div hidden={tab!=="Source analysis"}><SourcePanel data={data} scan={scan} save={save} link={link}/></div>
      {tab==="Project checks" && data.checks.map(c=><details key={c.label} className="py-3">
        <summary className="cursor-pointer"><span className="float-right text-xs text-neutral-400">{c.count ? c.count+" found" : data.partial?"Unknown":"No match"}</span>{c.label}</summary>
        {c.count ? c.examples.map(path=><a className={anchor+" mt-2 block"} key={path} href={link(path)} target="_blank" rel="noreferrer">{path} ↗</a>) :
          <p className="mt-2 text-xs text-neutral-400">{c.hint}</p>}
      </details>)}
      {tab==="Folders" && data.folders.map(([name,count])=><a key={name} href={link(name==="(root)"?"":name,true)} target="_blank" rel="noreferrer" className={anchor+" flex justify-between gap-3 py-3"}>{name}<span className="shrink-0 text-neutral-400">{count.toLocaleString()} files</span></a>)}
      {tab==="File sample" && <div>
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Filter sampled paths" placeholder="Filter sampled paths…" className="mb-2 w-full rounded-lg border border-white/15 bg-black p-3" />
        <div className="max-h-80 overflow-auto">{paths.map(path=><a href={link(path)} key={path} target="_blank" rel="noreferrer" className={anchor+" block py-2"}>{path} ↗</a>)}{!paths.length && "No matching paths in this sample."}</div>
      </div>}
      {tab==="Packages" && (pkg ? <>
        <a className={anchor} href={link("package.json")} target="_blank" rel="noreferrer">Root package.json ↗</a>
        <p className="my-3 break-words py-3">Scripts · {pkg.scripts.join(", ") || "None declared"}</p>
        {[pkg.dependencies,pkg.development].map((list,i)=><details key={i} className="py-3">
          <summary className="cursor-pointer">{i?"Development":"Runtime"} · {i?pkg.devCount:pkg.runtimeCount}</summary>
          {list.map(([name,v])=><div key={name} className="mt-2 flex justify-between gap-3 break-all font-mono text-xs"><span>{name}</span><span className="text-neutral-400">{v}</span></div>)}
          {list.length===100 && <small>Showing up to 100 packages.</small>}
        </details>)}
      </> : <p>Root package.json unavailable. Check Project checks for other manifests.</p>)}
    </div>
  </section>;
}
