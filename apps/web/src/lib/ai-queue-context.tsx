import { createContext, useContext, useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { LRUCache } from "@/lib/algorithms";

import { useAuth } from "@/lib/auth-context";

export type AIStatus = "idle" | "queued" | "running" | "ratelimited" | "success" | "error" | "timeout";

interface AIQueueContextValue {
  enqueue: <T = any>(endpoint: string, prompt: string, bodyData?: any, dedupeKey?: string) => Promise<T>;
  getTaskStatus: (key: string) => AIStatus;
}

const AIQueueContext = createContext<AIQueueContextValue | undefined>(undefined);

export function AIQueueProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [responses] = useState(() => new LRUCache<string, unknown>(20));
  const [statuses] = useState(() => new LRUCache<string, AIStatus>(100));
  const [active] = useState(() => new Map<string, Promise<unknown>>());
  const tail = useRef<Promise<void>>(Promise.resolve());
  const lifetime = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const enqueue = useCallback(<T = any,>(
    endpoint: string, prompt: string, bodyData?: unknown, dedupeKey?: string,
  ): Promise<T> => {
    const scope = lifetime.current.signal;
    if (!userId || scope.aborted) return Promise.reject(new Error("Session ended."));
    const body = JSON.stringify({ prompt, ...(bodyData ?? {}) });
    const key = JSON.stringify([userId, endpoint, body, dedupeKey]);
    const statusKey = dedupeKey ?? key;
    const cached = endpoint === "analyze-repository" ? null : responses.get(key);
    if (cached !== null) return Promise.resolve(cached as T);
    const existing = active.get(key);
    if (existing) return existing as Promise<T>;

    const queuedAt = performance.now();
    statuses.put(statusKey, "queued");
    const run = async () => {
      const controller = new AbortController();
      const cancel = () => controller.abort();
      scope.addEventListener("abort", cancel);
      const startedAt = performance.now();
      performance.measure("devcanvas.ai.queue", { start: queuedAt, end: startedAt });
      const timer = window.setTimeout(cancel, 180000);
      try {
        scope.throwIfAborted();
        statuses.put(statusKey, "running");
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || session.user.id !== userId) throw new Error("Session changed. Please sign in again.");
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${endpoint}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body,
          signal: controller.signal,
        });
        if (!res.ok) {
          if (res.status === 429) statuses.put(statusKey, "ratelimited");
          const issue = await res.json().catch(() => null);
          if (res.status === 401) throw Error("Your session has expired. Sign in and retry.");
          if (res.status === 429) throw Error("The request limit was reached. Please retry later.");
          throw Error(typeof issue?.error === "string" ? issue.error : "Generation failed (" + res.status + "). Please retry.");
        }
        const result = await res.json();
        controller.signal.throwIfAborted();
        if (endpoint !== "analyze-repository") responses.put(key, result);
        statuses.put(statusKey, "success");
        return result as T;
      } catch (error) {
        if (controller.signal.aborted && !scope.aborted) {
          statuses.put(statusKey, "timeout");
          throw new Error("Request timed out after 3 minutes. Please try again.");
        }
        if (statuses.get(statusKey) !== "ratelimited") statuses.put(statusKey, "error");
        throw error;
      } finally {
        window.clearTimeout(timer);
        scope.removeEventListener("abort", cancel);
        active.delete(key);
        performance.measure("devcanvas.ai.request", { start: startedAt, detail: { endpoint, status: statuses.get(statusKey) } });
      }
    };

    const request = tail.current.then(run);
    active.set(key, request);
    // A rejected task must not block the next request.
    tail.current = request.then(() => undefined, () => undefined);
    return request;
  }, [userId, active, responses, statuses]);

  const getTaskStatus = useCallback((key: string): AIStatus => statuses.get(key) ?? "idle", [statuses]);

  return (
    <AIQueueContext.Provider value={{ enqueue, getTaskStatus }}>
      {children}
    </AIQueueContext.Provider>
  );
}

export function useAIQueue() {
  const context = useContext(AIQueueContext);
  if (context === undefined) {
    throw new Error("useAIQueue must be used within an AIQueueProvider");
  }
  return context;
}
