import fs from "node:fs";
import path from "node:path";

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.name.endsWith(".java")) files.push(file);
  }
}
walk("server/src/main/java");

const map = new Map();
const pattern =
  /ApiException\.(?:badRequest|conflict|notFound|forbidden)\(\s*"([a-zA-Z.]+)"(?:\s*,\s*"((?:[^"\\]|\\.)*)")?|new ApiException\(\s*HttpStatus\.[A-Z_]+\s*,\s*"([a-zA-Z.]+)"(?:\s*,\s*"((?:[^"\\]|\\.)*)")?/g;

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  for (const match of text.matchAll(pattern)) {
    const code = match[1] ?? match[3];
    const message = match[1] ? match[2] : match[4];
    if (code && !map.has(code)) map.set(code, message ?? "");
  }
}

for (const [code, message] of [...map.entries()].sort()) {
  console.log(`${code}\t${message}`);
}
console.error(`${map.size} codes`);
