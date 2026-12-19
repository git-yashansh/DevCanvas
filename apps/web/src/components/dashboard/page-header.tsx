import { type ReactNode, useRef, useEffect } from "react";
import gsap from "gsap";
import { cn } from "@utils/index";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  const headerRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!wordsRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const words = wordsRef.current.querySelectorAll(".hero-word");
    if (words && words.length > 0) {
      const entrance = gsap.fromTo(
        words,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: "power3.out",
          delay: 0.15,
        }
      );
      return () => { entrance.revert(); };
    }
  }, [title]);

  const words = title.split(" ");

  return (
    <div
      ref={headerRef}
      className={cn("flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between", className)}
    >
      <div>
        <h1
          aria-label={title}
          ref={wordsRef}
          className="font-heading text-3xl sm:text-4xl lg:text-5xl font-medium tracking-wide leading-tight"
        >
          {words.map((word, i) => (
            <span
              key={i}
              className="hero-word inline-block max-w-full break-words mr-2 text-transparent bg-clip-text bg-gradient-to-r from-white via-neutral-100 to-neutral-300"
            >
              {word}
            </span>
          ))}
        </h1>
        {description ? (
          <p className="mt-2 text-base font-normal text-neutral-300 leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
