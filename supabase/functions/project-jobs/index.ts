import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "../_shared/ai-service.ts";
import { checkDesign } from "../_shared/design-checks.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const stages = [
  ["generate-architecture", "architecture", "architecture"],
  ["generate-database-schema", "schema", "database_schema"],
  ["generate-api-spec", "spec", "api_spec"],
  ["analyze-security", "analysis", "security_report"],
  ["generate-documentation", "doc", "documentation"],
  ["generate-deployment-plan", "plan", "deployment_plan"],
];
type Job = { id: string; project_id: string; owner_id: string; attempt: string; stage: number; prompt: string };

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

async function execute(job: Job, authorization: string) {
  const headers = { Authorization: authorization, apikey: Deno.env.get("SUPABASE_ANON_KEY")!, "Content-Type": "application/json" };
  let failure = "Generation interrupted. Resume to continue.";
  try {
    const { data: project } = await db.from("projects").select("*")
      .eq("owner_id", job.owner_id).eq("id", job.project_id).single();
    if (!project) throw new Error();
    const context = stages.slice(0, job.stage).map(([, , field]) =>
      field + ": " + JSON.stringify(project[field] ?? null).slice(0, 4000)
    );
    const [endpoint, result] = stages[job.stage];
    const response = await fetch(url + "/functions/v1/" + endpoint, {
      method: "POST", headers, signal: AbortSignal.timeout(110000),
      body: JSON.stringify({ prompt: [job.prompt, ...context].join("\n\n"), dialect: "postgresql" }),
    });
    if (!response.ok) {
      failure = "Generator returned " + response.status + ". Resume to retry this stage.";
      throw new Error();
    }
    const artifact = (await response.json())[result];
    if (!artifact) throw new Error();
    if (result==="architecture" || result==="schema") {
      const issue=checkDesign(result,artifact);
      if (issue) {
        failure=issue+" Resume to regenerate this stage.";
        throw new Error();
      }
    }
    const { data: saved, error } = await db.rpc("publish_generation_stage", {
      job_id: job.id, token: job.attempt, position_index: job.stage, artifact,
    });
    if (error) throw error;
    if (!saved || job.stage + 1 === stages.length) return;
    // Each stage gets its own execution window. Forward the session only in memory.
    const next = await fetch(url + "/functions/v1/project-jobs", {
      method: "POST", headers, signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ action: "advance", id: job.id, attempt: job.attempt, stage: job.stage + 1 }),
    });
    if (!next.ok) throw new Error();
  } catch {
    await db.from("generation_jobs").update({ status: "failed", error: failure, updated_at: new Date().toISOString() })
      .eq("id", job.id).eq("attempt", job.attempt).eq("status", "running");
  }
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authorization = req.headers.get("Authorization") ?? "";
  const { data: { user } } = await db.auth.getUser(authorization.replace(/^Bearer /i, ""));
  if (!user) return reply({ error: "Sign in again." }, 401);
  const body = await req.json().catch(() => null);
  if (!body) return reply({ error: "Invalid request." }, 400);
  const now = new Date().toISOString();
  if (body.action === "start") {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < 10 || prompt.length > 50000) return reply({ error: "Use 10 to 50,000 characters." }, 400);
    const { data: project } = await db.from("projects").select("id")
      .eq("id", body.projectId).eq("owner_id", user.id).single();
    if (!project) return reply({ error: "Project unavailable." }, 404);
    const { data, error } = await db.from("generation_jobs")
      .insert({ project_id: project.id, owner_id: user.id, prompt }).select().single();
    if (error) return reply({ error: "Could not start. Check for an active job." }, 409);
    EdgeRuntime.waitUntil(execute(data, authorization));
    return reply({ id: data.id }, 202);
  }
  const { data: job } = await db.from("generation_jobs").select("*").eq("id", body.id).eq("owner_id", user.id).single();
  if (!job) return reply({ error: "Job unavailable." }, 404);
  const cancel = body.action === "cancel" && job.status === "running";
  const advance = body.action === "advance" && job.status === "running"
    && job.attempt === body.attempt && job.stage === body.stage && job.stage > 0;
  const retry = body.action === "retry" && (["failed", "cancelled"].includes(job.status)
    || (job.status === "running" && Date.now() - Date.parse(job.updated_at) > 150000));
  if (!cancel && !advance && !retry) return reply({ error: "Job state changed." }, 409);
  if (retry) {
    const { data: latest } = await db.from("generation_jobs").select("id")
      .eq("project_id", job.project_id).order("created_at", { ascending: false }).limit(1).single();
    if (latest?.id !== job.id) return reply({ error: "A newer generation exists." }, 409);
  }
  const { data } = await db.from("generation_jobs").update({
    status: cancel ? "cancelled" : "running", attempt: crypto.randomUUID(),
    updated_at: now, attempts: job.attempts + Number(retry), error: null,
  }).eq("id", job.id).eq("attempt", job.attempt).eq("stage", job.stage).eq("status", job.status).select().single();
  if (!data) return reply({ error: "Job state changed." }, 409);
  if (!cancel) EdgeRuntime.waitUntil(execute(data, authorization));
  return reply({ id: data.id }, 202);
});
