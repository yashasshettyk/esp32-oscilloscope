// Fails the build if any stylesheet has unbalanced braces.
//
// This is worth a dedicated check because the failure mode is invisible
// during development: Vite injects each CSS file as its own <style> tag in
// dev, so the browser silently auto-closes an unterminated block and the
// damage stays inside that one file. In a production build every
// stylesheet is concatenated into one file, so a single missing `}` lets
// an unclosed block swallow every rule that follows it — which is exactly
// how a stray @media block once ate the scope's fixed height and let the
// canvas grow to 33 million pixels.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("../src", import.meta.url).pathname;

function cssFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return cssFiles(full);
    return full.endsWith(".css") ? [full] : [];
  });
}

// Strip comments and strings so braces inside them aren't counted.
function strip(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''");
}

let failed = false;
for (const file of cssFiles(ROOT)) {
  const src = strip(readFileSync(file, "utf8"));
  let depth = 0;
  let line = 1;
  for (const ch of src) {
    if (ch === "\n") line++;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) {
        console.error(`${relative(ROOT, file)}:${line} — unexpected '}'`);
        failed = true;
        break;
      }
    }
  }
  if (depth > 0) {
    console.error(`${relative(ROOT, file)} — ${depth} unclosed '{' (missing ${depth} '}')`);
    failed = true;
  }
}

if (failed) {
  console.error("\nCSS brace check failed. A concatenated production build would drop rules.");
  process.exit(1);
}
console.log("CSS brace check passed.");
