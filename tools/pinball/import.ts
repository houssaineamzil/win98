// Copies 3D Pinball to public/programs/pinball.
//
//   git clone -b gh-pages https://github.com/alula/SpaceCadetPinball.git <folder>
//   git -C <folder> checkout a93547299a2ed7bd602630c0be3a43648e25a886
//   bun tools/pinball/import.ts <folder>
//
// The program is MIT (tools/pinball/page/LICENSE). The table, pictures and
// sounds in the .data file are the original ones, and belong to Microsoft.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const VERSION = "a93547299a2ed7bd602630c0be3a43648e25a886";
const OURS = import.meta.dirname;
const TARGET = join(OURS, "../../public/programs/pinball");

const [source] = process.argv.slice(2);
if (!source) throw new Error("Say where Pinball was cloned.");

const version = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
if (version !== VERSION) throw new Error(`Expected version ${VERSION}.`);

rmSync(TARGET, { recursive: true, force: true });
mkdirSync(TARGET, { recursive: true });
for (const extension of ["data", "js", "wasm"]) {
  const name = `SpaceCadetPinball.${extension}`;
  cpSync(join(source, name), join(TARGET, name));
}
cpSync(join(OURS, "page"), TARGET, { recursive: true });
