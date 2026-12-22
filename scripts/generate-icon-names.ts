import { readdirSync, writeFileSync } from "node:fs";

const namesIn = (folder: string): string[] =>
  readdirSync(folder)
    .filter((file) => file.endsWith(".png"))
    .map((file) => file.slice(0, -".png".length))
    .sort();

const members = namesIn("public/icons")
  .map((name) => `  | "${name}"`)
  .join("\n");
const large = namesIn("public/icons/32")
  .map((name) => `  "${name}",`)
  .join("\n");

writeFileSync(
  "src/shared/icon-name.ts",
  `// Generated from public/icons by "bun run icons". Do not edit.
export type IconName =
${members};

/** Icons that also exist at 32 pixels, in public/icons/32. */
export const largeIcons: ReadonlySet<IconName> = new Set<IconName>([
${large}
]);
`,
);
