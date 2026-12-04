import fs from "node:fs";

const files = [
  ["comptabilite/src/i18n/appFr.ts", "src/i18n/appFr.ts"],
  ["comptabilite/src/i18n/appEn.ts", "src/i18n/appEn.ts"],
];

function block(text) {
  const start = text.indexOf("\n  errors: {\n");
  if (start < 0) throw new Error("errors block not found");
  const end = text.indexOf("\n  },\n};", start);
  if (end < 0) throw new Error("errors block end not found");
  return { start, end: end + "\n  },".length, body: text.slice(start, end + "\n  },".length) };
}

for (const [from, to] of files) {
  const source = fs.readFileSync(from, "utf8");
  const target = fs.readFileSync(to, "utf8");
  const sourceBlock = block(source);
  const targetBlock = block(target);
  const updated = target.slice(0, targetBlock.start) + sourceBlock.body + target.slice(targetBlock.end);
  fs.writeFileSync(to, updated);
  const count = (sourceBlock.body.match(/^\s{4}(\"[a-z.]+\"|[a-zA-Z]+):/gm) ?? []).length;
  console.log(`${to}: ${count} error keys copied`);
}
