import { observeVisibility } from "@/lib/observe-visibility";
import { useEffect, useRef } from "react";

const VIDEO_SRC =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_065045_c44942da-53c6-4804-b734-f9e07fc22e08.mp4";

// Paint one repeating tile on mount. CSS moves the layer without redrawing the canvas on each frame.
function useParticleTile(ref: React.RefObject<HTMLCanvasElement>) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const size = 384;
    canvas.width = canvas.height = size;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.fillStyle = "hsla(" + (190 + Math.random() * 70) + ",90%,72%," + (0.12 + Math.random() * 0.4) + ")";
      ctx.arc(2 + Math.random() * (size - 4), 2 + Math.random() * (size - 4), 0.4 + Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    canvas.parentElement?.style.setProperty("--particle-tile", "url(" + canvas.toDataURL() + ")");
  }, [ref]);
}

export function LandingBackground({ hero }: { hero?: React.RefObject<HTMLDivElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  useParticleTile(canvasRef);
  useEffect(() => {
    const video = videoRef.current;
    // A fixed video itself always intersects, even behind opaque sections.
    if (!video) return;
    return observeVisibility(hero?.current ?? video, visible => {
      video.parentElement?.toggleAttribute("data-paused", !visible);
      if (visible) void video.play().catch(() => {});
      else video.pause();
    });
  }, [hero]);

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#06040f]">
      {/* ── 3D Torus Loop Video Background ─────────────────────────────── */}
      <video
        loop
        src={VIDEO_SRC}
        muted
        playsInline
        ref={videoRef}
        preload="auto"
        className="absolute inset-0 h-full w-full object-cover "
      />

      {/* ── Dark Gradient Scrim Overlay ────────────────────────────────── */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#06040f]/60 via-[#06040f]/30 to-[#06040f]/80" />

      {/* ── Radial Ambient Glowing Blobs ──────────────────────────────── */}
      <div className="landing-ambient absolute inset-0" />

      {/* ── Dot Grid Matrix ────────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-dots opacity-20 [mask-image:radial-gradient(ellipse_80%_60%_at_50%_40%,black,transparent)]" />

      {/* ── Canvas Floating Particles ───────────────────────────────────── */}
      <div className="landing-particle-layer" aria-hidden="true"><canvas hidden ref={canvasRef} /></div>

      {/* ── Scan-line overlay ─────────────────────────────────────────── */}
      <div className="pointer-events-none absolute inset-0 bg-scanlines opacity-[0.03]" />
    </div>
  );
}
