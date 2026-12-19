import { useLocation, Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { moduleKeys, modules, validModule, type LocalDesign, type Module } from "./modules";
import { counterpart, planFor, type Overrides } from "./hybrid";
import type { Architecture } from "@/lib/types/architecture";
import type { DatabaseSchema } from "@/lib/types/database-schema";

const modes = ["Gemini + ML","Cloud AI","Local neural model"] as const;
export function useDesignMode(prompt:string, dialect:LocalDesign["dialect"], busy:boolean, projectId:string|null, destination:"database"|"architecture") {
  const state=useLocation().state;
  const handoff=state?.design;
  const incoming:LocalDesign|undefined = handoff?.version===1 && Array.isArray(handoff.modules) &&
    handoff.modules.every(validModule) && ["postgresql","mysql","sqlite"].includes(handoff.dialect) ? handoff : undefined;
  const [mode,setMode]=useState<typeof modes[number]>(incoming && !state?.hybrid ? "Local neural model" : "Gemini + ML");
  const hybrid=mode==="Gemini + ML";
  const local=mode==="Local neural model";
  const [model,setModel]=useState<typeof import("./predict")>();
  const [failed,setFailed]=useState(false);
  const [choices,setChoices]=useState<Overrides>(()=>({
    added: incoming && Array.isArray(handoff.pinned) ? handoff.pinned.filter(validModule) : [],
    removed: incoming && Array.isArray(handoff.excluded) ? handoff.excluded.filter(validModule) : []
  }));
  const [carried,carry]=useState(incoming?.modules);
  useEffect(()=>{
    if ((local || hybrid) && !model) import("./predict").then(setModel).catch(()=>setFailed(true));
  },[local,hybrid,model]);
  const predicted=useMemo(()=>carried ?? model?.predict(prompt) ?? [],[model,prompt,carried]);
  const enabled=moduleKeys.filter(k=>!choices.removed?.includes(k) && (predicted.includes(k)||choices.added?.includes(k)));
  const plan:LocalDesign={version:1,modules:enabled,dialect:destination==="database" && incoming ? incoming.dialect : dialect};
  function toggle(key:Module) {
    const active=enabled.includes(key);
    setChoices({added:moduleKeys.filter(k=>k===key?!active:choices.added?.includes(k)),
      removed:moduleKeys.filter(k=>k===key?active:choices.removed?.includes(k))});
  }
  function reset() {carry(undefined);setChoices({});}
  async function reviewed(brief:string) {
    const result=await planFor(brief,plan.dialect,choices);
    if (carried && brief===prompt) result.modules=enabled;
    else carry(undefined);
    return result;
  }
  const controls=<fieldset disabled={busy} className="flex min-w-0 flex-col gap-2 text-sm">
    <div className="flex flex-wrap gap-2" aria-label="Generation mode">
      {modes.map(label=><button type="button" key={label} aria-pressed={mode===label}
        onClick={()=>setMode(label)} className="rounded-lg border border-white/10 px-3 py-1.5 text-neutral-400 aria-pressed:border-emerald-400/40 aria-pressed:bg-emerald-400/10 aria-pressed:text-emerald-200">{label}</button>)}
    </div>
    {(hybrid || local) && <div className="rounded-xl border border-white/10 bg-black/20 p-3">
      <p className="text-neutral-200">Review modules · {enabled.length} selected</p>
      <p className="my-2 text-xs leading-5 text-neutral-400">
        {hybrid ? "The local model suggests modules. Gemini receives your reviewed brief, module choices and related design structure to generate a custom design. Your selections carry through follow-up questions." :
          "A small neural network trained on synthetic English briefs suggests modules. Templates build the design in your browser. The cloud interview is skipped."}
      </p>
      {failed ? <p role="alert">Model unavailable. Reload or choose Cloud AI.</p> :
        !model ? <p role="status">Loading model…</p> : !enabled.length && prompt.trim() &&
          <p>{hybrid?"No matching modules. Gemini can design directly from your brief.":"Choose at least one module below."}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">{moduleKeys.map(k=>
        <button type="button" key={k} title={modules[k][1]} aria-pressed={enabled.includes(k)}
          onClick={()=>toggle(k)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-neutral-400 aria-pressed:border-emerald-400/40 aria-pressed:text-emerald-200 aria-pressed:bg-emerald-400/10">
          {enabled.includes(k) ? "✓ " : "+ "}{modules[k][0]}
        </button>)}</div>
      {(carried || choices.added?.length || choices.removed?.length) ? <button type="button" onClick={reset} className="mt-3 text-xs text-emerald-300">Reset to model suggestions</button> : null}
    </div>}
  </fieldset>;
  function related(artifact?:Architecture|DatabaseSchema|null) {
    const design=artifact?.hybridDesign ?? artifact?.localDesign;
    if (!design) return null;
    return <Link className="text-sm font-medium text-emerald-300" to={"/app/"+destination+(projectId?"?projectId="+encodeURIComponent(projectId):"")}
      state={{design,brief:prompt,hybrid:!!artifact?.hybridDesign,context:counterpart(artifact)}}>Use these modules in {destination==="database"?"Database Designer":"Architecture Generator"} →</Link>;
  }
  return {local,hybrid,plan,controls,related,incoming,reset,reviewed,
    context:incoming && typeof state.context==="string" ? state.context.slice(0,3000) : "",
    brief:incoming && typeof state.brief==="string" ? state.brief : ""};
}
