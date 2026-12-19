import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUp, Check, Code2, Download, Files as FileIcon, GitBranch, History, Maximize2, MessageSquare, Minimize2, Monitor, Play, RefreshCw, Save, Smartphone, Sparkles, Undo2, X } from "lucide-react";
import { diffLines } from "diff";
import { supabase } from "@/lib/supabase";
import { useProject } from "@/lib/queries/projects";
import { GENERATE_STEPS, useGenerationJobs } from "@/lib/project-generation";
import { Answer } from "@/components/ai-answer";
import { download, environment, type Files } from "../studio/files";
import { usageKey, useBuilderUsage } from "./usage";
import "./builder.css";

const SourceEditor=lazy(()=>import("../studio/SourceEditor"));
const Preview=lazy(()=>import("./AppPreview"));
const tabs=["Preview","Code","Changes"] as const;
const devices=[
  {name:"Phone",width:390,height:844},
  {name:"Tablet",width:768,height:1024},
  {name:"Laptop",width:1366,height:768},
];
type Message={run_id:string;revision:number;prompt:string;answer:string;paths:string[];total_tokens:number|null};
type Version={revision:number;files:Files};
async function latest(id:string):Promise<Version>{
  const {data,error}=await supabase.from("project_snapshots").select("revision,files").eq("project_id",id)
    .order("revision",{ascending:false}).limit(1).maybeSingle();
  if(error) throw error;
  return data ?? {revision:0,files:{}};
}
async function read(id:string,revision:number):Promise<Files>{
  if(!revision)return {};
  const {data,error}=await supabase.from("project_snapshots").select("files").eq("project_id",id).eq("revision",revision).single();
  if(error)throw error;
  return data.files;
}
export default function Builder(){
  const {id=""}=useParams();
  const project=useProject(id);
  const {jobs,current}=useGenerationJobs(id);
  const state=useQuery({queryKey:["build",id],queryFn:()=>latest(id),refetchOnWindowFocus:false,refetchOnMount:"always"});
  const history=useQuery({queryKey:["build-messages",id],queryFn:async()=>{
    const {data,error}=await supabase.from("builder_messages").select("*").eq("project_id",id)
      .order("revision",{ascending:false}).limit(50);
    if(error)throw error;
    return data.reverse() as Message[];
  }});
  const back="/app/projects/"+id;
  if(project.isError||jobs.isError||state.isError||history.isError||project.data===null)
    return <div className="build-error" role="alert">Unable to open this project. <a href={location.href}>Reload</a><Link to={back}>Back to project</Link></div>;
  if(!project.data||!state.data||!history.data||!jobs.data) return <div className="build-error">Opening app builder…</div>;
  const data=project.data;
  const steps=GENERATE_STEPS.filter(s=>!!data[s.field as keyof typeof data]);
  const waiting=current?.status==="running" || steps.length<GENERATE_STEPS.length;
  return <Workspace key={id} id={id} name={data.name} initial={state.data} messages={history.data}
    progress={waiting ? (current?.status==="running" ? GENERATE_STEPS[current.stage]?.label || "Saving blueprint" : "Complete your blueprint") : ""}
    completed={steps.length}/>;
}

