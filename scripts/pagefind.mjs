// Build the Pagefind search index from the MDX pages in app/, before `next build`.
// Indexing Next's build output doesn't work on Vercel: Next 16's build adapter stores
// prerendered pages under hashed folders and collects public/ before a postbuild step runs.
// Building from the sources keeps page URLs right and puts the index in public/ in time.
import { readdirSync, readFileSync, statSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createIndex, close } from "pagefind";

const APP_DIR = "app";
const OUT_DIR = "public/_pagefind";

function mdxPages(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) mdxPages(p, out);
    else if (entry === "page.mdx") out.push(p);
  }
  return out;
}

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slug = (s) =>
  s.toLowerCase().trim().replace(/[`*_~[\]()]/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s+/g, "-");
// Inline markdown to plain text: links keep their words, formatting marks go.
const inline = (s) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "");

function toHtml(source) {
  const text = source.replace(/^---\n[\s\S]*?\n---\n/, "");
  let title = (source.match(/^title:\s*(.+)$/m) || [])[1]?.trim();
  const html = [];
  let inCode = false;
  let code = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (line.trim().startsWith("```")) {
      if (inCode) html.push(`<pre>${escape(code.join("\n"))}</pre>`);
      inCode = !inCode;
      code = [];
      continue;
    }
    if (inCode) { code.push(line); continue; }
    if (/^\s*(import|export)\s/.test(line)) continue;
    const stripped = line.replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, "").trim();
    if (!stripped) continue;
    const h = stripped.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const words = inline(h[2]).trim();
      if (!title && h[1].length === 1) title = words;
      html.push(`<h${h[1].length} id="${slug(words)}">${escape(words)}</h${h[1].length}>`);
    } else {
      html.push(`<p>${escape(inline(stripped.replace(/^[-*>|]\s*/, "")))}</p>`);
    }
  }
  return { title, body: html.join("\n") };
}

const pages = mdxPages(APP_DIR);
const { index } = await createIndex({ forceLanguage: "en" });
for (const file of pages) {
  const route = relative(APP_DIR, file).split(sep).slice(0, -1).join("/");
  const url = "/" + route;
  const { title, body } = toHtml(readFileSync(file, "utf8"));
  const content = `<html lang="en"><head><title>${escape(title ?? route)}</title></head><body><main data-pagefind-body>${body}</main></body></html>`;
  const { errors } = await index.addHTMLFile({ url, content });
  if (errors.length) console.warn(`[pagefind] ${url}:`, errors.join("; "));
}
rmSync(OUT_DIR, { recursive: true, force: true });
const { errors } = await index.writeFiles({ outputPath: OUT_DIR });
if (errors.length) console.warn("[pagefind]", errors.join("; "));
console.log(`[pagefind] Indexed ${pages.length} pages into ${OUT_DIR}`);
await close();
