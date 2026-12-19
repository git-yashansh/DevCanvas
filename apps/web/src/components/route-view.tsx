import { Component, Suspense, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid min-h-[50dvh] place-content-center gap-4 p-6 text-center text-neutral-100">
        <p>This page couldn’t be displayed.</p>
        <button type="button" className="underline underline-offset-4" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    );
  }
}

/** Keep the workspace navigation mounted when only the content is loading. */
export function RouteView({ children, shell = false }: { children: ReactNode; shell?: boolean }) {
  const { pathname } = useLocation();
  return (
    <PageBoundary key={shell ? "shell" : pathname}>
      <Suspense fallback={
        <div role="status" className={`grid place-items-center bg-background text-neutral-200 ${shell ? "min-h-dvh" : "min-h-[50dvh]"}`}>
          Loading DevCanvas…
        </div>
      }>
        {children}
      </Suspense>
    </PageBoundary>
  );
}
