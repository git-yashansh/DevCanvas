import { supabase } from "@/lib/supabase";

export interface DashboardMetrics {
  users: number;
  activeUsers24h: number;
  onlineUsers: number;
  projects: number;
  totalAiGenerations: number;
  todayAiRequests: number;
  totalTickets: number;
  openTickets: number;
  closedTickets: number;
  activeNotifications: number;
  featureFlagsCount: number;
  totalFeedback: number;
  avgRating: number | null;
  errorLogs: number;
}

export class AdminDashboardService {
  static async getMetrics(): Promise<{ metrics: DashboardMetrics; recentLogs: any[] }> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const { data: metrics, error } = await supabase.rpc("dashboard_metrics", {
      day_start: startOfToday.toISOString(),
    });
    if (!error) {
      const logs = await supabase.from("audit_logs")
        .select("id, action, entity, result, ip_address, created_at, profiles:actor_id(full_name, email)")
        .order("created_at", { ascending: false }).limit(5);
      if (logs.error) throw logs.error;
      return { metrics, recentLogs: logs.data };
    }
    // Support deployments where the database migration has not yet landed.
    if (error.code !== "PGRST202") throw error;
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const results = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gte("last_seen", dayAgo),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gte("last_seen", fiveMinsAgo),
      supabase.from("projects").select("*", { count: "exact", head: true }),
      supabase.from("chat_messages").select("*", { count: "exact", head: true }).eq("role", "assistant"),
      supabase.from("chat_messages").select("*", { count: "exact", head: true }).eq("role", "assistant").gte("created_at", startOfToday.toISOString()),
      supabase.from("support_tickets").select("*", { count: "exact", head: true }),
      supabase.from("support_tickets").select("*", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("support_tickets").select("*", { count: "exact", head: true }).eq("status", "closed"),
      supabase.from("notifications").select("*", { count: "exact", head: true }),
      supabase.from("feature_flags").select("*", { count: "exact", head: true }).eq("status", "enabled"),
      supabase.from("user_feedback").select("rating", { count: "exact" }),
      supabase.from("system_logs").select("*", { count: "exact", head: true }).eq("level", "error"),
      supabase.from("audit_logs").select("id, action, entity, result, ip_address, created_at, profiles:actor_id(full_name, email)").order("created_at", { ascending: false }).limit(5),
    ]);

    const failed = results.find(result => result.error);
    if (failed?.error) throw failed.error;
    const [
      { count: usersCount },
      { count: active24hCount },
      { count: onlineCount },
      { count: projectsCount },
      { count: totalAiCount },
      { count: todayAiCount },
      { count: totalTicketsCount },
      { count: openTicketsCount },
      { count: closedTicketsCount },
      { count: notificationsCount },
      { count: flagsCount },
      { data: feedbackData, count: feedbackCount },
      { count: errorLogsCount },
      { data: auditLogsData },
    ] = results;
    const ratings = (feedbackData ?? []).map(row => row.rating).filter(value => typeof value === "number");
    const average = ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null;
    return {
      metrics: {
        users: usersCount || 0,
        activeUsers24h: active24hCount || 0,
        onlineUsers: onlineCount || 0,
        projects: projectsCount || 0,
        totalAiGenerations: totalAiCount || 0,
        todayAiRequests: todayAiCount || 0,
        totalTickets: totalTicketsCount || 0,
        openTickets: openTicketsCount || 0,
        closedTickets: closedTicketsCount || 0,
        activeNotifications: notificationsCount || 0,
        featureFlagsCount: flagsCount || 0,
        totalFeedback: feedbackCount ?? 0,
        avgRating: average === null ? null : Number(average.toFixed(1)),
        errorLogs: errorLogsCount ?? 0,
      },
      recentLogs: auditLogsData || [],
    };
  }
}
