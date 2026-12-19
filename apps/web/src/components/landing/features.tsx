import { ArrowUpRight, Boxes, Code2, Database, FileText, GitBranch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { CSSProperties } from "react";
import "./features.css";

const tools = [
  { title: "Architecture Generator", icon: Boxes, color: "#ada4ff", href: "/ai-architecture-generator", description: "Map services, queues and storage before choosing where they run.", file: "services.txt", sample: "Issue API\n  ├─ PostgreSQL\n  └─ Notification worker" },
  { title: "Database Designer", icon: Database, color: "#88d5e0", href: "/database-designer", description: "Define tables and follow their relationships from diagram to SQL.", file: "schema.sql", sample: "CREATE TABLE issues (\n  id uuid PRIMARY KEY\n);" },
  { title: "API Generator", icon: Code2, color: "#a0bbff", href: "/ai-api-generator", description: "Draft endpoints, request bodies and response contracts.", file: "routes.http", sample: "GET    /teams/{id}/issues\nPOST   /teams/{id}/issues\nPATCH  /issues/{id}" },
  { title: "Security Center", icon: ShieldCheck, color: "#84d5b1", href: "/app/security", description: "Review trust boundaries and decide which access rules need a closer look.", file: "review.md", sample: "Resource   team issue\nReader     team member\nCheck      membership" },
  { title: "Documentation Generator", icon: FileText, color: "#ebc690", href: "/ai-documentation-generator", description: "Turn design decisions into setup guides and API references.", file: "README.md", sample: "# Issue tracker\n## Local setup\n## Service contracts" },
  { title: "Repo Analyzer", icon: GitBranch, color: "#daa5d9", href: "/app/repo", description: "Explore a repository’s layout, dependencies and opportunities to simplify it.", file: "repository.tree", sample: "src/\n  ├─ api/issues/\n  └─ workers/notify/" },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="feature-catalog">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="mb-8 max-w-2xl">
          <h2 id="features-title" className="font-heading text-4xl text-white sm:text-5xl">Inside the engineering workspace</h2>
          <p className="mt-3 text-neutral-300">Explore six tools through one example project, a team issue tracker.</p>
        </header>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map(({ title, icon: Icon, color, href, description, file, sample }) => (
            <Link key={title} to={href} className="feature-tool" style={{ "--tool-accent": color } as CSSProperties}>
              <div className="feature-example" aria-hidden="true">
                <span><Icon size={15} />{file}</span>
                <pre>{sample}</pre>
              </div>
              <h3>{title}<ArrowUpRight size={17} aria-hidden="true" /></h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
