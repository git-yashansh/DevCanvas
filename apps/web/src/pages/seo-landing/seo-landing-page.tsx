import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ArrowUpRight, ArrowLeft, Check } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { LandingBackground } from "@/components/landing/landing-background";
import { SEO } from "@/components/seo";
import { toolsData } from "./data";
import { site } from "@config/index";

interface ToolLandingPageProps {
  toolKey: string;
}

export function ToolLandingPage({ toolKey }: ToolLandingPageProps) {
  const data = toolsData[toolKey];
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [toolKey]);

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] text-white">
        <p className="text-xl">Landing page not found.</p>
        <Link to="/" className="mt-4 text-primary-400 hover:underline">
          Go back home
        </Link>
      </div>
    );
  }

  // Build JSON-LD structured data dynamically
  const baseUrl = site.url.replace(/\/$/, "");
  const currentUrl = `${baseUrl}/${toolKey}`;
  const jsonLdSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${currentUrl}#application`,
        "name": data.h1,
        "url": currentUrl,
        "applicationCategory": "DeveloperApplication",
        "operatingSystem": "All",
        "description": data.metaDescription,
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        },
        "publisher": {
          "@type": "Organization",
          "name": site.name,
          "url": baseUrl
        }
      },
      {
        "@type": "WebPage",
        "@id": `${currentUrl}#webpage`,
        "url": currentUrl,
        "name": data.title,
        "description": data.metaDescription,
        "isPartOf": {
          "@type": "WebSite",
          "@id": `${baseUrl}#website`,
          "name": site.name,
          "url": baseUrl
        },
        "breadcrumb": {
          "@type": "BreadcrumbList",
          "@id": `${currentUrl}#breadcrumb`,
          "itemListElement": [
            {
              "@type": "ListItem",
              "position": 1,
              "name": "Home",
              "item": baseUrl
            },
            {
              "@type": "ListItem",
              "position": 2,
              "name": data.h1,
              "item": currentUrl
            }
          ]
        }
      },
      {
        "@type": "FAQPage",
        "@id": `${currentUrl}#faq`,
        "mainEntity": data.faqs.map((faq) => ({
          "@type": "Question",
          "name": faq.question,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": faq.answer
          }
        }))
      }
    ]
  };

  // Compile list of other tools for cross-linking
  const otherTools = Object.values(toolsData).filter((t) => t.key !== toolKey);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#09090B] text-white">
      {/* Dynamic SEO Tags & Schema Injection */}
      <SEO
        title={data.title}
        description={data.metaDescription}
        canonicalPath={`/${toolKey}`}
        schema={jsonLdSchema}
      />

      <div className="fixed inset-0 z-0">
        <LandingBackground />
      </div>

      <div className="relative z-10">
        <Navbar />

        <main className="mx-auto max-w-6xl px-4 pt-32 pb-24 sm:px-6 lg:px-8">
          {/* Breadcrumb / Back button */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-white/50 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to homepage
          </Link>

          {/* Hero Section */}
          <section className="mt-8 text-center sm:mt-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-indigo-300">
                DevCanvas Tool Suite
              </span>
              <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-6xl text-glow leading-tight">
                {data.h1}
              </h1>
              <p className="mx-auto mt-6 max-w-3xl text-lg font-medium text-white/80 sm:text-xl sm:leading-relaxed">
                {data.tagline}
              </p>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/50 sm:text-base">
                {data.intro}
              </p>
            </motion.div>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row"
            >
              <Link
                to="/sign-up"
                className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-black transition-transform hover:scale-[1.02]"
              >
                Get started for free
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <Link
                to="/sign-in"
                className="liquid-glass flex h-12 items-center justify-center rounded-xl px-6 text-sm font-medium text-white hover:bg-white/10"
              >
                Sign in to workspace
              </Link>
            </motion.div>

            {/* Audience Badge */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mx-auto mt-8 max-w-lg rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-xs font-medium text-white/40"
            >
              <strong className="text-white/70">Ideal for:</strong> {data.audience}
            </motion.div>
          </section>

          {/* How It Works Section */}
          <section className="mt-24 border-t border-white/5 pt-16">
            <h2 className="text-center font-heading text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              How it works
            </h2>
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.howItWorks.map((step, idx) => (
                <div
                  key={idx}
                  className="relative rounded-2xl border border-white/5 bg-white/[0.02] p-5 shadow-xl"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/25 font-heading text-sm font-bold text-indigo-300">
                    {idx + 1}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-white/70">{step}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Key Features Section */}
          <section className="mt-24 border-t border-white/5 pt-16">
            <h2 className="text-center font-heading text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Key Features
            </h2>
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.features.map((feat, idx) => {
                const IconComponent = feat.icon;
                return (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-2xl border border-white/8 bg-gradient-to-br from-indigo-500/5 to-purple-500/5 p-6 hover:border-white/15 hover:shadow-2xl transition-all duration-300"
                  >
                    <div className="inline-flex rounded-xl bg-indigo-500/10 p-2.5 text-indigo-400">
                      <IconComponent className="h-6 w-6" />
                    </div>
                    <h3 className="mt-4 font-heading text-lg font-semibold text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/50">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* FAQs Section */}
          <section className="mt-24 border-t border-white/5 pt-16">
            <h2 className="text-center font-heading text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Frequently Asked Questions
            </h2>
            <div className="mx-auto mt-12 max-w-3xl space-y-4">
              {data.faqs.map((faq, i) => {
                const isOpen = openFaq === i;
                return (
                  <div
                    key={i}
                    className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
                      isOpen
                        ? "border-indigo-500/40 bg-[#0c0a1d]/80"
                        : "border-white/10 bg-[#090715]/80 hover:border-white/20"
                    }`}
                  >
                    <h3 className="m-0">
                      <button
                        onClick={() => setOpenFaq(isOpen ? null : i)}
                        className="flex w-full items-center justify-between px-6 py-5 text-left text-base font-semibold text-white focus:outline-none"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 text-white/40 transition-transform duration-200 ${
                            isOpen ? "rotate-180 text-white/80" : ""
                          }`}
                        />
                      </button>
                    </h3>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="border-t border-white/5 px-6 py-4 text-sm leading-relaxed text-white/60">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SEO Internal Linking / Cross-linking hub */}
          <section className="mt-24 rounded-3xl border border-white/5 bg-white/[0.01] p-8">
            <h2 className="font-heading text-xl font-semibold text-white/90">
              Explore DevCanvas AI Developer Tools
            </h2>
            <p className="mt-2 text-sm text-white/40">
              DevCanvas is built to simplify software architectural modeling, API drafting, database modeling, and code comprehension. Explore other features in our design platform:
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {otherTools.map((tool) => (
                <Link
                  key={tool.key}
                  to={`/${tool.key}`}
                  className="rounded-xl border border-white/5 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-white/60 transition-colors hover:border-white/15 hover:text-white"
                >
                  {tool.h1}
                </Link>
              ))}
              <Link
                to="/"
                className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-3.5 py-2 text-xs font-semibold text-indigo-300 transition-colors hover:border-indigo-500/40 hover:bg-indigo-500/10"
              >
                Go to Homepage
              </Link>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </div>
  );
}
