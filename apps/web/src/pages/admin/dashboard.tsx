import { useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { cacheManager } from "@/lib/cache";
import { useAdminDashboard } from "@/services/admin/hooks";
import { Users, Cpu, FolderGit2, Activity, AlertTriangle, Zap, Database, ArrowUpRight, UserCheck, ShieldCheck, MessageSquareCode, Star, Layers } from "lucide-react";

export function AdminDashboardPage() {
  const { data: dashboardData, isLoading, isError, refetch } = useAdminDashboard();

  useEffect(() => {
    // A burst of related writes needs only one dashboard refresh.
    let timer: number | undefined;
    const scheduleRefresh = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void refetch({ cancelRefetch: false });
      }, 250);
    };
    const channel = supabase
      .channel("admin:dashboard:live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_feedback" }, scheduleRefresh)
      .subscribe();

    return () => {
      window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [refetch]);

  if (isLoading) return <p role="status" className="p-6">Loading dashboard...</p>;
  if (isError || !dashboardData?.metrics || Array.isArray(dashboardData.metrics) || !Array.isArray(dashboardData.recentLogs)) {
    return <p role="alert" className="p-6">Dashboard unavailable. <button onClick={() => refetch()}>Retry</button></p>;
  }
  const { metrics: counts, recentLogs } = dashboardData;

  // Primary Operational Stats Cards
  const stats = [
    { label: "Total Users", val: counts.users.toString(), change: `${counts.activeUsers24h} active in 24h`, icon: Users, color: "text-blue-400" },
    { label: "Recently seen users", val: counts.onlineUsers.toString(), change: "Active last 5 mins", icon: UserCheck, color: "text-emerald-400" },
    { label: "Total Projects", val: counts.projects.toString(), change: "All workspace directories", icon: FolderGit2, color: "text-orange-400" },
    { label: "Assistant replies today", val: counts.todayAiRequests.toString(), change: `${counts.totalAiGenerations} total replies`, icon: Cpu, color: "text-indigo-400" },
    { label: "Open Tickets", val: counts.openTickets.toString(), change: `${counts.totalTickets} total queries`, icon: AlertTriangle, color: "text-amber-400" },
    { label: "System errors", val: String(counts.errorLogs), change: "Recorded error entries", icon: ShieldCheck, color: "text-purple-400" },
  ];

  // Secondary Telemetry Row
  const secondaryStats = [
    { label: "Closed Tickets", val: counts.closedTickets.toString(), icon: ShieldCheck, color: "text-emerald-400" },
    { label: "Notifications", val: counts.activeNotifications.toString(), icon: Zap, color: "text-cyan-400" },
    { label: "Enabled flags", val: counts.featureFlagsCount.toString(), icon: Layers, color: "text-orange-400" },
    { label: "Total Feedback", val: counts.totalFeedback.toString(), icon: MessageSquareCode, color: "text-indigo-400" },
    { label: "Avg. User Rating", val: counts.avgRating === null ? "No ratings" : `${counts.avgRating} / 5`, icon: Star, color: "text-amber-400" },
  ];

  return (
    <div className="p-6 lg:p-10 space-y-8 text-left max-w-7xl mx-auto font-sans">
      {/* Top Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-heading text-2xl font-black text-white tracking-wide">
            Operational Control Center
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Real-time telemetry, active user tracking, ticket queues, and system health status.
          </p>
        </div>

        <Link to="/admin/settings">Manage settings</Link>
      </div>

      {/* ── Operational Cards Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className="bg-gradient-to-b from-[#0a142c]/40 via-[#121319] to-[#121319] border border-blue-900/25 rounded-xl p-4 flex flex-col justify-between hover:border-blue-800/40 transition-all"
          >
            <div className="flex justify-between items-start">
              <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500">
                {stat.label}
              </span>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </div>
            <div className="mt-3">
              <span className="text-xl font-heading font-black text-white block">
                {stat.val}
              </span>
              <span className="text-[9.5px] font-semibold text-neutral-400 mt-0.5 block leading-none">
                {stat.change}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Secondary Telemetry Row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {secondaryStats.map((item, i) => (
          <div key={i} className="bg-[#0B0C0E]/40 border border-white/[0.06] rounded-xl p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-neutral-500 block">{item.label}</span>
              <span className="text-lg font-heading font-black text-white block mt-0.5">{item.val}</span>
            </div>
            <item.icon className={`h-4 w-4 ${item.color}`} />
          </div>
        ))}
      </div>

      {/* ── Lower Area: Quick Actions & Recent Activities ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Operations Actions */}
        <div className="bg-gradient-to-b from-[#0a142c]/40 via-[#121319] to-[#121319] border border-blue-900/25 rounded-2xl p-5 space-y-4 text-left">
          <span className="font-heading text-[15px] font-bold text-white block border-b border-white/[0.08] pb-3">
            Quick Operations
          </span>
          <div className="grid grid-cols-2 gap-3.5">
            <button
              onClick={() => {
                cacheManager.clear();
                alert("Cache invalidated successfully.");
              }}
              className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:border-white/10 transition-all text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer gap-2"
            >
              <Zap className="h-5 w-5 text-orange-400" />
              Clear local cache
            </button>
            <button
              onClick={() => refetch()}
              className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:border-white/10 transition-all text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer gap-2"
            >
              <Database className="h-5 w-5 text-indigo-400" />
              Refresh metrics
            </button>
            <Link
              to="/admin/notifications"
              className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:border-white/10 transition-all text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer gap-2"
            >
              <Zap className="h-5 w-5 text-emerald-400" />
              Broadcast Notice
            </Link>
            <Link
              to="/admin/audit"
              className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:border-white/10 transition-all text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer gap-2"
            >
              <Activity className="h-5 w-5 text-blue-400" />
              Audit Logs
            </Link>
          </div>
        </div>

        {/* Live Audit Log Stream */}
        <div className="lg:col-span-2 bg-gradient-to-b from-[#0a142c]/40 via-[#121319] to-[#121319] border border-blue-900/25 rounded-2xl p-5 space-y-4 text-left">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <span className="font-heading text-[15px] font-bold text-white">Live Audit Activity Stream</span>
            <Link to="/admin/audit" className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1">
              View full audit history <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="space-y-3.5">
            {recentLogs.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 font-mono text-center">No recent audit logs recorded.</p>
            ) : (
              recentLogs.map((log) => {
                const actorName = log.profiles?.full_name || log.profiles?.email || "Unknown actor";
                return (
                  <div key={log.id} className="flex justify-between items-start text-xs border-b border-white/[0.02] pb-3 last:border-b-0 last:pb-0">
                    <div className="space-y-1">
                      <p className="text-neutral-300 font-medium">
                        <span className="text-orange-400 font-bold">{actorName}</span> performed <span className="font-mono text-white">{log.action}</span> on <span className="font-mono text-neutral-400">{log.entity}</span>
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-neutral-500 font-mono">
                        <span>{new Date(log.created_at).toLocaleTimeString()}</span>
                        <span>•</span>
                        <span>IP: {log.ip_address || "Unknown"}</span>
                        <span>•</span>
                        <span className="capitalize text-emerald-400">{log.result}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboardPage;
