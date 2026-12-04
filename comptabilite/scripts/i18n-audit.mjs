import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const tmp = path.resolve(process.cwd(), ".i18n-audit");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

function load(rel) {
  const outfile = path.join(tmp, rel.replace(/[\\/]/g, "_").replace(/\.tsx?$/, ".cjs"));
  esbuild.buildSync({
    entryPoints: [rel],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile,
    logLevel: "silent",
  });
  return require(path.resolve(outfile));
}

function flat(value, prefix = "", out = new Map()) {
  if (Array.isArray(value)) {
    value.forEach((item, i) => flat(item, `${prefix}[${i}]`, out));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flat(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

const pairs = [
  ["comptabilite/src/i18n/appFr.ts", "appFr", "comptabilite/src/i18n/appEn.ts", "appEn"],
  ["comptabilite/src/i18n/fr.ts", "fr", "comptabilite/src/i18n/en.ts", "en"],
  ["src/i18n/appFr.ts", "appFr", "src/i18n/appEn.ts", "appEn"],
  ["src/i18n/fr.ts", "fr", "src/i18n/en.ts", "en"],
];

for (const [frFile, frName, enFile, enName] of pairs) {
  if (!fs.existsSync(frFile) || !fs.existsSync(enFile)) continue;
  const fr = flat(load(frFile)[frName]);
  const en = flat(load(enFile)[enName]);
  const missingEn = [...fr.keys()].filter((k) => !en.has(k));
  const missingFr = [...en.keys()].filter((k) => !fr.has(k));
  const tokenMismatch = [...fr.keys()]
    .filter((k) => en.has(k))
    .map((key) => {
      const tokens = (value) => (String(value ?? "").match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(",");
      const a = tokens(fr.get(key));
      const b = tokens(en.get(key));
      return a === b ? null : `${key}: FR[${a}] EN[${b}]`;
    })
    .filter(Boolean);

  console.log(`\n=== ${frFile} <-> ${enFile}`);
  if (missingEn.length) console.log("MISSING IN EN:", missingEn);
  if (missingFr.length) console.log("MISSING IN FR:", missingFr);
  if (tokenMismatch.length) console.log("PLACEHOLDER MISMATCH:", tokenMismatch);
  if (!missingEn.length && !missingFr.length && !tokenMismatch.length) {
    console.log("dictionaries complete, placeholders aligned");
  }
}

/* ---- JSX literals that bypass the dictionary ---- */

const ATTRIBUTES = new Set([
  "placeholder",
  "title",
  "aria-label",
  "aria-description",
  "label",
  "alt",
]);
const SKIP = /^(REGIDESO( NK| S\.A\.)?|Goma|RDC|RG|—|…)$/;

function scan(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      scan(file);
      continue;
    }
    if (!/\.tsx$/.test(entry.name)) continue;

    const source = fs.readFileSync(file, "utf8");
    const sf = ts.createSourceFile(file, source, ts.ScriptTarget.ESNext, true, ts.ScriptKind.TSX);

    const report = (node, text, kind) => {
      const value = text.trim();
      if (!value || SKIP.test(value)) return;
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      console.log(`${file}:${line + 1} [${kind}] ${JSON.stringify(value)}`);
    };

    const visit = (node) => {
      if (ts.isJsxText(node)) {
        report(node, node.text, "text");
      } else if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
        if (ATTRIBUTES.has(node.name.text)) report(node, node.initializer.text, node.name.text);
      } else if (ts.isStringLiteral(node)) {
        const parent = node.parent;
        if (
          parent &&
          (ts.isJsxExpression(parent) || ts.isConditionalExpression(parent)) &&
          /\s/.test(node.text) &&
          /[A-Za-zÀ-ÿ]{3}/.test(node.text) &&
          !/^[a-z-]+$/.test(node.text)
        ) {
          report(node, node.text, "expr");
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
}

console.log("\n=== hardcoded JSX text");
scan("comptabilite/src");
scan("src");

/* ---- server error codes vs translated error keys ---- */

const java = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.name.endsWith(".java")) java.push(file);
  }
}
if (fs.existsSync("server/src/main/java")) {
  walk("server/src/main/java");
  const codes = new Set();
  for (const file of java) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(
      /ApiException\.[a-zA-Z]+\(\s*"([a-zA-Z.]+)"|new ApiException\(\s*HttpStatus\.[A-Z_]+\s*,\s*"([a-zA-Z.]+)"/g,
    )) {
      codes.add(match[1] ?? match[2]);
    }
  }

  console.log("\n=== server error codes not translated");
  for (const [file, name] of [
    ["comptabilite/src/i18n/appFr.ts", "appFr"],
    ["src/i18n/appFr.ts", "appFr"],
  ]) {
    if (!fs.existsSync(file)) continue;
    const errors = load(file)[name].errors ?? {};
    const missing = [...codes].filter((code) => !(code in errors)).sort();
    console.log(`${file}: ${codes.size} codes, ${missing.length} missing`);
    for (const code of missing) console.log(`  ${code}`);
  }
}
