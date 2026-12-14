// Build the Pagefind search index after `next build`.
// Locally the prerendered pages are in .next/server/app. On Vercel, Next 16's build adapter
// puts them somewhere else under .next, so find the folder that holds the home page
// (index.html) and index from there, keeping page URLs the same as on the live site.
// Never fail the build because of search: warn and exit 0 instead.
import { existsSync, readdirSync, statSync, cpSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

function htmlFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "cache") continue;
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) htmlFiles(p, out);
    else if (entry.endsWith(".html")) out.push(p);
  }
  return out;
}

function pickSite() {
  if (!existsSync(".next")) return null;
  const files = htmlFiles(".next");
  console.log(`[pagefind] ${files.length} HTML files under .next`);
  // Folders that hold the home page, ranked by how many pages sit under them.
  const roots = files
    .filter((f) => f.endsWith("/index.html"))
    .map((f) => f.slice(0, -"/index.html".length))
    .map((dir) => ({ dir, pages: files.filter((f) => f.startsWith(dir + "/")).length }))
    .sort((a, b) => b.pages - a.pages);
  for (const r of roots) console.log(`[pagefind] candidate ${r.dir} (${r.pages} pages)`);
  return roots[0]?.dir ?? null;
}

const site = pickSite();
if (!site) {
  console.warn("[pagefind] No prerendered home page found, skipping the search index.");
  process.exit(0);
}
console.log(`[pagefind] Indexing ${relative(".", site)}`);

const result = spawnSync("npx", ["pagefind", "--site", site, "--output-path", "public/_pagefind"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.status !== 0) {
  console.warn("[pagefind] Pagefind failed, skipping the search index.");
  process.exit(0);
}

// If the deployment's static files were already collected, copy the index in as well.
for (const staticDir of [".vercel/output/static", "/vercel/output/static"]) {
  if (existsSync(staticDir)) {
    mkdirSync(join(staticDir, "_pagefind"), { recursive: true });
    cpSync("public/_pagefind", join(staticDir, "_pagefind"), { recursive: true });
    console.log(`[pagefind] Copied the index to ${staticDir}/_pagefind`);
  }
}
