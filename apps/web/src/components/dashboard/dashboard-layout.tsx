import { RouteView } from "@/components/route-view";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Navigate, Outlet, useLocation, useMatch } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { useUIStore } from "@/lib/ui-store";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { MobileSidebar } from "@/components/dashboard/mobile-sidebar";
import { DevBotProvider } from "@/components/devbot/DevBotProvider";
import { DevBotButton } from "@/components/devbot/DevBotButton";
import { DevBotWindow } from "@/components/devbot/DevBotWindow";
import { DevBotTour } from "@/components/devbot/DevBotTour";

export function DashboardLayout() {
  const { user, loading } = useAuth();
  const { mobileSidebarOpen, setMobileSidebar } = useUIStore();
  const isHome = useMatch("/app");
  const isChat = useMatch("/app/chat");
  const isBuilder = useMatch("/app/projects/:id/build");
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const desktop = window.matchMedia("(min-width: 48rem)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileSidebar(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileSidebarOpen, setMobileSidebar]);

  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-3"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-white/60" />
          <p className="text-sm font-medium text-white/30">Loading workspace…</p>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }

  if(isBuilder) return <RouteView><Outlet /></RouteView>;
  return (
    <DevBotProvider>
      <div className="relative flex h-screen h-dvh overflow-hidden bg-background text-neutral-200">
        <Sidebar />
        {mobileSidebarOpen ? (
          <MobileSidebar onClose={() => setMobileSidebar(false)} />
        ) : null}
        <div data-workbench={isHome || isChat ? undefined : ""} className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
          <Topbar />
          <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto no-scrollbar" style={{ paddingTop: "4rem" }}>
            <RouteView><Outlet /></RouteView>
          </main>
        </div>

        {/* Global floating AI Guide bubble button & chat panel widgets */}
        {!isChat && <DevBotButton />}
        <DevBotWindow />
        <DevBotTour />
      </div>
    </DevBotProvider>
  );
}
