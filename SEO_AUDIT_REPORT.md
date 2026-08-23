# SEO Audit Report — DevCanvas

This report summarizes the technical SEO audit performed on the **DevCanvas** website. It outlines the current SEO status, identifies critical issues, classifies the website's routes, and outlines an actionable step-by-step implementation plan.

---

## 1. Current SEO Implementation Analysis

### App Entry & Layout
* **Framework**: React (V18) single-page application built with Vite.
* **Routing**: `react-router-dom` (V6) client-side routing.
* **Metadata**: Hardcoded static tags inside [index.html](file:///c:/Users/kryas/Downloads/PROJECTS%20SUMMER/project-bolt-sb1-k5kmhhvp%20(3)/project/index.html). The landing page template title ("DevCanvas — Design. Build. Secure. Scale.") and description are shared by all routes.
* **Asset Location**: Global images like `logo.png` reside in the source tree rather than the `public` directory.
* **Domain Configuration**: Hardcoded as `https://devcanvas.app` in site config [site.ts](file:///c:/Users/kryas/Downloads/PROJECTS%20SUMMER/project-bolt-sb1-k5kmhhvp%20(3)/project/packages/config/src/site.ts).

---

## 2. Problems & Vulnerabilities Identified

### Critical Priority
1. **Lack of Dynamic Metadata (SPA Issue)**: Search crawlers and social media bots visiting sub-routes receive the default title and description defined in `index.html`.
2. **Missing Canonical Tags**: No `<link rel="canonical">` exists in `index.html` or is injected dynamically. Search engines may index URL variations as duplicate content.
3. **No 404 Page (Catch-all)**: The router configuration redirects all invalid routes (`*`) directly to `LandingPage`, which returns a `200 OK` status and renders the homepage. This leads to soft-404 crawlability issues.

### High Priority
1. **Missing robots.txt**: Search engines crawl the entire site, including private `/app` workspaces and `/admin` routes.
2. **Missing sitemap.xml**: Crawlers have no XML guide of indexable pages.
3. **Lack of SEO Landing Pages**: Key platform components (API Generator, Database Designer, Architecture Generator, etc.) exist only behind the authentication gate (`/app/*`). Search engines cannot crawl or index their value because there are no public landing pages.

### Medium Priority
1. **Incomplete Open Graph & Twitter Cards**: Hardcoded basic OG tags are present, but there are no dynamic values or custom preview images. Twitter Card tags are completely missing.
2. **No Structured Data (JSON-LD)**: No schema markup (`WebSite`, `Organization`, or `SoftwareApplication`) is implemented to show search engines the rich context of DevCanvas.
3. **Semantic Heading Hierarchy**: Some headings are used styling-first rather than structurally. For example, FAQ questions are inside pure buttons instead of nested heading semantics.
4. **Missing descriptive Alt Attributes**: Decorative and logo assets lack explicit descriptive attributes.

### Low Priority
1. **Unused Code & Assets**: Unused component directories (e.g. `src/components/serene`) swell bundle size and slightly impact loading performance.

---

## 3. Route Classification

### Indexable & Public Routes (Allow List)
* `/` — Homepage / Main Landing Page
* `/ai-project-generator` — Public feature page for AI Project generation
* `/ai-api-generator` — Public feature page for API specs generation
* `/ai-database-generator` — Public feature page for Database Design
* `/ai-documentation-generator` — Public feature page for Docs generation
* `/ai-architecture-generator` — Public feature page for Architecture Design
* `/database-designer` — Public feature page for DB Designer
* `/knowledge-graph` — Public feature page for Knowledge Graph
* `/ai-developer-tools` — Public developer tools landing page

### Private & Protected Routes (Noindex / Disallow List)
* `/sign-in` — User authentication page (marked noindex)
* `/sign-up` — User registration page (marked noindex)
* `/app/*` — Private workspace dashboard, project details, settings, generators (disallowed in robots.txt)
* `/admin/*` — Operational control panel (disallowed in robots.txt)

---

## 4. Proposed Implementation Plan

### Phase 1: Centralized Configuration & Environment Support
* Define `VITE_SITE_URL` support in config.
* Build a centralized SEO configuration structure in [site.ts](file:///c:/Users/kryas/Downloads/PROJECTS%20SUMMER/project-bolt-sb1-k5kmhhvp%20(3)/project/packages/config/src/site.ts).

### Phase 2: Create dynamic SEO Helmet Component
* Create an SEO manager component (`<SEO />` or a React hook) to dynamically update `document.title`, description, canonical link, and social tags in raw HTML.

### Phase 3: Create SEO Landing Pages & Routes
* Add lightweight, high-performance landing pages for each of the public tools.
* Wire them up in the router.
* Update navigation headers and footers to point to these indexable pages.

### Phase 4: Structured Data (JSON-LD)
* Dynamically render appropriate schema scripts (`SoftwareApplication`, `FAQPage`, `WebSite`) inside the document head.

### Phase 5: Technical Files Setup (robots.txt & sitemap.xml)
* Create `robots.txt` in the `public` directory.
* Create a static `sitemap.xml` for the indexable public routes.

### Phase 6: Semantic Headings & Alt Tags Audit
* Verify and fix image alt tags, heading structures, and add lazy loading tags.

### Phase 7: Add a Proper 404 Route
* Create a beautiful, brand-aligned `NotFound` page and configure it to match invalid routes.

---

## 5. Verification Plan

* Run `npm run build` and `npm run typecheck` to verify no regressions or errors.
* Validate JSON-LD markup via Schema Validator mock.
* Inspect DOM transformations to verify canonical links, meta tags, and robots directives.
