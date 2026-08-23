import {
  Boxes,
  Database,
  Code2,
  FileText,
  ShieldCheck,
  GitBranch,
  Network,
  Cpu,
  type LucideIcon
} from "lucide-react";

export interface ToolFeature {
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface ToolPageData {
  key: string;
  title: string;
  metaDescription: string;
  h1: string;
  tagline: string;
  intro: string;
  audience: string;
  howItWorks: string[];
  features: ToolFeature[];
  faqs: ToolFaq[];
}

export const toolsData: Record<string, ToolPageData> = {
  "ai-project-generator": {
    key: "ai-project-generator",
    title: "AI Project Generator – Turn Prompts into Codebase Schemas",
    metaDescription: "Generate complete application project structures, architecture layouts, and blueprints from natural language prompts using DevCanvas AI Project Generator.",
    h1: "AI Project Generator",
    tagline: "Turn natural language descriptions into complete project structural blueprints.",
    intro: "The AI Project Generator allows developers, architects, and product managers to prompt their system requirements and automatically obtain a complete suite of engineering blueprints. It generates folder structures, technology stack mappings, database schemas, and architectural layers in seconds.",
    audience: "Engineers looking to kickstart new projects, product teams creating technical specifications, and system architects blueprinting new platform features.",
    howItWorks: [
      "Enter a description of the project you want to build (e.g., 'A multi-tenant SaaS with payment processing and RBAC').",
      "Our AI analyzes your prompt against software design patterns and best practices.",
      "Instantly review the generated project structure, database layout, system architecture, and API blueprints.",
      "Export your layout or open it interactively in the DevCanvas Workspace."
    ],
    features: [
      {
        title: "Complete Blueprint Generation",
        description: "Obtain architecture diagrams, schema scripts, and API specs from a single text prompt.",
        icon: Boxes
      },
      {
        title: "Intelligent Stack Mapping",
        description: "Matches your requirements with the optimal backend, frontend, database, and hosting services.",
        icon: Cpu
      },
      {
        title: "Interactive Customization",
        description: "Refine and regenerate parts of your project layout directly using DevCanvas conversational editor.",
        icon: Network
      }
    ],
    faqs: [
      {
        question: "What languages or frameworks are supported by the Project Generator?",
        answer: "DevCanvas handles standard modern architectures including Node.js, Python, Go, Java, and React/Next.js frontends, mapping the structural directories and configuration needs dynamically."
      },
      {
        question: "Can I edit the generated workspace blueprint afterwards?",
        answer: "Absolutely. Once the project blueprint is generated, you can open it in the interactive DevCanvas Workspace to adjust database relationships, fine-tune API endpoints, or run security scans."
      }
    ]
  },
  "ai-api-generator": {
    key: "ai-api-generator",
    title: "AI API Generator – OpenAPI Specifications & Blueprints",
    metaDescription: "Generate fully-documented REST APIs, OpenAPI specifications, request-response schemas, and client SDKs in seconds with DevCanvas.",
    h1: "AI API Generator",
    tagline: "Instantly draft OpenAPI compliant REST APIs from developer descriptions.",
    intro: "Create clean, standard API specifications without typing hundreds of lines of YAML. The AI API Generator writes complete schemas, parameters, security scopes, response codes, and mocking outlines based on your high-level descriptions.",
    audience: "Backend engineers designing service interfaces, frontend teams needing quick mock APIs, and technical writers bootstraping API reference docs.",
    howItWorks: [
      "Describe the resources, entities, and actions you want your API to support.",
      "Our platform generates a complete OpenAPI 3.0 specification representing the endpoints.",
      "Review paths, HTTP methods, headers, payloads, and response objects.",
      "Export as raw JSON/YAML or push it directly into code repositories."
    ],
    features: [
      {
        title: "OpenAPI 3.0 Compliance",
        description: "Produces standardized specifications compatible with Swagger, Postman, and custom parsers.",
        icon: Code2
      },
      {
        title: "JSON Schema Definitions",
        description: "Generates fully typed request and response objects, including validation constraints.",
        icon: FileText
      },
      {
        title: "Client SDK Exporting",
        description: "Generates typed fetch clients and TypeScript interfaces for seamless frontend integration.",
        icon: Cpu
      }
    ],
    faqs: [
      {
        question: "Can I generate GraphQL schemas instead of REST?",
        answer: "The current generator is optimized for RESTful endpoints and OpenAPI standards, but you can specify custom transport requirements in the prompts to adjust design suggestions."
      },
      {
        question: "How does the API Generator handle security and auth?",
        answer: "It automatically maps standard auth mechanisms like JWT, Bearer tokens, OAuth2, and API keys based on your security policies, adding them to the OpenAPI document paths."
      }
    ]
  },
  "ai-database-generator": {
    key: "ai-database-generator",
    title: "AI Database Schema Generator – SQL Schema Blueprinting",
    metaDescription: "Convert natural language descriptions into normalized database schemas, interactive ER diagrams, and production-ready SQL scripts.",
    h1: "AI Database Generator",
    tagline: "Translate plain English into production-ready, relational database schemas.",
    intro: "Designing database models can be time-consuming. With our AI Database Generator, you describe the tables, relationships, and attributes you need. The generator writes clean, fully-indexed, normalized schema scripts for SQL databases.",
    audience: "Full-stack developers, database administrators, and software designers setting up new databases.",
    howItWorks: [
      "Describe your entities and relations (e.g., 'Users can have multiple orders, each order has items linked to products').",
      "The generator writes SQL schemas and builds an interactive Entity-Relationship (ER) model.",
      "Inspect tables, types, unique keys, foreign keys, and indexes.",
      "Export SQL scripts or run migrations through your database engine."
    ],
    features: [
      {
        title: "Multi-Dialect Support",
        description: "Generates migration-ready SQL tailored for PostgreSQL, MySQL, and SQLite.",
        icon: Database
      },
      {
        title: "Automatic Indexing",
        description: "Suggests indexes and performance optimizations on foreign key columns and query filters.",
        icon: Cpu
      },
      {
        title: "Visual ER Diagramming",
        description: "Renders schema tables as interactive flow nodes to trace parent-child relationships visually.",
        icon: Network
      }
    ],
    faqs: [
      {
        question: "Does this tool support NoSQL database designs?",
        answer: "Yes, you can describe document schemas like MongoDB or key-value structures, and the AI will draft JSON collection schemas instead of relational DDL tables."
      },
      {
        question: "Are foreign keys and constraint checks generated automatically?",
        answer: "Yes. Cascading deletes, database constraints, check expressions, and relational foreign keys are normalized and included in the output SQL scripts."
      }
    ]
  },
  "ai-documentation-generator": {
    key: "ai-documentation-generator",
    title: "AI Documentation Generator – Auto-Generate Project Docs",
    metaDescription: "Keep your technical docs, READMEs, API endpoints, ADRs, and deployment blueprints synchronized automatically with DevCanvas.",
    h1: "AI Documentation Generator",
    tagline: "Create thorough, technical documentation directly from specifications.",
    intro: "Writing documentation is often delayed. The AI Documentation Generator reads your database designs, API specifications, and structural parameters to write readable, comprehensive README files, architectural design records (ADRs), and setup files.",
    audience: "Software teams aiming to keep high-quality docs in sync, technical leaders drafting system proposals, and onboarding engineers.",
    howItWorks: [
      "Connect your project files or input your system specifications.",
      "The generator analyzes endpoints, database relationships, and configurations.",
      "It drafts detailed markdown manuals, installation scripts, and user guides.",
      "Download files or merge them directly into your git repository."
    ],
    features: [
      {
        title: "Auto-Generated References",
        description: "Creates table references, API endpoint directories, and configuration instructions directly from specs.",
        icon: FileText
      },
      {
        title: "Architecture Design Records (ADRs)",
        description: "Drafts formal ADRs explaining why specific design decisions, databases, or frameworks were chosen.",
        icon: Boxes
      },
      {
        title: "Production Setup Guides",
        description: "Provides step-by-step instructions for running services, configuring environment files, and running scripts.",
        icon: Cpu
      }
    ],
    faqs: [
      {
        question: "Can I customize the templates used for documentation?",
        answer: "Yes. In the workspace, you can prompt the AI to follow specific layouts (e.g., Diátaxis framework, standard markdown, or internal team templates)."
      },
      {
        question: "Does it support documenting third-party integrations?",
        answer: "If you specify the third-party platforms in your prompt, the AI will include standard API calls, payload structures, and webhook documentation."
      }
    ]
  },
  "ai-architecture-generator": {
    key: "ai-architecture-generator",
    title: "AI Architecture Generator – System Designs & Diagrams",
    metaDescription: "Describe your system requirements and automatically generate software architecture blueprints, service diagrams, and cost estimations.",
    h1: "AI Architecture Generator",
    tagline: "Generate system design layouts, architectural nodes, and network paths.",
    intro: "Transition from text requirements to a complete architecture chart. Describe how your services interact, and the AI Architecture Generator renders a component diagram showing database interactions, load balancers, client layers, and background runners.",
    audience: "Solution architects, engineering leaders, and consultants presenting architectural structures to stakeholders.",
    howItWorks: [
      "Provide a prompt detailing the scale and infrastructure of your system.",
      "Our AI diagrams network nodes, messaging queues, backend microservices, and databases.",
      "Inspect data-flow directions, caching layers, and backup services.",
      "Export network layouts as structured JSON representations or PNG charts."
    ],
    features: [
      {
        title: "Visual Network Diagrams",
        description: "Interactive layout nodes representing microservices, database replicas, and client nodes.",
        icon: Network
      },
      {
        title: "Cost & Scaling Estimations",
        description: "Calculates approximate cloud resources (AWS/GCP/Vercel) and recommends optimization tips.",
        icon: Cpu
      },
      {
        title: "Security Threat Mapping",
        description: "Marks network connections that might require encryption, firewalls, or strict IAM credentials.",
        icon: ShieldCheck
      }
    ],
    faqs: [
      {
        question: "Can I export the diagrams into format tools like Mermaid or Draw.io?",
        answer: "Yes. You can export the raw diagram code in Mermaid format directly from the generator UI and paste it into any editor."
      },
      {
        question: "Does this support modern microservices and Kubernetes topologies?",
        answer: "Yes. You can configure it to design serverless, monorepo microservices, or standard containerized orchestration pipelines."
      }
    ]
  },
  "database-designer": {
    key: "database-designer",
    title: "Interactive Database Designer – Visual Schema Planning",
    metaDescription: "Visually design and edit database tables, configure relationships, index fields, and export clean migration scripts.",
    h1: "Database Designer",
    tagline: "Model and structure your database tables with an interactive visual workspace.",
    intro: "Take control of your data layout. The Database Designer offers a visual canvas where you can build database fields, toggle datatypes, drag relationships, and compile schemas interactively, backed by AI recommendation overlays.",
    audience: "Database designers, back-end engineers, and application planners desiring a clean modeling editor.",
    howItWorks: [
      "Use our prompt editor or visual buttons to add a new table.",
      "Double-click to create columns, datatypes (e.g. uuid, varchar, jsonb), and constraints.",
      "Link parent tables to child tables using foreign keys visually.",
      "Export migrations in SQL format or export database schematics directly."
    ],
    features: [
      {
        title: "Visual Drag-and-Drop Editor",
        description: "Connect fields visually and watch foreign keys generate and sync automatically.",
        icon: Network
      },
      {
        title: "SQL Dialect Conversion",
        description: "Compile and compare schemas instantly across PostgreSQL, MariaDB, and SQLite.",
        icon: Database
      },
      {
        title: "AI Normalization Checks",
        description: "Scans your visual layout for normalization rules (1NF/2NF/3NF) and flags design anti-patterns.",
        icon: Cpu
      }
    ],
    faqs: [
      {
        question: "Can I import an existing SQL schema to reverse engineer it?",
        answer: "Yes. Within the workspace, you can upload or paste an existing SQL schema, and the designer will reconstruct the visual layout and table definitions."
      },
      {
        question: "Is there a limit on how many tables I can design?",
        answer: "The free Hobby plan supports standard sizing (up to 15 tables per project), while the Pro and Team plans support unlimited entities and tables."
      }
    ]
  },
  "knowledge-graph": {
    key: "knowledge-graph",
    title: "AI-Powered Code Knowledge Graph – Visualize Architecture",
    metaDescription: "Map and visualize code structures, dependencies, data flows, and code quality hotspots with our interactive knowledge graphs.",
    h1: "Knowledge Graph",
    tagline: "Explore structural relationships inside your codebase visually.",
    intro: "Analyze complex codebases instantly. By feeding repository metrics, DevCanvas compiles an interactive node diagram showing how classes, modules, utilities, and components import and communicate with each other, helping you isolate code quality hotspots.",
    audience: "New team members onboarding to large codebases, engineering leaders conducting refactoring reviews, and QA auditors.",
    howItWorks: [
      "Connect a public or private repository from your GitHub or GitLab dashboard.",
      "Our indexer parses file imports, method calls, and module exports.",
      "Open the interactive visual graph, searching nodes and dependency routes.",
      "Isolate high-risk zones, cyclical imports, and poorly-coupled service files."
    ],
    features: [
      {
        title: "Dependency Visualizer",
        description: "Renders file clusters and dependencies as code blocks and connection arcs.",
        icon: Network
      },
      {
        title: "Complexity Heatmaps",
        description: "Highlights complex files using color gradients based on cognitive complexity scores.",
        icon: GitBranch
      },
      {
        title: "Refactoring Paths",
        description: "AI traces paths to decouple components, highlighting modules that can be isolated.",
        icon: Cpu
      }
    ],
    faqs: [
      {
        question: "Does the code parser run on private repositories?",
        answer: "Yes. For Team plan subscribers, you can authorize DevCanvas via secure GitHub OAuth to safely parse private code structures without storing files."
      },
      {
        question: "What programming languages does the indexer analyze?",
        answer: "We support JavaScript/TypeScript, Python, Rust, Go, Ruby, and Java for dependency mapping."
      }
    ]
  },
  "ai-developer-tools": {
    key: "ai-developer-tools",
    title: "AI-Powered Developer Tools – Shift Left Engineering",
    metaDescription: "Access DevCanvas Suite of AI-powered design, architecture, database, API, documentation, and security analysis tools built for modern teams.",
    h1: "AI Developer Tools Suite",
    tagline: "A unified workspace of engineering generators and analytical components.",
    intro: "Bring clarity to software engineering. DevCanvas gathers system diagrams, OpenAPI specifications, SQL blueprints, threat models, and markdown documentation under a unified, AI-orchestrated dashboard. Model and verify before writing code.",
    audience: "Development teams aiming to accelerate planning, prevent architectural debt, and ship software.",
    howItWorks: [
      "Access the developer tools hub containing all generator sub-panels.",
      "Deploy individual models depending on your planning phase (SQL, API, architecture).",
      "Compile all generated specifications into a shared project folder.",
      "Collaborate with your team, review changes, and generate export bundles."
    ],
    features: [
      {
        title: "Unified Planning Hub",
        description: "Manage database tables, API schemas, docs, and system layouts in one project.",
        icon: Boxes
      },
      {
        title: "OWASP Security Scanner",
        description: "Scans generated architectures for compliance gaps and rates them automatically.",
        icon: ShieldCheck
      },
      {
        title: "One-Click Exports",
        description: "Download fully synced files, schemas, and configurations formatted for quick use.",
        icon: Cpu
      }
    ],
    faqs: [
      {
        question: "Is there a free tier for these tools?",
        answer: "Yes, the Hobby plan is free forever and includes basic architecture, database schema, and API endpoint generations."
      },
      {
        question: "Can our team collaborate on these schemas simultaneously?",
        answer: "Yes, the Team tier includes real-time workspace syncing, role-based editing permissions, and project auditing logs."
      }
    ]
  }
};
