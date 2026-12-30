import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

function precacheServiceWorkerPlugin(): Plugin {
  let outDir = "dist";
  return {
    name: "plumbob-precache-sw",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const distRoot = path.resolve(__dirname, outDir);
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
      sw = sw.replace("__PRECACHE_URLS__", JSON.stringify(sorted, null, 2));
      fs.writeFileSync(swPath, sw, "utf-8");
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precacheServiceWorkerPlugin()],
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
