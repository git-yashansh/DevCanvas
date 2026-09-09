# DevCanvas 🎨⚡

> **Design. Build. Secure. Scale.**  
> DevCanvas is an advanced, AI-powered developer engineering workspace and visual architecture platform. It enables engineers and software teams to seamlessly plan system architectures, design normalized databases, auto-generate OpenAPI specifications, run code & security audits, and deploy production blueprints.

---

## 🚀 Key Features

### 1. 🏗️ AI Architecture Generator
* Translate natural language prompts into complete, production-ready system architecture designs.
* Interactive visual node-based graphs powered by **React Flow**.
* Service breakdowns, scalability roadmaps, and estimated cloud infrastructure cost analysis.

### 2. 🗄️ Visual Database Designer & Schema Generator
* Interactive entity-relationship (ER) canvas to visually map tables, fields, types, and foreign key relationships.
* AI-assisted SQL migration generator for PostgreSQL, MySQL, and SQLite.
* Real-time normalization and relationship verification.

### 3. 🔌 AI API Specification Generator
* Auto-generate complete **OpenAPI / Swagger 3.0** specifications from feature requirements.
* Interactive request/response payload previews, endpoint grouping, and mock server schemas.

### 4. 🛡️ Security Center & Codebase Audit
* Automated static vulnerability scanning, secret detection, and dependency risk analysis.
* Actionable remediation advice and automated security compliance checklists.

### 5. 🔍 Repository & Architecture Analyzer
* Deep-dive repository structure inspection with interactive dependency knowledge graphs.
* Code health metrics, technical debt indicators, and modularity evaluations.

### 6. 📚 Automated Technical Documentation & Deployment
* Auto-generate comprehensive READMEs, Architecture Decision Records (ADRs), API docs, and runbooks.
* Generate CI/CD pipelines and deployment manifests for Docker, Kubernetes, Vercel, and Cloud providers.

### 7. ⚙️ Operational Control Center (Admin Panel)
* Complete administrative dashboard with role-based access control (`AdminGuard`).
* Live system monitoring, user & ticket management, audit logs, AI token usage metrics, and real-time analytics.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) |
| **Build & Bundler** | [Vite 5](https://vitejs.dev/) |
| **Styling & Design** | [Tailwind CSS v4](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Lucide React](https://lucide.dev/), `class-variance-authority` |
| **State Management** | [Zustand](https://zustand-demo.pmnd.rs/), [TanStack Query v5](https://tanstack.com/query/latest) |
| **Interactive Canvas & 3D** | [React Flow](https://reactflow.dev/), [Three.js](https://threejs.org/), [React Three Fiber](https://r3f.docs.pmnd.rs/), [Drei](https://github.com/pmndrs/drei), [OGL](https://github.com/oframe/ogl) |
| **Animations & FX** | [Framer Motion](https://www.framer.com/motion/), [GSAP](https://gsap.com/), [Lenis](https://lenis.darkroom.engineering/) |
| **Forms & Validation** | [React Hook Form](https://react-hook-form.com/), [Zod](https://zod.dev/) |
| **Backend & Database** | [Supabase](https://supabase.com/) (PostgreSQL, Auth, Storage, Edge Functions) |
| **Edge Functions / Serverless** | [Deno](https://deno.land/) (Supabase Edge Functions) |
| **AI / LLM Integration** | [Google Gemini API](https://ai.google.dev/) (`gemini-2.5-flash` / `gemini-3.5-flash-lite`) |
| **Deployment Target** | [Vercel](https://vercel.com/) |

---

## 📁 Project Architecture

DevCanvas utilizes a modular monorepo workspace layout:

```text
DevCanvas/
├── apps/
│   └── web/                     # Main Web SPA (React + TypeScript)
│       └── src/
│           ├── components/      # UI components (Radix primitives, Landing, Canvas, Admin)
│           ├── hooks/           # Custom React hooks (Supabase, Canvas, Theme)
│           ├── lib/             # Third-party wrappers, Supabase client
│           ├── pages/           # Route views (Workspace, Generators, Admin, SEO Landing)
│           ├── services/        # Client-side API & AI services
│           ├── styles/          # Global CSS & Tailwind configuration
│           └── router.tsx       # Application routing configuration
├── packages/
│   ├── config/                  # Shared configurations (Site metadata, constants)
│   ├── types/                   # TypeScript interfaces, entity models, and DTOs
│   ├── ui/                      # Shared reusable UI component library
│   └── utils/                   # Shared helpers, formatting, and mathematical utilities
├── public/                      # Static assets, sitemap.xml, robots.txt
├── supabase/
│   ├── functions/               # Deno Edge Functions (AI services, analyzers, generators)
│   │   ├── _shared/             # Shared AI client service & CORS configs
│   │   ├── analyze-repository/  # Repo structure and dependency analyzer
│   │   ├── analyze-security/    # Security vulnerability and risk engine
│   │   ├── gemini-chat/         # Interactive engineering AI assistant
│   │   ├── generate-api-spec/   # OpenAPI specification generator
│   │   ├── generate-architecture/# System design & architecture generator
│   │   ├── generate-database-schema/ # SQL & ER schema generator
│   │   ├── generate-deployment-plan/ # Cloud & CI/CD deployment planner
│   │   └── generate-documentation/   # Markdown & technical docs generator
│   └── migrations/              # Supabase PostgreSQL relational database migrations
├── index.html                   # HTML template
├── package.json                 # Project dependencies and script definitions
├── tsconfig.json                # TypeScript compiler configuration
└── vite.config.ts               # Vite build configuration
```

---

## ⚡ Getting Started

### Prerequisites
* [Node.js](https://nodejs.org/) (version `18.x` or higher recommended)
* [npm](https://www.npmjs.com/) or [pnpm](https://pnpm.io/)
* [Supabase CLI](https://supabase.com/docs/guides/cli) (optional, for local Edge Functions & migrations)

### 1. Clone the Repository
```bash
git clone https://github.com/git-yashansh/DevCanvas.git
cd DevCanvas
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory and configure the necessary credentials:

```env
# Supabase Configuration
VITE_SUPABASE_URL=https://your-supabase-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# AI Service Keys (Used in Edge Functions & AI Services)
GEMINI_API_KEY=your_gemini_api_key_here

# AI Model Configuration
AI_PROVIDER=gemini
GEMINI_PRIMARY_MODEL=gemini-2.5-flash
GEMINI_FALLBACK_MODEL=gemini-2.5-flash
```

> ⚠️ **Note:** Never commit sensitive production keys to version control. Keep `.env` listed in `.gitignore`.

### 4. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser to explore the app.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Launches the local Vite development server with Hot Module Replacement (HMR). |
| `npm run build` | Runs TypeScript typecheck (`tsc -b`) and builds the production bundle with Vite. |
| `npm run preview` | Locally previews the built production distribution. |
| `npm run typecheck` | Checks for TypeScript compilation errors without emitting files (`tsc --noEmit`). |
| `npm run lint` | Runs ESLint to identify code quality and style issues. |

---

## 🌐 SEO & Discovery

DevCanvas includes built-in SEO capabilities:
* **JSON-LD Structured Data**: Implemented for `WebSite`, `SoftwareApplication`, and `FAQPage`.
* **Search Engine Crawling**: Structured `public/robots.txt` and `public/sitemap.xml` with priority index routing.
* **Public Landing Showcases**: Public indexable routes for platform generators (`/ai-project-generator`, `/ai-architecture-generator`, `/database-designer`, etc.) while protecting authenticated dashboard paths.

---

## 📄 License

This project is licensed under the terms of the private/proprietary license specified in the repository.
