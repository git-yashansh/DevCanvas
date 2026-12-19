import { useMemo } from "react";
import { before, type Cursor } from "./pagination";
import { useMutation, useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { ChatMessage } from "@types-pkg/index";

export const chatKeys = {
  messages: (projectId: string, general = false) => ["chat", general ? "general" : "messages", projectId] as const,
};

interface MessagePage {
  items: ChatMessage[];
  next?: Cursor;
}

export function useChatMessages(projectId: string | undefined, general = false) {
  const query = useInfiniteQuery({
    queryKey: chatKeys.messages(projectId ?? "", general),
    enabled: !!projectId,
    initialPageParam: null as Cursor | null,
    queryFn: async ({ pageParam, signal }): Promise<MessagePage> => {
      if (!projectId) return { items: [] };
      const request = supabase.from(general ? "general_messages" : "chat_messages")
        .select(general ? "id, project_id:thread_id, role, content, created_at" : "id, project_id, role, content, created_at")
        .eq(general ? "thread_id" : "project_id", projectId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false }).limit(41);
      if (pageParam) request.or(before(pageParam));
      const { data, error } = await request.abortSignal(signal);
      if (error) throw error;
      return { items: data.slice(0, 40), next: data.length > 40 ? data[39] : undefined };
    },
    getNextPageParam: page => page.next,
  });
  const messages = useMemo(() => query.data?.pages.flatMap(page => page.items).reverse(), [query.data]);
  return { ...query, data: messages };
}

export interface SendMessageInput {
  projectId: string;
  content: string;
  role?: "user" | "assistant";
}

export function useSendMessage(general = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, content, role = "user" }: SendMessageInput) => {
      const { data, error } = await supabase
        .from(general ? "general_messages" : "chat_messages")
        .insert({ [general ? "thread_id" : "project_id"]: projectId, role, content })
        .select(general ? "id, project_id:thread_id, role, content, created_at" : "id, project_id, role, content, created_at")
        .single();
      if (error) throw error;
      return data as ChatMessage;
    },
    onSuccess: async (data) => {
      if (general) void qc.invalidateQueries({ queryKey: ["threads"] });
      const queryKey = chatKeys.messages(data.project_id, general);
      if (!qc.getQueryData(queryKey)) {
        await qc.invalidateQueries({ queryKey });
        return;
      }
      await qc.cancelQueries({ queryKey });
      qc.setQueryData<InfiniteData<MessagePage>>(queryKey, history => {
        if (!history || history.pages[0].items.some(item => item.id === data.id)) return history;
        const [latest, ...older] = history.pages;
        return { ...history, pages: [{ ...latest, items: [data, ...latest.items] }, ...older] };
      });
    },
  });
}

export function useDeleteChatMessages(general = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      const { error } = await supabase
        .from(general ? "general_messages" : "chat_messages")
        .delete()
        .eq(general ? "thread_id" : "project_id", projectId);
      if (error) throw error;
    },
    onSuccess: async (_data, projectId) => {
      const queryKey = chatKeys.messages(projectId, general);
      await qc.cancelQueries({ queryKey });
      qc.setQueryData<InfiniteData<MessagePage>>(queryKey, { pages: [{ items: [] }], pageParams: [null] });
      if (general) {
        await qc.cancelQueries({ queryKey: ["threads"] });
        qc.setQueryData<{ thread_id: string }[]>(["threads"], rows => rows?.filter(row => row.thread_id !== projectId));
        void qc.invalidateQueries({ queryKey: ["threads"] });
      }
      void qc.invalidateQueries({ queryKey });
    },
  });
}
