import { supabase } from "@/lib/supabase";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectKeys } from "@/lib/queries/projects";
import { useEffect, useRef } from "react";

export const GENERATE_STEPS = [
  { key: "architecture", label: "System Architecture", field: "architecture" },
  { key: "database", label: "Database Schema", field: "database_schema" },
  { key: "api", label: "API Specification", field: "api_spec" },
  { key: "security", label: "Security Report", field: "security_report" },
  { key: "documentation", label: "Documentation Suite", field: "documentation" },
  { key: "deployment", label: "Deployment CI/CD", field: "deployment_plan" },
];


export async function runJob(action: "start" | "cancel" | "retry", projectId: string, prompt?: string, id?: string) {
  if (action==="start" && prompt) {
    const {projectPrompt} = await import("@/features/design-ml/hybrid");
    prompt = await projectPrompt(prompt);
  }
  const { error } = await supabase.functions.invoke("project-jobs", { body: { action, projectId, prompt, id } });
  if (error) {
    const details = await error.context?.json?.().catch(() => null);
    throw new Error(details?.error || "Could not reach the generation service. Check job history before retrying.");
  }
}

export function useGenerationJobs(projectId: string) {
  const client = useQueryClient();
  const key = ["generation-jobs", projectId];
  const jobs = useQuery({
    queryKey: key,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("generation_jobs")
        .select("id,status,stage,attempts,error,created_at,updated_at")
        .eq("project_id", projectId).order("created_at", { ascending: false }).limit(10);
      if (error) throw error;
      return data;
    },
    refetchInterval: query => query.state.data?.[0]?.status === "running" ? 3000 : false,
  });
  const current = jobs.data?.[0];
  const last = useRef("");
  useEffect(() => {
    if (!current) return;
    const revision = current.id + current.stage;
    if (last.current === revision) return;
    last.current = revision;
    if (current.stage) {
      void client.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      void client.invalidateQueries({ queryKey: projectKeys.list() });
    }
  }, [client, current, projectId]);
  const command = useMutation({
    mutationFn: ({ action, prompt }: { action: "start" | "cancel" | "retry"; prompt?: string }) =>
      runJob(action, projectId, prompt, current?.id),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
  return { jobs, current, command };
}
