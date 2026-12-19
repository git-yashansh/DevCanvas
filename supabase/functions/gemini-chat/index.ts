import { chatPolicy, localReply, recent, answerBudget } from "../_shared/chat-policy.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { callGemini, corsHeaders, AIServiceError } from "../_shared/ai-service.ts";

interface ChatRequest {
  messages: { role: "user" | "assistant" | "system"; content: string }[];
  context?: string;
  mode?: "ui";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header.", code: "UNAUTHORIZED" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized.", code: "UNAUTHORIZED" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body: ChatRequest = await req.json();
    if (!body.messages || !Array.isArray(body.messages) || body.messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Messages array is required.", code: "BAD_REQUEST" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const last = body.messages[body.messages.length-1];
    if (last?.role !== "user" || !body.messages.every(m=>typeof m?.content==="string" && ["assistant","user"].includes(m.role)) || !last.content.trim()) {
      return Response.json({error:"Invalid conversation."},{status:400,headers:corsHeaders});
    }
    const reply=localReply(last.content);
    if(reply) return Response.json({reply},{headers:corsHeaders});
    const contents=recent(body.messages).map(m=>({
      role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]
    }));
    const geminiRes = await callGemini({
      instruction:chatPolicy,
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: body.mode === "ui" ? 8192 : answerBudget(last.content),
        topP: 0.95,
      },
    });

    return new Response(
      JSON.stringify({ reply: geminiRes.reply }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const status = err instanceof AIServiceError ? err.status : 500;
    const code = err instanceof AIServiceError ? err.code : "INTERNAL_ERROR";
    return new Response(
      JSON.stringify({ 
        error: err instanceof Error ? err.message : "Internal error.", 
        code 
      }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

