import { RouteView } from "@/components/route-view";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@utils/index";
import { useAuth } from "@/lib/auth-context";
import {
  LayoutDashboard,
  Users,
  Ticket,
  FolderGit2,
  BarChart3,
  Cpu,
  ShieldCheck,
  Bell,
  FileSpreadsheet,
  Settings,
  Search,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Moon,
  Sun,
  Server,
  HelpCircle,
  MessageSquareCode,
  Flame,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Users", path: "/admin/users", icon: Users },
  { label: "Tickets", path: "/admin/tickets", icon: Ticket },
  { label: "Projects", path: "/admin/projects", icon: FolderGit2 },
  { label: "Analytics", path: "/admin/analytics", icon: BarChart3 },
  { label: "AI Operations", path: "/admin/ai", icon: Cpu },
  { label: "System Health", path: "/admin/system", icon: Server },
  { label: "Security & IPs", path: "/admin/security", icon: ShieldCheck },
  { label: "Announcements", path: "/admin/notifications", icon: Bell },
  { label: "Feedback", path: "/admin/feedback", icon: MessageSquareCode },
  { label: "Audit Logs", path: "/admin/audit", icon: FileSpreadsheet },
  { label: "Settings", path: "/admin/settings", icon: Settings },
];

export function AdminLayout() {
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const mainRef = useRef<HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setMobileOpen(false);
    setShowUserMenu(false);
    setShowNotifications(false);
  }, [location.pathname]);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowUserMenu(false);
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Compute current breadcrumb
  const currentItem = SIDEBAR_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const breadcrumb = currentItem ? currentItem.label : "Admin Control Panel";

  return (
    <div className="relative flex h-screen h-dvh w-full overflow-hidden bg-background text-neutral-200 font-sans antialiased">
      {/* ── Background Grid Accent (Tilted and Subtle) ── */}
      <div
        className="pointer-events-none fixed inset-0 opacity-20 z-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.02) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.02) 1px, transparent 1px)
          `,
          backgroundSize: "40px 40px",
          transform: "perspective(400px) rotateX(55deg) translateY(-20%) scale(1.5)",
          transformOrigin: "top center",
        }}
      />

      {/* ── 1. Admin Sidebar Navigation ── */}
      <aside
        style={{ width: collapsed ? 80 : 256 }}
        className="relative z-30 hidden shrink-0 flex-col border-r border-white/[0.08] bg-surface transition-[width] duration-300 ease-in-out md:flex text-left h-full overflow-hidden"
      >
        {/* Header Branding */}
        <div className={cn(
          "flex h-16 items-center shrink-0 border-b border-white/[0.08] px-4",
          collapsed ? "justify-center" : "justify-between"
        )}>
          {!collapsed && (
            <Link to="/admin/dashboard" className="flex items-center gap-2">
              <span className="font-heading text-lg font-bold bg-gradient-to-r from-orange-400 to-pink-500 bg-clip-text text-transparent">
                DevCanvas Admin
              </span>
              <span className="text-[9px] uppercase font-bold tracking-widest text-neutral-500 border border-neutral-700 rounded px-1 py-0.5 bg-neutral-900 leading-none">
                OP
              </span>
            </Link>
          )}
          <button
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-900/60 hover:bg-neutral-800 text-neutral-450 hover:text-white transition-all cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-none">
          {SIDEBAR_ITEMS.map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all group select-none",
                  isActive
                    ? "bg-gradient-to-r from-orange-500/10 to-pink-500/10 border border-orange-500/30 text-orange-400 font-bold"
                    : "text-neutral-400 hover:bg-white/[0.04] hover:text-white border border-transparent"
                )}
              >
                <item.icon className={cn(
                  "h-4 w-4 shrink-0 transition-transform group-hover:scale-110",
                  isActive ? "text-orange-400 animate-pulse" : "text-neutral-500"
                )} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Footer actions */}
        <div className="p-3 border-t border-white/[0.08]">
          <Link
            aria-label="Exit operations"
            to="/app"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-neutral-400 hover:bg-white/[0.04] hover:text-white transition-all select-none"
          >
            <Flame className="h-4 w-4 text-emerald-400 shrink-0" />
            {!collapsed && <span>Exit Operations</span>}
          </Link>
        </div>
      </aside>

      {/* ── 2. Main content area ── */}
      <div className="relative flex flex-1 flex-col overflow-hidden z-10">
        
        {/* Top Navbar */}
        <header className="relative z-40 flex shrink-0 h-16 items-center justify-between gap-2 border-b border-white/[0.08] bg-surface/70 backdrop-blur-xl px-3 sm:px-6">
          
          {/* Breadcrumbs & Search bar */}
          <div className="flex min-w-0 items-center gap-2 md:gap-6">
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 md:hidden" aria-label="Open admin navigation">
                <Menu size={17} />
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 max-w-[90vw] overflow-y-auto overscroll-contain bg-surface p-4 text-neutral-200">
                  <div className="flex items-center justify-between pb-4">
                    <Dialog.Title className="font-semibold">DevCanvas Admin</Dialog.Title>
                    <Dialog.Close aria-label="Close admin navigation" className="grid h-9 w-9 place-items-center"><X size={18} /></Dialog.Close>
                  </div>
                  <nav aria-label="Admin">
                    {SIDEBAR_ITEMS.map(({ path, icon: Icon, label }) => (
                      <Dialog.Close asChild key={path}>
                        <Link to={path} aria-current={location.pathname.startsWith(path) ? "page" : undefined}
                          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/5 aria-[current=page]:bg-orange-400/10 aria-[current=page]:text-orange-300">
                          <Icon size={16} />{label}
                        </Link>
                      </Dialog.Close>
                    ))}
                    <Link to="/app" className="mt-2 flex items-center gap-3 border-t border-white/10 px-3 py-4 text-sm"><Flame size={16} />Exit Operations</Link>
                  </nav>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <span className="truncate font-heading text-sm sm:text-base font-bold text-white tracking-wide">
              {breadcrumb}
            </span>

            <div className="relative hidden lg:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                placeholder="Search metrics, users, tickets..."
                className="h-9 w-64 lg:w-80 rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-xs text-white placeholder:text-white/30 outline-none transition-all focus:border-orange-500/50 focus:bg-white/[0.06] font-heading"
              />
            </div>
          </div>

          {/* Quick Actions (Theme, Notifications, Profile Dropdown) */}
          <div className="flex items-center gap-3.5">
            {/* Theme Toggle */}
            <button
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link to="/admin/notifications" aria-label="Announcements" className="p-2"><Bell size={16} /></Link>

            {/* Profile Dropdown */}
            <div ref={userMenuRef} className="relative">
              <button type="button" aria-label="Account menu" aria-expanded={showUserMenu}
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1.5 pr-2.5 hover:border-white/20 hover:bg-white/[0.06] transition-all cursor-pointer select-none group"
              >
                <div className="relative p-[1.5px] rounded-full bg-gradient-to-tr from-orange-400 to-pink-500 shrink-0">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white uppercase border border-[#0B0C0E]">
                    {profile?.full_name?.charAt(0) || user?.email?.charAt(0) || "A"}
                  </div>
                </div>
                <div className="hidden lg:block leading-tight text-left">
                  <p className="text-xs font-heading font-bold text-white/90 truncate max-w-[100px]">
                    {profile?.full_name || "Admin"}
                  </p>
                  <p className="text-[10px] text-orange-400/80 font-semibold uppercase tracking-wider">
                    OPERATIONS
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-neutral-500 group-hover:text-white transition-colors ml-0.5" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-52 rounded-xl border border-white/10 bg-surface/95 backdrop-blur-xl p-1 text-xs text-neutral-400 shadow-2xl z-50 text-left">
                  <Link
                    to="/admin/settings"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-white/[0.04] hover:text-white transition-all"
                  >
                    <Settings className="h-4 w-4 text-neutral-400" />
                    System Settings
                  </Link>
                  <button
                    onClick={() => navigate("/app")}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-white/[0.04] hover:text-white transition-all text-emerald-400"
                  >
                    <HelpCircle className="h-4 w-4" />
                    Back to Workspace
                  </button>
                  <div className="my-1 border-t border-white/[0.08]" />
                  <button
                    onClick={async () => {
                      await signOut();
                      navigate("/sign-in");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-danger-400 hover:bg-danger-500/10 transition-all font-semibold"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out Operations
                  </button>
                </div>
              )}
            </div>

          </div>
        </header>

        {/* ── Scrollable Body Area ── */}
        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
          <RouteView><Outlet /></RouteView>
        </main>
      </div>
    </div>
  );
}
export default AdminLayout;
