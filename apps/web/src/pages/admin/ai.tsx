import { useAdminAnalytics } from "@/services/admin/hooks";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export function AdminAiOperationsPage() {
  const query = useAdminAnalytics();
  const usage = useQuery({
    queryKey: ["admin", "chat-usage"],
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_usage")
        .select("id,created_at,model,tokens,duration_ms")
        .order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });
  return (
    <section className="p-6 lg:p-10 space-y-5">
      <h1 className="text-2xl font-bold">AI generation activity</h1>
      <p>Recorded generation events in the analytics dataset, grouped by generator.</p>
      {query.isLoading ? <p role="status">Loading activity...</p> : query.isError ? <p role="alert">Activity unavailable.</p> :
        query.data?.generatorUsage.length ? <ul className="divide-y divide-white/10">
          {query.data.generatorUsage.map(row => <li key={row.generator} className="flex justify-between py-3"><span>{row.generator}</span><strong>{row.count}</strong></li>)}
        </ul> : <p>No generation events recorded.</p>}
      <h2 className="text-xl font-semibold">Recent AI chat usage</h2>
      {usage.isLoading ? <p role="status">Loading usage...</p> : usage.isError ? <p role="alert">Usage unavailable.</p> :
        usage.data?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <caption className="pb-3 text-left text-neutral-400">Latest 20 streamed responses with provider-reported token usage</caption>
              <thead><tr><th>Time</th><th>Model</th><th>Tokens</th><th>Duration</th></tr></thead>
              <tbody>{usage.data.map(row => (
                <tr key={row.id} className="border-t border-white/10">
                  <td className="py-3 pr-4">{new Date(row.created_at).toLocaleString()}</td>
                  <td className="pr-4">{row.model}</td>
                  <td className="pr-4">{row.tokens.toLocaleString()}</td>
                  <td>{(row.duration_ms / 1000).toFixed(2)} s</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p>No chat usage recorded yet.</p>}
      <button type="button" className="underline" onClick={() => {
        void query.refetch();
        void usage.refetch();
      }}>Refresh activity</button>
    </section>
  );
}
