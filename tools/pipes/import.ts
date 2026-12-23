// Copies the parts of 3D Pipes that Windows needs to public/programs/pipes.
//
//   git clone https://github.com/1j01/pipes.git <folder>
//   git -C <folder> checkout 86e8eb1418f937ef43f9acbd871085c5160714fc
//   bun tools/pipes/import.ts <folder>
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const VERSION = "86e8eb1418f937ef43f9acbd871085c5160714fc";
const OURS = import.meta.dirname;
const TARGET = join(OURS, "../../public/programs/pipes");

const [source] = process.argv.slice(2);
if (!source) throw new Error("Say where 3D Pipes was cloned.");

const version = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
if (version !== VERSION) throw new Error(`Expected version ${VERSION}.`);

const wanted = [
  "LICENSE",
  "images/textures/candycane.png",
  "lib/OrbitControls.js",
  "lib/TeapotBufferGeometry.js",
  "lib/three.min.js",
  "screensaver.js",
];

rmSync(TARGET, { recursive: true, force: true });
for (const path of wanted) {
  mkdirSync(dirname(join(TARGET, path)), { recursive: true });
  cpSync(join(source, path), join(TARGET, path));
}
cpSync(join(OURS, "page"), TARGET, { recursive: true });

// The original keeps every pipe it ever drew in the memory of the graphics card.
const script = join(TARGET, "screensaver.js");
const code = readFileSync(script, "utf8");
const before = "    scene.remove(pipes[i].object3d);\n";
if (code.split(before).length !== 2) throw new Error("The script has changed.");
writeFileSync(
  script,
  code.replace(
    before,
    `${before}    pipes[i].object3d.traverse(function(part) {
      if (part.geometry) part.geometry.dispose();
    });
    pipes[i].material.dispose();
`,
  ),
);
