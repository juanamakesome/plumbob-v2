import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { ROUTE_META, SITE_ORIGIN } from "./src/shared/routeMeta";

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderRouteHtml(baseHtml: string, route: string, title: string, description: string): string {
  const canonicalUrl = route === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${route}`;
  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(description);
  const safeUrl = escapeHtmlAttr(canonicalUrl);

  return baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
      `<link rel="canonical" href="${safeUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${safeUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${safeDesc}" />`,
    );
}

function precacheAndSeoPlugin(): Plugin {
  let outDir = "dist";
  return {
    name: "plumbob-precache-and-seo",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const distRoot = path.resolve(__dirname, outDir);

      // 1. Emit per-route static HTML shells with route-specific title, canonical, and OG tags
      const indexHtmlPath = path.join(distRoot, "index.html");
      if (fs.existsSync(indexHtmlPath)) {
        const baseHtml = fs.readFileSync(indexHtmlPath, "utf-8");
        for (const [route, meta] of Object.entries(ROUTE_META)) {
          if (route === "/") continue;
          const routeDir = path.join(distRoot, route.replace(/^\/+/, ""));
          fs.mkdirSync(routeDir, { recursive: true });
          const html = renderRouteHtml(baseHtml, route, meta.title, meta.description);
          fs.writeFileSync(path.join(routeDir, "index.html"), html, "utf-8");
        }
      }

      // 2. Inject exact asset precache manifest + content hash into dist/sw.js
      const swPath = path.join(distRoot, "sw.js");
      if (!fs.existsSync(swPath)) return;

      const urls = new Set<string>(["/", "/index.html", "/favicon.svg", "/manifest.webmanifest"]);
      const assetsDir = path.join(distRoot, "assets");
      if (fs.existsSync(assetsDir)) {
        for (const entry of fs.readdirSync(assetsDir)) {
          if (entry.endsWith(".map")) continue;
          urls.add(`/assets/${entry}`);
        }
      }

      const sorted = Array.from(urls).sort();
      const hash = crypto
        .createHash("sha256")
        .update(sorted.join("\n"))
        .digest("hex")
        .slice(0, 10);

      let sw = fs.readFileSync(swPath, "utf-8");
      sw = sw.replace("__CACHE_NAME__", `plumbob-lineage-${hash}`);
      sw = sw.replace('"__PRECACHE_URLS__"', JSON.stringify(sorted, null, 2));
      fs.writeFileSync(swPath, sw, "utf-8");
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precacheAndSeoPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  worker: {
    format: "es",
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
