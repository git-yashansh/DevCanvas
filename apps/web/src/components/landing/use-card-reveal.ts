import { useEffect, useRef } from "react";

export function useCardReveal(group: string, card: string, direction: "left" | "bottom") {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const container = ref.current?.querySelector(group);
    if (!container || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fromLeft = direction === "left";
    const animations: Animation[] = [];
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const cards = container.querySelectorAll(card);
      const stagger = fromLeft ? 150 : 500 / Math.max(1, cards.length - 1);
      cards.forEach((element, index) => {
        animations.push(element.animate([
          { opacity: 0, transform: fromLeft ? "translateX(-40px)" : "translateY(36px)" },
          { opacity: 1, transform: "none" },
        ], {
          duration: fromLeft ? 700 : 600,
          easing: "cubic-bezier(.165,.84,.44,1)",
          delay: index * stagger,
          fill: "backwards",
        }));
      });
    }, { rootMargin: "0px 0px -" + Math.round(window.innerHeight * (fromLeft ? 0.2 : 0.15)) + "px 0px" });
    observer.observe(container);
    return () => {
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
  }, [group, card, direction]);

  return ref;
}
