// Build the Pagefind search index after `next build`.
// Locally the prerendered HTML is in .next/server/app. On Vercel, Next 16's build adapter
// can place it elsewhere, so look in each known spot and use the first one that has HTML.
// Never fail the build because of search: warn and exit 0 instead.
import { existsSync, readdirSync, statSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const candidates = [".next/server/app", ".vercel/output/static", ".next"];

function countHtml(dir) {
  let n = 0;
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "cache") continue;
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) n += countHtml(p);
    else if (entry.endsWith(".html")) n++;
  }
  return n;
}

const found = candidates
  .filter((d) => existsSync(d))
  .map((d) => ({ dir: d, html: countHtml(d) }));
console.log("[pagefind] HTML files found:", found.map((f) => `${f.dir}=${f.html}`).join(", ") || "none");

const site = found.find((f) => f.html > 0)?.dir;
if (!site) {
  console.warn("[pagefind] No prerendered HTML found, skipping the search index.");
  process.exit(0);
}

const result = spawnSync("npx", ["pagefind", "--site", site, "--output-path", "public/_pagefind"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.status !== 0) {
  console.warn("[pagefind] Pagefind failed, skipping the search index.");
  process.exit(0);
}

// On Vercel the static files are already collected by now, so copy the index in as well.
if (existsSync(".vercel/output/static")) {
  mkdirSync(".vercel/output/static/_pagefind", { recursive: true });
  cpSync("public/_pagefind", ".vercel/output/static/_pagefind", { recursive: true });
  console.log("[pagefind] Copied the index to .vercel/output/static/_pagefind");
}
