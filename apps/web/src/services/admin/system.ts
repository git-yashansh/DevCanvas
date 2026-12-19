import { supabase } from "@/lib/supabase";
import type { SystemLog } from "./types";

export interface SystemStatus {
  name: string;
  status: string;
  check: string;
  speed: string;
}

export class SystemService {
  static async getSystemLogs(): Promise<SystemLog[]> {
    const { data, error } = await supabase
      .from("system_logs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data as SystemLog[]) || [];
  }

  static async getSystemStatuses(): Promise<SystemStatus[]> {
    const logs = await this.getSystemLogs();

    const latest = new Map<string, SystemLog>();
    for (const log of logs) {
      if (log.service && !latest.has(log.service)) latest.set(log.service, log);
    }
    return Array.from(latest.values(), log => ({
      name: log.service,
      status: log.status || "Unknown",
      check: log.message || "No message recorded",
      speed: new Date(log.created_at).toLocaleString(),
    }));
  }
}
