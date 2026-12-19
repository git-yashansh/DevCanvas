import { Link } from "react-router-dom";
import { Github, Twitter, Linkedin } from "lucide-react";
import { site } from "@config/index";
import logoImg from "../../logo.png";

const columns = [
  {
    title: "Product",
    links: [
      { label: "AI Project Generator", href: "/ai-project-generator" },
      { label: "AI API Generator", href: "/ai-api-generator" },
      { label: "AI Database Generator", href: "/ai-database-generator" },
      { label: "AI Architecture Generator", href: "/ai-architecture-generator" },
    ],
  },
  {
    title: "Developer Tools",
    links: [
      { label: "Database Designer", href: "/database-designer" },
      { label: "Knowledge Graph", href: "/knowledge-graph" },
      { label: "AI Developer Tools Hub", href: "/ai-developer-tools" },
      { label: "Security Scanning", href: "/#security" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "/ai-documentation-generator" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Contact Support", href: "mailto:support@devcanvas.com" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "" },
      { label: "Terms of Service", href: "" },
      { label: "Security overview", href: "/#security" },
      { label: "DPA", href: "" },
    ],
  },
];

const socials = [
  { icon: Github, href: "https://github.com", label: "GitHub" },
  { icon: Twitter, href: "https://twitter.com", label: "Twitter" },
  { icon: Linkedin, href: "https://linkedin.com", label: "LinkedIn" },
];

export function Footer() {
  return (
    <footer className="relative border-t border-white/8">
      {/* Top glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-500/40 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-6">
          <div className="col-span-2">
            <Link to="/" className="flex items-center gap-2.5 group">
              <img
                src={logoImg}
                alt="DevCanvas"
                className="h-19 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
              />
              {/* <span className="font-heading text-lg font-semibold text-white">{site.name}</span> */}
            </Link>
            <p className="mt-4 max-w-xs text-sm text-white/35">
              {site.tagline}. The AI engineering platform for teams that ship.
            </p>
            <div className="mt-6 flex gap-3">
              {socials.map((social) => (
                <a key={social.label} href={social.href} aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/40 transition-colors hover:border-white/20 hover:text-white/80">
                  <social.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white/30">
                {column.title}
              </h4>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href ? <Link to={link.href}
                      className="text-sm text-white/40 transition-colors hover:text-white/80">
                      {link.label}
                    </Link> : (
                      <span className="text-sm text-white/40" title="Unavailable">{link.label} <small>(unavailable)</small></span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/8 pt-8 sm:flex-row">
          <p className="text-xs text-white/25">
            © {new Date().getFullYear()} {site.name}, Inc. All rights reserved.
          </p>
          <p className="text-xs text-white/25">Powered by Nexora Technologies.</p>
        </div>
      </div>
    </footer>
  );
}
