import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { site } from "@config/index";

interface SEOProps {
  title?: string;
  description?: string;
  canonicalPath?: string;
  ogType?: "website" | "article";
  ogImage?: string;
  noindex?: boolean;
  schema?: Record<string, any>;
}

export function SEO({
  title,
  description = site.description,
  canonicalPath,
  ogType = "website",
  ogImage = site.defaultOgImage,
  noindex = false,
  schema,
}: SEOProps) {
  const location = useLocation();

  useEffect(() => {
    // 1. Title
    const finalTitle = title ? `${title} | ${site.name}` : `${site.name} — ${site.tagline}`;
    document.title = finalTitle;

    // Helper to set or create meta tags
    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      let element = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attrName, attrVal);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };

    // Helper to set link tags
    const setLinkTag = (rel: string, href: string) => {
      let element = document.querySelector(`link[rel="${rel}"]`);
      if (!element) {
        element = document.createElement("link");
        element.setAttribute("rel", rel);
        document.head.appendChild(element);
      }
      element.setAttribute("href", href);
    };

    // 2. Meta description
    setMetaTag("name", "description", description);

    // 3. Canonical URL
    const baseUrl = site.url.replace(/\/$/, "");
    const currentPath = canonicalPath !== undefined ? canonicalPath : location.pathname;
    const cleanPath = currentPath.startsWith("/") ? currentPath : `/${currentPath}`;
    const canonicalUrl = `${baseUrl}${cleanPath === "/" ? "" : cleanPath}`.replace(/\/$/, "");
    setLinkTag("canonical", canonicalUrl);

    // 4. Robots directive (noindex/nofollow)
    if (noindex) {
      setMetaTag("name", "robots", "noindex, nofollow");
    } else {
      setMetaTag("name", "robots", "index, follow");
    }

    // 5. Open Graph tags
    setMetaTag("property", "og:title", title || `${site.name} — ${site.tagline}`);
    setMetaTag("property", "og:description", description);
    setMetaTag("property", "og:type", ogType);
    setMetaTag("property", "og:url", canonicalUrl);
    setMetaTag("property", "og:image", ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`);
    setMetaTag("property", "og:site_name", site.name);

    // 6. Twitter tags
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", title || `${site.name} — ${site.tagline}`);
    setMetaTag("name", "twitter:description", description);
    setMetaTag("name", "twitter:image", ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`);

    // 7. Structured Data (JSON-LD)
    let schemaScript = document.getElementById("jsonld-structured-data");
    if (schemaScript) {
      schemaScript.remove();
    }
    if (schema) {
      schemaScript = document.createElement("script");
      schemaScript.setAttribute("id", "jsonld-structured-data");
      schemaScript.setAttribute("type", "application/ld+json");
      schemaScript.innerHTML = JSON.stringify(schema);
      document.head.appendChild(schemaScript);
    }

    return () => {
      // Clean up dynamic schema tags if unmounting to prevent leakage
      const script = document.getElementById("jsonld-structured-data");
      if (script) {
        script.remove();
      }
    };
  }, [title, description, canonicalPath, ogType, ogImage, noindex, schema, location.pathname]);

  return null;
}
