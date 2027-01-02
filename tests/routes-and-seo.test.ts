import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { normalizePathname, ROUTE_META, SITE_ORIGIN } from "@/shared/routeMeta";

const REPO_ROOT = path.resolve(__dirname, "..");

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

describe("Public routes, SEO discovery, and Edition II editorial invariants", () => {
  it("normalizes trailing slashes cleanly", () => {
    expect(normalizePathname("/")).toBe("/");
    expect(normalizePathname("///")).toBe("/");
    expect(normalizePathname("/changelog/")).toBe("/changelog");
    expect(normalizePathname("/guide///")).toBe("/guide");
  });

  it("lists every ROUTE_META route in public/sitemap.xml and public/llms.txt", () => {
    const sitemap = fs.readFileSync(path.join(REPO_ROOT, "public/sitemap.xml"), "utf-8");
    const llms = fs.readFileSync(path.join(REPO_ROOT, "public/llms.txt"), "utf-8");

    for (const route of Object.keys(ROUTE_META)) {
      const fullUrl = route === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${route}`;
      expect(sitemap, `sitemap.xml missing ${fullUrl}`).toContain(`<loc>${fullUrl}</loc>`);
      expect(llms, `llms.txt missing ${fullUrl}`).toContain(fullUrl);
    }
  });

  it("keeps restricted v1 internal implementation details out of ChangelogPage.tsx", () => {
    const changelogSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src/ui/pages/ChangelogPage.tsx"),
      "utf-8",
    );
    const forbidden =
      /gigatree|flask|sqlalchemy|postgres|redis|stripe|gunicorn|sentry|invite_code|\/api\/import|\$4\/mo/i;
    expect(changelogSrc).not.toMatch(forbidden);
  });

  it("enforces crisp folio geometry and theme tokens across src/ui, src/canvas, and src/model", () => {
    const dirs = ["src/ui", "src/canvas", "src/model"].map((d) => path.join(REPO_ROOT, d));
    const violations: string[] = [];

    for (const dir of dirs) {
      for (const file of collectTsFiles(dir)) {
        const content = fs.readFileSync(file, "utf-8");
        const rel = path.relative(REPO_ROOT, file);
        if (/\brounded-(?:2xl|3xl)\b/.test(content)) {
          violations.push(`${rel}: contains legacy rounded-2xl/3xl`);
        }
        if (/\b(?:bg|text|border)-stone-\d+/.test(content)) {
          violations.push(`${rel}: contains non-themed stone-* class`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
