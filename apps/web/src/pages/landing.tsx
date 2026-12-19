import { useRef } from "react";
import beams from "@/styles/beams.webp";
import burst from "@/styles/prismatic.webp";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Testimonials } from "@/components/landing/testimonials";
import { Pricing } from "@/components/landing/pricing";
import { FAQ } from "@/components/landing/faq";
import { Footer } from "@/components/landing/footer";
import { LandingBackground } from "@/components/landing/landing-background";


import { SEO } from "@/components/seo";

import { SecurityPreview } from "@/components/landing/security-preview";
import "./landing.css";

export function LandingPage() {
  const hero = useRef<HTMLDivElement>(null);
  // Set high-quality structured schema for the website homepage
  const homepageSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "DevCanvas",
    "url": "https://devcanvas.app",
    "description": "DevCanvas is an AI Engineering Platform that transforms natural language requirements into production-ready software engineering assets.",
  };

  return (
    <div className="original-landing relative min-h-screen">
      <SEO schema={homepageSchema} />
      <div className="fixed inset-0 z-0">
        <LandingBackground hero={hero} />
      </div>
      <div className="relative z-10">
        <Navbar />
        <main>
          <div ref={hero}><Hero /></div>
          <Features />
          <SecurityPreview />

          {/* Grouped section with Beams background */}
          <div className="landing-band relative overflow-hidden">
            {/* Beams Canvas Background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
              <img src={beams} alt="" loading="lazy" decoding="async"
                className="absolute inset-0 h-full w-full object-cover" />
              {/* Edge blending vertical gradient to transition smoothly from Features and into Pricing */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#06040f] via-transparent to-[#06040f]" />
            </div>
            {/* Content layer */}
            <div className="relative z-10">
              <HowItWorks />
              <Testimonials />
            </div>
          </div>

          {/* Grouped section with PrismaticBurst background */}
          <div className="landing-band relative overflow-hidden">
            {/* PrismaticBurst Canvas Background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
              <img src={burst} alt="" loading="lazy" decoding="async"
                className="absolute inset-0 h-full w-full object-cover mix-blend-lighten" />
              {/* Edge blending vertical gradient to transition smoothly */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#06040f] via-transparent to-[#06040f]" />
            </div>
            {/* Content layer */}
            <div className="relative z-10">
              <Pricing />
              <FAQ />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}

