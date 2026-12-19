import { Link } from "react-router-dom";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { LandingBackground } from "@/components/landing/landing-background";
import { SEO } from "@/components/seo";
import { HelpCircle, Home, ArrowRight } from "lucide-react";
import { toolsData } from "./seo-landing/data";

export function NotFoundPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-white">
      {/* 404 Pages should be marked noindex/nofollow */}
      <SEO title="Page Not Found" noindex={true} />

      <div className="fixed inset-0 z-0">
        <LandingBackground />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />

        <main className="flex flex-1 flex-col items-center justify-center px-4 pt-32 pb-24 text-center sm:px-6 lg:px-8">
          <div className="max-w-md">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/5 text-white/40">
              <HelpCircle className="h-8 w-8" />
            </div>
            
            <h1 className="mt-8 font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Page Not Found
            </h1>
            
            <p className="mt-4 text-sm text-white/50 leading-relaxed">
              We couldn't find the page you were looking for. It may have been moved, renamed, or does not exist.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                to="/"
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black hover:bg-white/90"
              >
                <Home className="h-4 w-4" />
                Go to Homepage
              </Link>
              <Link
                to="/sign-in"
                className="liquid-glass flex h-11 items-center justify-center px-5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Sign In to Platform
              </Link>
            </div>

            {/* Quick Links / Explore Section */}
            <div className="mt-12 border-t border-white/5 pt-8 text-left">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/30">
                Explore DevCanvas AI Tools
              </h2>
              <ul className="mt-4 space-y-2.5">
                {Object.values(toolsData).slice(0, 4).map((tool) => (
                  <li key={tool.key}>
                    <Link
                      to={`/${tool.key}`}
                      className="group flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-3.5 text-sm font-medium text-white/70 hover:border-white/10 hover:text-white"
                    >
                      <span>{tool.h1}</span>
                      <ArrowRight className="h-4 w-4 text-white/20 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}
