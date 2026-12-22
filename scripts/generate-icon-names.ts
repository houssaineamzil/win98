import { readdirSync, writeFileSync } from "node:fs";

const names = readdirSync("public/icons")
  .filter((file) => file.endsWith(".png"))
  .map((file) => file.slice(0, -".png".length))
  .sort();

const members = names.map((name) => `  | "${name}"`).join("\n");

writeFileSync(
  "src/shared/icon-name.ts",
  `// Generated from public/icons by "bun run icons". Do not edit.\nexport type IconName =\n${members};\n`,
);
