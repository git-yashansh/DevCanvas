import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { AIServiceError, corsHeaders } from "../_shared/ai-service.ts";
import { generate } from "./generate.ts";
import { editable, stages, type Files } from "./scaffold.ts";

const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
  auth:{autoRefreshToken:false,persistSession:false}
});
const json=(body:object,status=200)=>Response.json(body,{status,headers:{...corsHeaders,"Cache-Control":"no-store"}});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response(null,{headers:corsHeaders});
  if(req.method!=="POST")return json({error:"POST required."},405);
  const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return json({error:"Sign in required."},401);
  const {data:{user}}=await db.auth.getUser(token);
  if(!user)return json({error:"Sign in again."},401);
  const body=await req.json().catch(()=>null);
  const instruction=typeof body?.message==="string"?body.message.trim():"";
  if(!uuid.test(body?.projectId)||!uuid.test(body?.requestId)||!Number.isSafeInteger(body?.revision)||body.revision<0||
    !instruction || instruction.length>4000)return json({error:"Check project, checkpoint and message (up to 4,000 characters)."},400);
  const target=body.projectId, actor=user.id, request_id=body.requestId, previous=body.revision;
  const {data:project,error}=await db.from("projects").select("name,description,architecture,database_schema,api_spec,security_report,documentation,deployment_plan")
    .eq("owner_id",actor).eq("id",target).single();
  if(error||!project)return json({error:"Project unavailable."},404);
  if(stages.some(key=>!project[key]) || typeof project.database_schema?.sql!=="string" || !project.database_schema.sql.trim())
    return json({error:"Finish the six designs and save a database schema with SQL first."},409);
  const [jobs,history,snapshot]=await Promise.all([
    db.from("generation_jobs").select("status").eq("project_id",target).order("created_at",{ascending:false}).limit(1),
    db.from("builder_messages").select("prompt,answer").eq("project_id",target).order("revision",{ascending:false}).limit(3),
    previous ? db.from("project_snapshots").select("files").eq("project_id",target).eq("revision",previous).single() : {data:{files:{}},error:null}
  ]);
  if(jobs.error||history.error||snapshot.error)return json({error:"Reload the current checkpoint."},409);
  if(jobs.data?.[0]?.status==="running")return json({error:"Wait for blueprint generation to finish."},409);
  const files:Files=snapshot.data!.files;
  const initial=!history.data?.length;
  if(initial && previous && !body.confirmReplace)return json({error:"Confirm replacing the application files in a new checkpoint."},409);
  if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[\w]{20,}|(?:api[_-]?key|password|secret|token)["']?\s*[:=]\s*["'][^"']{8,}["']/i.test(
    [instruction,project.description,...editable.map(p=>files[p])].join("\n")))
    return json({error:"Remove possible credentials from your request or source first."},400);
  const {data:reservation,error:limitError}=await db.rpc("reserve_builder",{actor,target,request_id,previous});
  if(limitError)return json({error:"Could not check usage. Retry shortly."},503);
  if(reservation==="limit")return json({error:"Five free Builder messages used. Resets at midnight UTC."},429);
  if(reservation!=="reserved")return json({error:reservation==="busy"?"A build is already running.":"Refresh the workspace before continuing."},409);

  let tokens_in:number|null=null,tokens_out:number|null=null,tokens_total:number|null=null;
  try{
    const result=await generate(project,files,instruction,history.data!.reverse(),initial,usage=>{
      if(usage?.promptTokenCount!=null)tokens_in=(tokens_in??0)+usage.promptTokenCount;
      if(usage?.candidatesTokenCount!=null)tokens_out=(tokens_out??0)+usage.candidatesTokenCount;
      if(usage?.totalTokenCount!=null)tokens_total=(tokens_total??0)+usage.totalTokenCount;
    });
    const saved=await db.rpc("finish_builder",{request_id,actor,contents:result.files,instruction,reply:result.answer,changed:result.paths,tokens_in,tokens_out,tokens_total});
    if(saved.error)throw Error("Checkpoint could not be saved. Reload to check for concurrent edits.");
    return json({revision:saved.data,files:result.files,answer:result.answer,paths:result.paths,totalTokens:tokens_total});
  }catch(e){
    await db.from("builder_runs").update({status:"failed",input_tokens:tokens_in,output_tokens:tokens_out,total_tokens:tokens_total})
      .eq("id",request_id).eq("owner_id",actor).eq("status","running");
    return json({error:e instanceof AIServiceError?"AI provider unavailable. Retry shortly.":e instanceof Error?e.message:"Build failed."},422);
  }
});
