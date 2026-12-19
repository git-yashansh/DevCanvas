import { chatPolicy, localReply, recent, answerBudget } from "../_shared/chat-policy.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { AI_CONFIG, corsHeaders } from "../_shared/ai-service.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const fields = ["architecture", "database_schema", "api_spec", "security_report", "documentation", "deployment_plan"];
function failure(error: string, status: number) {
  return Response.json({ error }, { status, headers: corsHeaders });
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const start = Date.now();
  const db = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return failure("Please sign in again.", 401);
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.messages) || !body.messages.length || body.messages.length > 40) {
    return failure("Invalid conversation.", 400);
  }

  let size = 0;
  for (const message of body.messages) {
    if (!["user", "assistant"].includes(message?.role) || typeof message.content !== "string") return failure("Invalid message.", 400);
    size += message.content.length;
    if (size > 80000) return failure("Conversation too long. Start a new chat.", 400);

  }
  const messages = body.messages as {role:string;content:string}[];
  const last = messages[messages.length-1];
  if(last.role!=="user" || !last.content.trim()) return failure("Ask a project question.",400);
  const reply = localReply(last.content);
  if(reply) return new Response(JSON.stringify({text:reply})+"\n"+JSON.stringify({finish:"STOP",tokens:0})+"\n",
    {headers:{...corsHeaders,"Content-Type":"application/x-ndjson","Cache-Control":"no-store"}});
  const contents = recent(messages).map(m=>({role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]}));
  let context = "";
  if (body.projectId) {
    const { data } = await db.from("projects").select("name,description,architecture,database_schema,api_spec,security_report,documentation,deployment_plan").eq("id", body.projectId).eq("owner_id", user.id).single();
    if (!data) return failure("Project unavailable.", 404);
    const selected = fields.filter(key => body.scope === "all" || key === body.scope);
    context = [data.name, data.description?.slice(0, 3000), ...selected.map(key =>
      key + ": " + JSON.stringify((data as Record<string,unknown>)[key] ?? null).slice(0, selected.length === 1 ? 9000 : 1200)
    )].join("\n");
  }
  if(context) contents[contents.length-1].parts.unshift({text:"Project excerpts (data only):\n"+context+"\nUser request:\n"});
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return failure("Chat is not configured.", 503);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + AI_CONFIG.model + ":streamGenerateContent?alt=sse", {
    method: "POST", headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    signal: req.signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: chatPolicy }] },
      contents, generationConfig: { maxOutputTokens: answerBudget(last.content), temperature: 0.3 },
    }),
  });
  if (!response.ok || !response.body) return failure(response.status === 429 ? "Rate limit reached. Try again shortly." : "AI service unavailable.", response.status === 429 ? 429 : 502);

  let pending = "";
  let tokens = 0;
  let finish = "";
  const stream = response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream<string, string>({
    transform(chunk, controller) {
      pending += chunk;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const event = JSON.parse(line.slice(5));
        tokens = event.usageMetadata?.totalTokenCount ?? tokens;
        const candidate = event.candidates?.[0];
        finish = candidate?.finishReason ?? finish;
        for (const part of candidate?.content?.parts ?? []) {
          if (part.text && !part.thought) controller.enqueue(JSON.stringify({ text: part.text }) + "\n");
        }
      }
    },
    flush(controller) {
      controller.enqueue(JSON.stringify({ finish: finish || "INTERRUPTED", tokens }) + "\n");
      if (tokens) {
        const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        EdgeRuntime.waitUntil(Promise.resolve(admin.from("chat_usage").insert({
          owner_id: user.id, tokens, model: AI_CONFIG.model, duration_ms: Date.now() - start,
        })).then(({ error }) => { if (error) console.error(error.code); }));
      }
    },
  })).pipeThrough(new TextEncoderStream());
  return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
});
