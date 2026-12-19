import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/lib/supabase";
import {useAuth} from "@/lib/auth-context";

export type Usage = {used:number;pending:number;limit:number|null;tokens:number;input:number;output:number;unmetered:number;reset:string};
export const usageKey=["builder-usage"];
export function useBuilderUsage(){
  const {user}=useAuth();
  return useQuery({
    queryKey:[...usageKey,user?.id],enabled:!!user,
    queryFn:async()=>{
      const {data,error}=await supabase.rpc("builder_usage");
      if(error)throw error;
      return data as Usage;
    },
    retry:1,staleTime:15000,
    refetchInterval:q=>q.state.data?.pending?4000:Math.min(60000,Math.max(1500,Date.parse(q.state.data?.reset||"")-Date.now()||60000)),
  });
}
