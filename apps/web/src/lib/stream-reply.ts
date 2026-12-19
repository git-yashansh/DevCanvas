import {localReply} from "../../../../supabase/functions/_shared/chat-policy";
import { supabase } from "@/lib/supabase";
import type { ChatMessage } from "@types-pkg/index";

export async function streamReply(
  history: ChatMessage[], question: string, projectId: string | undefined, scope: string,
  signal: AbortSignal, onText: (value: string) => void,
) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in again to continue.");
  const redirect = localReply(question);
  if (redirect) return {answer:redirect,tokens:0,truncated:false};
  const messages = [{ role: "user", content: question }];
  let remaining = 12000 - question.length;
  for (const message of history.slice().reverse()) {
    if (message.role === "system") continue;
    if (message.content.length > remaining || messages.length >= 10) break;
    messages.unshift({ role: message.role, content: message.content });
    remaining -= message.content.length;
  }
  const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/chat-stream", {
    signal, method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session.access_token,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ messages, projectId, scope }),
  });
  if (!response.ok || !response.body) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || "Unable to connect to DevCanvas AI.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let partial = "";
  let answer = "";
  let finish = "";
  let tokens = 0;
  let lastPaint = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (partial + value).split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.text) answer += event.text;
      if (event.finish) {
        finish = event.finish;
        tokens = event.tokens;
      }
    }
    if (performance.now() - lastPaint > 110) {
      lastPaint = performance.now();
      onText(answer);
    }
  }
  onText(answer);
  if (!answer.trim() || !["STOP", "MAX_TOKENS"].includes(finish)) throw new Error("The response was interrupted. Retry this question.");
  return { answer, tokens, truncated: finish === "MAX_TOKENS" };
}