function Workspace({id,name,initial,messages,progress,completed}:{id:string;name:string;initial:Version;messages:Message[];progress:string;completed:number}){
  const client=useQueryClient();
  const usage=useBuilderUsage();
  const u=usage.data;
  const [draft,setDraft]=useState<Files>();
  const [prompt,setPrompt]=useState("");
  const [sending,setSending]=useState("");
  const [saving,setSaving]=useState(false);
  const [notice,notify]=useState("");
  const [tab,setTab]=useState<typeof tabs[number]>("Preview");
  const [path,select]=useState("src/App.jsx");
  const [device,setDevice]=useState("Fit");
  const [rotated,setRotated]=useState(false);
  const size=devices.find(d=>d.name===device);
  const width=rotated?size?.height:size?.width;
  const height=rotated?size?.width:size?.height;
  const [wide,expand]=useState(false);
  const [chat,toggleChat]=useState(true);
  const [refresh,reload]=useState(0);
  const [conflict,setConflict]=useState(false);
  const end=useRef<HTMLDivElement>(null);
  const locked=useRef(false);
  const revision=initial.revision;
  const files=draft??initial.files;
  const ready=!!files["src/App.jsx"] && !!files["src/preview.js"] && !!files["src/styles.css"];
  const dirty=!!draft;
  const busy=!!sending||saving;
  const back="/app/projects/"+id;
  const studio="/app/code/"+id;
  const first=!messages.length;
  const selected=Object.hasOwn(files,path)?path:Object.keys(files)[0];
  const limit=u?.limit!=null && u.used>=u.limit;
  const canSend=!!u&&!u.pending&&!limit&&!busy&&!dirty&&!progress&&!conflict;
  const previous=useQuery({queryKey:["snapshot",id,revision-1],queryFn:()=>read(id,revision-1),
    enabled:tab==="Changes" && revision>0 && !dirty,staleTime:Infinity});
  const before=dirty?initial.files:previous.data;
  const changes=useMemo(()=>before ? [...new Set([...Object.keys(before),...Object.keys(files)])].filter(p=>before[p]!==files[p]):[],[before,files]);
  useEffect(()=>{if(chat)end.current?.scrollIntoView({block:"nearest"});},[messages,sending,chat]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  function apply(v:Version){
    client.setQueryData(["build",id],v);
    client.setQueryData(["snapshot",id,v.revision],v.files);
    void client.invalidateQueries({queryKey:["snapshots",id]});
    setDraft(undefined);
  }
  async function save(contents:Files,title:string){
    if(locked.current)return;
    if(environment(contents).warnings.length)return notify("Check the draft for secrets before saving.");
    locked.current=true;setSaving(true);notify("");
    try {
      const {data,error}=await supabase.rpc("save_workspace",{target:id,previous:revision,contents,title,migration:null});
      if(error)throw Error(error.message);
      apply({revision:data,files:contents});
    }catch(e){notify(e instanceof Error?e.message:"Save failed.");}
    finally{locked.current=false;setSaving(false);}
  }
  async function send(){
    if(!canSend||locked.current)return;
    const message=prompt.trim()||(first?"Build the application from my approved blueprint. Implement the main user workflows.":"");
    if(!message)return;
    if(first&&revision&&!confirm("Create a new checkpoint replacing matching app and setup files? Earlier checkpoints remain available."))return;
    locked.current=true;setSending(message);notify("");setPrompt("");
    try{
      const {data,error}=await supabase.functions.invoke("project-builder",{body:{
        projectId:id,revision,message,requestId:crypto.randomUUID(),confirmReplace:first&&revision>0
      }});
      if(error){
        const issue=await error.context?.json?.().catch(()=>null);
        if(error.context?.status===409)setConflict(true);
        throw Error(issue?.error||"Builder disconnected. Reload to check for a saved checkpoint.");
      }
      apply({revision:data.revision,files:data.files});
      await client.invalidateQueries({queryKey:["build-messages",id]});
      setTab("Preview");reload(n=>n+1);
      if(window.innerWidth<800)toggleChat(false);
    }catch(e){notify(e instanceof Error?e.message:"Generation failed.");setPrompt(message);}
    finally{
      await client.invalidateQueries({queryKey:usageKey});
      locked.current=false;setSending("");
    }
  }
  async function zip(){
    try{
      if(environment(files).warnings.length)throw Error("Review possible credentials before exporting.");
      const {zipSync,strToU8}=await import("fflate");
      const bytes=zipSync(Object.fromEntries(Object.entries(files).map(([p,c])=>[p,strToU8(c)])));
      download("devcanvas-"+revision+".zip",new Blob([new Uint8Array(bytes)]));
    }catch(e){notify(e instanceof Error?e.message:"Export failed.");}
  }
  function open(p:string){select(p);setTab("Code");if(window.innerWidth<800)toggleChat(false);}
  return <main className="dc-build" data-chat={chat&&!wide} data-wide={wide}>
    <header className="build-head">
      <a href={back} aria-label="Back to project"><ArrowLeft/></a>
      <strong>{name}</strong><span className="build-version">{dirty?"Unsaved":"v"+revision}</span>
      <div className="build-actions">
        <a href={studio+"?tab=History"} title="Version history"><History/><span>History</span></a>
        <a href={studio+"?tab=GitHub"} title="GitHub sync"><GitBranch/><span>GitHub</span></a>
        <a href={studio+"?tab=Test%20%26%20Verify"} title="Test and verify"><Play/><span>Tests</span></a>
        <button disabled={!revision} title="Download source ZIP" onClick={zip}><Download/><span>Export</span></button>
      </div>
    </header>
    {notice&&<div className="build-notice" role="alert">{notice}<a href={location.href}>Reload</a><button aria-label="Dismiss" onClick={()=>notify("")}><X/></button></div>}
    <div className="build-panes">
      <aside>
        <header><Sparkles/> Project chat <button title="Hide chat" onClick={()=>toggleChat(false)}><X/></button></header>
        <div className="build-thread">
          <div className="build-intro">
            <small>{completed}/6 designs saved</small>
            <h2>{progress || (first?"Build from your blueprint":"Your app workspace")}</h2>
            <p>{progress?"Finish all six generators before building the code.":first?"Generate a React interface, CSS, authenticated API and tests using this project's designs.":"Describe a change to your interface, data flow or API. Every successful edit creates a checkpoint."}</p>
            {progress&&<a href={back}>View generation progress →</a>}
          </div>
          {messages.map(m=><article key={m.run_id}>
            <p className="build-question">{m.prompt}</p>
            <div className="build-reply"><small><Check/> Checkpoint {m.revision} {m.total_tokens!=null && " · "+m.total_tokens.toLocaleString()+" tokens"}</small>
              <Answer text={m.answer}/>
              <details><summary>{m.paths.length} files changed</summary>{m.paths.map(p=><button disabled={!Object.hasOwn(files,p)} key={p} onClick={()=>open(p)}>{p}</button>)}</details>
            </div>
          </article>)}
          {sending&&<><p className="build-question">{sending}</p><p role="status" className="build-working"><Sparkles/> Writing and checking files…</p></>}
          <div ref={end}/>
        </div>
        <div className="build-composer">
          {first&&!progress&&<button className="build-primary" disabled={!canSend} onClick={send}><Sparkles/>Build application · 1 message</button>}
          {dirty&&<p>Save or discard your edits before sending another message.</p>}
          {limit&&<p>Free messages used. Resets at midnight UTC.</p>}
          {usage.isError&&<button onClick={()=>usage.refetch()}>Retry loading usage</button>}
          <form onSubmit={e=>{e.preventDefault();void send();}}>
            <textarea aria-label="Builder message" placeholder={first?"Describe your preferred UI or first feature…":"Ask for a change…"} value={prompt} rows={3} maxLength={4000} disabled={busy}
              onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/>
            <div><small>Gemini · {first?"Build":"Edit"}</small><button aria-label="Send builder message" className="build-primary" disabled={!canSend||!prompt.trim()}><ArrowUp/></button></div>
          </form>
          <a href="/app/settings?tab=billing" className="build-usage">{u?u.used+"/"+(u.limit??"∞")+" today · "+u.tokens.toLocaleString()+" tokens":"Checking usage…"}</a>
        </div>
      </aside>
      <section className="build-surface">
        <nav aria-label="Builder views">
          {(!chat||wide)&&<button aria-label="Open project chat" onClick={()=>{toggleChat(true);expand(false);}}><MessageSquare/></button>}
          {tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==="Preview"?<Monitor/>:t==="Code"?<Code2/>:<FileIcon/>}{t}</button>)}
          <div className="build-actions">
            {tab==="Preview"&&<>
              {ready&&<label className="build-device" title="Preview size">
                {size?<Smartphone/>:<Monitor/>}
                <select aria-label="Preview size" value={device} onChange={e=>{setDevice(e.target.value);setRotated(false);}}>
                  <option value="Fit">Fit workspace</option>
                  {devices.map(d=><option key={d.name} value={d.name}>{d.name} · {d.width} × {d.height}</option>)}
                </select>
              </label>}
              <button title="Restart preview" onClick={()=>reload(n=>n+1)}><RefreshCw/></button>
            </>}
            <button title="Toggle focus mode" onClick={()=>expand(!wide)}>{wide?<Minimize2/>:<Maximize2/>}</button>
          </div>
        </nav>
        {dirty&&<div className="build-edit"><button disabled={busy} onClick={()=>setDraft(undefined)}><Undo2/>Discard</button>
          <button className="build-primary" disabled={busy} onClick={()=>save(files,"Builder manual edits")}><Save/>Save edits</button></div>}
        <Suspense fallback={<p className="build-wait">Loading tools…</p>}>
          {tab==="Preview" ? ready ? <>
            {size&&<div className="build-size">
              <output>{device} · {width} × {height}</output>
              <button onClick={()=>setRotated(v=>!v)}>Rotate</button>
              <button onClick={()=>setDevice("Fit")}>Fit workspace</button>
            </div>}
            <div className="build-screen"><Preview key={refresh} files={files} width={width} height={height}/></div>
            <footer>Interactive preview · Example data only · API and database run separately</footer>
          </> : <div className="build-empty"><span><Code2/></span>
            <h1>{busy?"Building your app…":progress?"Your blueprint comes first":"Ready to build"}</h1>
            <p>{progress?"Complete the project designs to unlock code generation.":"The live React preview will appear here. Your source files and changes will be available alongside it."}</p>
            {progress?<a href={back}>Back to project →</a>:<button onClick={()=>{toggleChat(true);expand(false);if(window.innerWidth>=800)document.querySelector<HTMLTextAreaElement>(".build-composer textarea")?.focus();}}>Open project chat</button>}
          </div> : tab==="Code"?<div className="build-code">
            <div><select aria-label="Source file" value={selected??""} onChange={e=>select(e.target.value)}>
              {Object.keys(files).sort().map(p=><option key={p}>{p}</option>)}</select>
              <a href={studio}>All tools ↗</a></div>
            {selected?<SourceEditor key={selected} value={files[selected]} path={selected} editable={!busy}
              onChange={value=>setDraft(prev=>({...prev??initial.files,[selected]:value}))}/>:<p>Build your app to create files.</p>}
          </div>:<div className="build-changes">
            {previous.isError?<p>Could not load the previous checkpoint.</p>:!before&&revision?<p>Loading comparison…</p>:!changes.length?<p>No changes to show.</p>:
              changes.map(p=><details key={p}><summary>{p}</summary><Change before={before?.[p]??""} after={files[p]??""}/></details>)}
            {!dirty&&revision>1&&previous.data&&<button disabled={busy} onClick={()=>{if(confirm("Restore the previous version as a new checkpoint?"))void save(previous.data!,"Restore v"+(revision-1));}}><Undo2/>Restore previous version</button>}
          </div>}
        </Suspense>
      </section>
    </div>
  </main>;
}

function Change({before,after}:{before:string;after:string}){
  const parts=useMemo(()=>before.length+after.length>200000?null:diffLines(before,after,{maxEditLength:2000}),[before,after]);
  return parts?<pre>{parts.map((p,i)=><span key={i} className={p.added?"plus":p.removed?"minus":""}>{p.value}</span>)}</pre>:<p>Large change. Inspect this file in Code.</p>;
}
