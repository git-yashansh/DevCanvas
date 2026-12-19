import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

class EffectBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

// Keep the section and its links available while the decorative renderer loads.
export function NearbyEffect({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "400px" });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="absolute inset-0 pointer-events-none" aria-hidden="true">
    {ready && <EffectBoundary><Suspense fallback={null}>{children}</Suspense></EffectBoundary>}
  </div>;
}
