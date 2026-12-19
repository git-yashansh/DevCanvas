import { useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Check, ChevronRight, CircleUserRound, Code2, FlaskConical, Layers3, LockKeyhole, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { choices, defaults, isolatedAvailable, preferenceKey, readPreferences, type Preferences } from "@/lib/preferences";
import { useProjects } from "@/lib/queries/projects";
import { useBuilderUsage } from "@/features/builder/usage";
import "./settings.css";

const tabs = [
  { id:"account", label:"Profile", icon:CircleUserRound, intro:"How you appear in DevCanvas." },
  { id:"preferences", label:"Generators", icon:SlidersHorizontal, intro:"Starting choices for new designs and exports." },
  { id:"editor", label:"Code editor", icon:Code2, intro:"Adjust the editor for the way you read and write code." },
  { id:"runner", label:"Tests & preview", icon:FlaskConical, intro:"Choose how checkpoints run and which results are kept." },
  { id:"billing", label:"Workspace usage", icon:Layers3, intro:"Current totals across your saved projects." },
  { id:"security", label:"Security", icon:LockKeyhole, intro:"Review your sign-in method and manage sessions." },
];
const labels:Record<string,string> = { postgresql:"PostgreSQL", mysql:"MySQL", sqlite:"SQLite", json:"JSON", yaml:"YAML",
  browser:"Browser sandbox", isolated:"Offline container" };

function Row({title, note, children}:{title:string;note?:string;children:ReactNode}) {
  return <div className="dc-pref-row"><div><strong>{title}</strong>{note && <p>{note}</p>}</div>{children}</div>;
}

function Usage(){
  const usage=useBuilderUsage();
  const projects = useProjects();
  if (projects.isError) return <button onClick={()=>projects.refetch()}>Retry loading usage</button>;
  if (!projects.data) return <p>Loading projects…</p>;
  const items = projects.data;
  const categories = [
    ["architecture","Architectures"],["database_schema","Database schemas"],["api_spec","API specifications"],
    ["security_report","Security reports"],["documentation","Documentation"],["deployment_plan","Deployment plans"]
  ] as const;
  const counts = categories.map(([key,label])=>({ label, count:items.filter(p=>!!p[key]).length }));
  return <>
    <div className="dc-counts"><div>Projects<b>{items.length}</b></div>
      <div>Saved artifacts<b>{counts.reduce((n,c)=>n+c.count,0)}</b></div>
      <div>Active projects<b>{items.filter(p=>p.status==="active").length}</b></div></div>
    <h3>App builder today</h3>
    {usage.data ? <>
      <Row title="Messages" note="Initial build and successful AI edits across all projects. Resets at midnight UTC.">
        <span>{usage.data.used} / {usage.data.limit ?? "Unlimited"}</span></Row>
      <Row title="Reported Gemini tokens" note={"Includes generated attempts, retries and any provider reasoning tokens. "+(usage.data.unmetered?usage.data.unmetered+" builds have missing token data.":"")}>
        <span>{usage.data.tokens.toLocaleString()} total</span></Row>
      <Row title="Input / output"><span>{usage.data.input.toLocaleString()} / {usage.data.output.toLocaleString()}</span></Row>
    </> : usage.isError ? <button onClick={()=>usage.refetch()}>Retry usage</button> : <p>Checking usage…</p>}
    <h3>Projects by artifact</h3>
    {counts.map(c=><Row key={c.label} title={c.label}><span>{c.count} of {items.length}</span></Row>)}
    <Link to="/app/projects">Manage projects <ArrowUpRight/></Link>
  </>;
}

export function SettingsPage(){
  const {user,loading,error} = useAuth();
  if (loading) return <div className="dc-settings" role="status">Loading settings…</div>;
  if (!user) return <div className="dc-settings">{error || "Sign in to manage settings."}</div>;
  return <Settings key={user.id} id={user.id}/>;
}

function Settings({id}:{id:string}) {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [params,setParams] = useSearchParams();
  const tab = tabs.find(item=>item.id===params.get("tab")) ?? tabs[0];
  const [prefs,setPrefs] = useState(()=>readPreferences(id));
  const [name,setName] = useState(profile?.full_name || user?.user_metadata?.full_name || "");
  const [notice,notify] = useState("");
  const [busy,setBusy] = useState(false);
  const local = ["preferences","editor","runner"].includes(tab.id);
  const date = (value?:string) => value ? new Date(value).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}) : "Unavailable";
  function save(next:Preferences){
    try {
      localStorage.setItem(preferenceKey(id),JSON.stringify(next));
      setPrefs(next);
      notify("Saved on this browser");
    } catch { notify("Storage unavailable. Allow site storage to save preferences."); }
  }
  function pick(key:keyof typeof choices,title:string,note:string,unit=""){
    return <Row title={title} note={note}>
      <select aria-label={title} value={prefs[key]} onChange={e=>save({...prefs,[key]:e.target.value})}>
        {choices[key].map(value=><option key={value} value={value} disabled={value==="isolated" && !isolatedAvailable}>
          {labels[value] ?? value}{unit}
        </option>)}
      </select>
    </Row>;
  }
  function toggle(key:"wrap"|"numbers"|"coverage"|"follow"|"storeLogs", title:string,note:string){
    return <Row title={title} note={note}><button className="dc-switch" role="switch" aria-label={title} aria-checked={prefs[key]}
      onClick={()=>save({...prefs,[key]:!prefs[key]})}><span/></button></Row>;
  }
  async function action(work:()=>Promise<string>){
    setBusy(true); notify("");
    try { notify(await work()); }
    catch(e){ notify(e instanceof Error ? e.message : "Could not save changes. Please retry."); }
    finally { setBusy(false); }
  }
  async function rename(){
    const full_name = name.trim();
    const {error} = await supabase.auth.updateUser({data:{full_name}});
    if(error) throw error;
    const result = await supabase.from("profiles").update({full_name}).eq("id",id).select("id").single();
    if(result.error) throw Error("Account updated. Profile sync failed. Retry saving.");
    await refreshProfile();
    setName(full_name);
    return "Profile saved";
  }
  const displayName = profile?.full_name || user?.email?.split("@")[0] || "Developer";
  return <main className="dc-settings">
    <header><div><h1>Settings</h1><p>Manage your account and workspace.</p></div>
      <Link to="/app/code">Code workspace <ArrowUpRight/></Link></header>
    <div className="dc-settings-grid">
      <nav aria-label="Settings sections">{tabs.map(({id:key,label,icon:Icon})=>
        <button key={key} aria-current={tab.id===key?"page":undefined} onClick={()=>{notify("");setParams({tab:key});}}>
          <Icon/>{label}<ChevronRight/></button>)}</nav>
      <section>
        <div className="dc-section-head"><div><h2>{tab.label}</h2><p>{tab.intro}</p></div>
          {local && <small>On this browser</small>}</div>
        {tab.id==="account" && <>
          <div className="dc-identity">
            {profile?.avatar_url ? <img src={profile.avatar_url} referrerPolicy="no-referrer" alt=""/> : <b>{displayName[0].toUpperCase()}</b>}
            <div><h3>{displayName}</h3><p>{user?.email}</p></div>
          </div>
          <form onSubmit={e=>{e.preventDefault();void action(rename);}}>
            <label htmlFor="dc-name">Display name</label>
            <div><input id="dc-name" autoComplete="name" required maxLength={70} value={name} onChange={e=>{setName(e.target.value);notify("");}}/>
              <button className="dc-save" disabled={busy || !name.trim() || name.trim()===profile?.full_name}><Check/>Save name</button></div>
          </form>
          <Row title="Account role"><span>{profile?.role ?? "Unavailable"}</span></Row>
          <Row title="Member since"><span>{date(profile?.created_at || user?.created_at)}</span></Row>
          <Row title="Email verification"><span>{user?.email_confirmed_at ? "Verified" : "Pending"}</span></Row>
        </>}
        {tab.id==="preferences" && <>
          <h3>System design</h3>
          {pick("architecture","Architecture style","Used when your architecture brief leaves the style open.")}
          {pick("deployment","Deployment target","Preferred infrastructure for the architecture generator.")}
          <h3>Data & interfaces</h3>
          {pick("dialect","Database dialect","Starting SQL dialect in Database Designer.")}
          {pick("api","OpenAPI quick download","File format for the API preview download button.")}
        </>}
        {tab.id==="editor" && <>
          <pre className="dc-code-sample" style={{fontSize:prefs.font+"px",whiteSpace:prefs.wrap?"pre-wrap":"pre"}}>{["export function build(project) {"," ".repeat(Number(prefs.indent))+"return project.artifacts.filter(item => item.ready);","}"].map((line,i)=>
            <div key={i}>{prefs.numbers && <span>{i+1}   </span>}{line}</div>)}</pre>
          {pick("font","Font size","Code workspace editor text."," px")}
          {pick("indent","Indentation","Width of each indentation level."," spaces")}
          {toggle("wrap","Wrap long lines","Keep long lines inside the editor.")}
          {toggle("numbers","Line numbers","Show the line number gutter.")}
        </>}
        {tab.id==="runner" && <>
          <h3>Execution</h3>
          {pick("runner","Test environment",isolatedAvailable ? "Offline containers have 1 CPU and 768 MB of memory. Browser runs have network access." :
            "This deployment supports network-enabled browser runs. Offline containers require the isolated runner service.")}
          {pick("timeout","Test timeout","Includes startup and dependency installation."," seconds")}
          {pick("preview","Preview lifetime","Stop the browser preview automatically."," minutes")}
          {toggle("coverage","Code coverage","Collect Istanbul coverage by default for new runs.")}
          <h3>Console & privacy</h3>
          {toggle("follow","Follow output","Scroll to the latest output while running.")}
          {toggle("storeLogs","Save detailed reports","Include console output, failures and coverage in future test history. Turn off to retain only status and totals.")}
        </>}
        {tab.id==="billing" && <Usage/>}
        {tab.id==="security" && <>
          <Row title="Sign-in providers"><span>{user?.identities?.map(i=>i.provider).join(", ") || user?.app_metadata?.provider || "Unavailable"}</span></Row>
          <Row title="Last sign-in"><span>{date(user?.last_sign_in_at)}</span></Row>
          <Row title="Other sessions" note="Revoke other sessions while keeping this browser signed in.">
            <button disabled={busy} onClick={()=>{ if(confirm("Sign out other sessions?")) void action(async()=>{
              const {error}=await supabase.auth.signOut({scope:"others"});
              if(error) throw error;
              return "Other sessions revoked. Existing access tokens may remain active until expiry.";
            }); }}>Sign out others</button>
          </Row>
          <Row title="Sign out everywhere" note="Includes this browser.">
            <button className="dc-danger" disabled={busy} onClick={()=>{if(confirm("Sign out of DevCanvas everywhere?")) void action(async()=>{
              await signOut(); navigate("/"); return "";
            });}}>Sign out</button>
          </Row>
        </>}
        {local && <footer><span>Changes save automatically.</span><button onClick={()=>{
          if(confirm("Reset generator, editor and runner preferences on this browser?")) save({...defaults});
        }}><RotateCcw/>Reset all preferences</button></footer>}
        <p role="status">{busy ? "Saving…" : notice}</p>
      </section>
    </div>
  </main>;
}
