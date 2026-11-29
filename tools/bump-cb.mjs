// tools/bump-cb.mjs
// Otomatis menaikkan nomor versi cache-buster (?cb=...) di index.html,
// seluruh import ES module lokal di assets/js/**/*.js, ENV.APP_VERSION, dan version.json.
//
// Cara pakai:
//   node .\tools\bump-cb.mjs
//   node .\tools\bump-cb.mjs 75 "Catatan update"

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const verPath = path.join(ROOT, "version.json");
const curVerObj = JSON.parse(fs.readFileSync(verPath, "utf8"));

const argVer = process.argv[2] && /^\d+$/.test(process.argv[2]) ? Number(process.argv[2]) : null;
const nextVer = argVer !== null ? argVer : Number(curVerObj.v || 69) + 1;
const noteArg = argVer !== null ? process.argv[3] : process.argv[2];
const nextNote = noteArg || curVerObj.note || `Cache bump cb=${nextVer}`;

// 1. Update version.json
fs.writeFileSync(
  verPath,
  JSON.stringify({ v: nextVer, note: nextNote }) + "\n",
  "utf8"
);

// 2. Update index.html (?cb=<nextVer> pada /assets/css/*.css & /assets/js/*.js)
const indexPath = path.join(ROOT, "index.html");
let indexHtml = fs.readFileSync(indexPath, "utf8");
indexHtml = indexHtml.replace(
  /((?:href|src)=["'])(\/assets\/[^"'?]+\.(?:css|js))(?:\?cb=[^"']*)?(["'])/g,
  `$1$2?cb=${nextVer}$3`
);
fs.writeFileSync(indexPath, indexHtml, "utf8");

// 3. Update seluruh file .js di assets/js/ (import lokal ./ dan ../ + APP_VERSION di env.js)
function walkJsFiles(dir) {
  const results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) results.push(...walkJsFiles(full));
    else if (ent.isFile() && ent.name.endsWith(".js")) results.push(full);
  }
  return results;
}

const jsFiles = walkJsFiles(path.join(ROOT, "assets", "js"));
let touchedJs = 0;

for (const fp of jsFiles) {
  const before = fs.readFileSync(fp, "utf8");
  let after = before.replace(
    /(from\s+["'])(\.\.?\/[^"'?]+\.js)(?:\?cb=[^"']*)?(["'])/g,
    `$1$2?cb=${nextVer}$3`
  );
  if (path.basename(fp) === "env.js") {
    after = after.replace(/APP_VERSION:\s*\d+/, `APP_VERSION: ${nextVer}`);
  }
  if (after !== before) {
    fs.writeFileSync(fp, after, "utf8");
    touchedJs++;
  }
}

console.log(`=== CACHE BUMP SELESAI: cb=${nextVer} ===`);
console.log(`- version.json -> v: ${nextVer}`);
console.log(`- index.html   -> ?cb=${nextVer}`);
console.log(`- modul JS     -> ${touchedJs}/${jsFiles.length} file diperbarui dengan ?cb=${nextVer}`);
