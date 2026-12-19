import { useLayoutEffect, useRef, type RefObject } from "react";
import type { useChatMessages } from "@/lib/queries/chat";

type History = ReturnType<typeof useChatMessages>;

export function useChatPosition(ref: RefObject<HTMLDivElement>, projectId: string, latest?: string) {
  useLayoutEffect(() => {
    const viewport = ref.current;
    if (viewport && latest) viewport.scrollTop = viewport.scrollHeight;
  }, [ref, projectId, latest]);
}

export function ChatHistory({ history, viewport }: {
  history: History;
  viewport: RefObject<HTMLDivElement>;
}) {
  const previousHeight = useRef<number | null>(null);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element || history.isFetchingNextPage || previousHeight.current === null) return;
    element.scrollTop += element.scrollHeight - previousHeight.current;
    previousHeight.current = null;
  }, [history.isFetchingNextPage, history.data, viewport]);

  if (!history.hasNextPage && !history.isError) return null;
  return (
    <button type="button" className="mx-auto block text-xs text-neutral-400 hover:text-white"
      disabled={history.isFetching}
      onClick={() => {
        if (!history.hasNextPage) return void history.refetch();
        previousHeight.current = viewport.current?.scrollHeight ?? null;
        void history.fetchNextPage();
      }}>
      {history.isFetching ? "Loading..." : history.isError ? "Retry loading messages" : "Load older messages"}
    </button>
  );
}
