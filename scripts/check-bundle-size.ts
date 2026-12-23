import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

/** JavaScript the browser needs before the desktop works. Raise on purpose. */
const BUDGET_KB = 165;

const html = readFileSync(".next/server/app/index.html", "utf8");
const scripts = new Set(
  [...html.matchAll(/<script[^>]*src="\/_next\/([^"?]+\.js)[^>]*>/g)]
    .filter(([tag]) => !tag.toLowerCase().includes("nomodule"))
    .map(([, path]) => path),
);
if (scripts.size === 0) throw new Error("No scripts found. Build first.");

const bytes = [...scripts].reduce(
  (total, path) => total + gzipSync(readFileSync(`.next/${path}`)).length,
  0,
);
const kilobytes = Math.round(bytes / 1024);
console.log(`First-load JavaScript: ${kilobytes} KB of ${BUDGET_KB} KB`);
if (kilobytes > BUDGET_KB) process.exit(1);
