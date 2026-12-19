import { before, type Cursor } from "./pagination";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import type { Project, ProjectStatus } from "@types-pkg/index";

export const projectKeys = {
  all: ["projects"] as const,
  list: () => [...projectKeys.all, "list"] as const,
  detail: (id: string) => [...projectKeys.all, "detail", id] as const,
};

export interface CreateProjectInput {
  name: string;
  description?: string;
  tags?: string[];
  specification?: any;
}

export function useProjectCount() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.list(), "count", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("projects")
        .select("id", { head: true, count: "exact" });
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export type ProjectSummary = Pick<Project,
  "id" | "name" | "description" | "status" | "tags" | "created_at" | "updated_at" |
  "architecture" | "database_schema" | "api_spec" | "security_report" | "documentation" | "deployment_plan"
>;

async function readProjects(cursor: Cursor | null, limit: number) {
  function read(table: string) {
    const query = supabase.from(table)
      .select("id,name,description,status,tags,created_at,updated_at,architecture,database_schema,api_spec,security_report,documentation,deployment_plan")
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit);
    return cursor ? query.or(before(cursor)) : query;
  }
  let result = await read("project_summaries");
  if (result.error?.code === "PGRST205" || result.error?.code === "42P01") {
    result = await read("projects");
  }
  if (result.error) throw result.error;
  return result.data as ProjectSummary[];
}

export function useProjectPages() {
  return useInfiniteQuery({
    queryKey: [...projectKeys.list(), "pages"],
    initialPageParam: null as Cursor | null,
    queryFn: async ({ pageParam }) => {
      const rows = await readProjects(pageParam, 19);
      const last = rows[17];
      const next = rows.length > 18 ? { id: last.id, created_at: last.created_at } : undefined;
      return { items: rows.slice(0, 18), next };
    },
    getNextPageParam: page => page.next,
  });
}

// Workspace totals, settings usage and the chat picker need the full summary list.
export function useProjects() {
  return useQuery({
    queryKey: projectKeys.list(),
    queryFn: async () => {
      const rows: ProjectSummary[] = [];
      while (true) {
        const page = await readProjects(rows.at(-1) ?? null, 250);
        rows.push(...page);
        if (page.length < 250) return rows;
      }
    },
  });
}

export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: projectKeys.detail(id ?? ""),
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Project | null;
    },
    enabled: !!id,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProjectInput) => {
      const { data, error } = await supabase
        .from("projects")
        .insert({
          name: input.name,
          description: input.description ?? null,
          tags: input.tags ?? [],
          status: "active",
          specification: input.specification ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as Project;
    },
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(project.id), project);
      qc.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...patch
    }: Partial<Project> & { id: string }) => {
      const { data, error } = await supabase
        .from("projects")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Project;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: projectKeys.list() });
      qc.invalidateQueries({ queryKey: projectKeys.detail(data.id) });
    },
  });
}

export function confirmProjectDeletion(name: string) {
  return window.confirm(`Permanently delete the entire project "${name}"? Its messages, generated files, checkpoints and test history will be deleted. This cannot be undone.`);
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("projects").delete().eq("id", id).select("id").single();
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      qc.removeQueries({queryKey:projectKeys.detail(id)});
      qc.removeQueries({queryKey:["chat","messages",id]});
      qc.setQueryData<ProjectSummary[]>(projectKeys.list(), rows => rows?.filter(row => row.id !== id));
      qc.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}

export function useUpdateProjectStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ProjectStatus }) => {
      const { data, error } = await supabase
        .from("projects")
        .update({ status })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Project;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: projectKeys.list() });
      qc.invalidateQueries({ queryKey: projectKeys.detail(data.id) });
    },
  });
}
