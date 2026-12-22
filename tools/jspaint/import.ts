// Copies the parts of JS Paint that Windows needs to public/programs/paint.
//
//   git clone https://github.com/1j01/jspaint.git <folder>
//   git -C <folder> checkout 53be67ab8c47cc0d2168899e7481bc04839c4c81
//   bun tools/jspaint/import.ts <folder>
//
// Every edit must match exactly once, so a new version can't break one silently.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const VERSION = "53be67ab8c47cc0d2168899e7481bc04839c4c81";
const OURS = import.meta.dirname;
const TARGET = join(OURS, "../../public/programs/paint");

const [source] = process.argv.slice(2);
if (!source) throw new Error("Say where JS Paint was cloned.");

const version = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
if (version !== VERSION) throw new Error(`Expected version ${VERSION}.`);

const wanted = [
  "LICENSE.txt",
  "audio/chord.wav",
  "help/p_*",
  "images/*-32x32-8bpp.png",
  "images/arrows.png",
  "images/options-*.png",
  "images/options-magnification.svg",
  "images/text-tools*.png",
  "images/classic/options-transparency.*",
  "images/classic/tools.png",
  "images/classic/tools.svg",
  "images/classic/undo.svg",
  "images/cursors/*.png",
  "images/transforms/*.png",
  "lib/98.css/98.custom-build.css",
  "lib/UPNG.js",
  "lib/UTIF.js",
  "lib/anypalette-0.6.0.js",
  "lib/bmp.js",
  "lib/font-detective.js",
  "lib/jquery-3.4.1.min.js",
  "lib/libtess.min.js",
  "lib/os-gui/$Window.js",
  "lib/os-gui/MenuBar.js",
  "lib/os-gui/build/layout.css",
  "lib/os-gui/build/windows-98.css",
  "lib/os-gui/parse-theme.js",
  "lib/pako-2.0.3.min.js",
  "src/$*.js",
  "src/Handles.js",
  "src/OnCanvas*.js",
  "src/app-localization.js",
  "src/app-state.js",
  "src/app.js",
  "src/color-data.js",
  "src/edit-colors.js",
  "src/error-handling-basic.js",
  "src/error-handling-enhanced.js",
  "src/file-format-data.js",
  "src/functions.js",
  "src/helpers.js",
  "src/image-manipulation.js",
  "src/menus.js",
  "src/msgbox.js",
  "src/storage.js",
  "src/tool-options.js",
  "src/tools.js",
  "styles/layout.css",
  "styles/normalize.css",
  "styles/print.css",
  "styles/themes/classic.css",
];

type Edit = readonly [find: string | RegExp, replacement: string];

/** Online features, themes and accessibility modes that Paint never had. */
const leftOut = (...modules: readonly string[]): readonly Edit[] =>
  modules.map((name) => [`"./${name}.js"`, '"./left-out.js"']);

const edits: Readonly<Record<string, readonly Edit[]>> = {
  "src/app.js": [
    ...leftOut(
      "help",
      "simulate-random-gestures",
      "speech-recognition",
      "theme",
    ),
    // Windows draws the menus.
    [
      "const menu_bar = MenuBar(menus);",
      'const menu_bar = { element: document.createElement("div"), closeMenus() { } };',
    ],
    [
      /\/\/ #region News Indicator[\s\S]*?\/\/ #endregion/,
      "const day = 86400000;",
    ],
    [
      /\/\/ Extras menu emoji icons[\s\S]*?appendTo\(menu_document\.head\);/,
      "",
    ],
  ],
  "src/menus.js": leftOut(
    "help",
    "imgur",
    "manage-storage",
    "simulate-random-gestures",
    "speech-recognition",
    "theme",
  ),
  "src/functions.js": [
    ...leftOut("imgur"),
    // Browsers can open these but not write them: ask for another type.
    ["file_name.match(/\\.(svg|pdf)$/i)", "file_name.match(/\\.(gif|webp)$/i)"],
    // A message Windows can show, instead of one that needs a bigger window.
    [
      "function show_file_format_errors({ as_image_error, as_palette_error }) {",
      `$&
	if (as_image_error) {
		showMessageBox({ message: "Paint cannot open this file.\\n\\nThis is not a valid bitmap file, or its format is not currently supported." });
		return;
	}`,
    ],
  ],
  // Some graphics cards leave holes in outlines, and fills leak through them.
  "src/image-manipulation.js": [
    [
      /let numVertices = initArrayBuffer\(coords\);[\s\S]*?ctx\.drawImage\(op_canvas_2d, x_min, y_min\);/,
      `const left = Math.floor(x_min);
			const top = Math.floor(y_min);
			op_canvas_2d.width = Math.ceil(x_max) - left + 1;
			op_canvas_2d.height = Math.ceil(y_max) - top + 1;
			for (let i = 0; i < numPoints - (close_path ? 0 : 1); i++) {
				const from = points[i];
				const to = points[(i + 1) % numPoints];
				bresenham_line(from.x - left, from.y - top, to.x - left, to.y - top, (x, y) => {
					op_ctx_2d.fillRect(x, y, 1, 1);
				});
			}
			replace_colors_with_swatch(op_ctx_2d, stroke_color, left, top);
			ctx.drawImage(op_canvas_2d, left, top);`,
    ],
  ],
  "src/$ToolBox.js": leftOut("theme"),
  "src/tool-options.js": leftOut("theme"),
  // It renames itself in June.
  "src/helpers.js": [["new Date().getMonth() === 5", "false"]],
  // The desktop is in English, whatever the browser's language is.
  "src/app-localization.js": [
    [
      "Array.from(navigator.languages || [navigator.language || navigator.userLanguage])",
      '["en"]',
    ],
    ["if (localStorage[language_storage_key]) {", "if (false) {"],
  ],
  "src/msgbox.js": [
    [
      "window.showMessageBox || showMessageBox_implementation",
      "(options) => window.showWindowsMessage(options) ?? showMessageBox_implementation(options)",
    ],
  ],
  // The font is installed on the page around it, and was never in this folder.
  "lib/98.css/98.custom-build.css": [
    [/@font-face \{[\s\S]*?\}\s*@font-face \{[\s\S]*?\}/, ""],
  ],
};

const apply = (file: string, text: string): string =>
  (edits[file] ?? []).reduce((current, [find, replacement]) => {
    const parts = current.split(find);
    if (parts.length !== 2) {
      throw new Error(`${file}: found ${parts.length - 1} times: ${find}`);
    }
    return parts.join(
      typeof find === "string" ? replacement.replace("$&", find) : replacement,
    );
  }, text);

rmSync(TARGET, { recursive: true, force: true });
for (const pattern of wanted) {
  const files = globSync(pattern, { cwd: source });
  if (files.length === 0) throw new Error(`Nothing matches ${pattern}`);
  for (const file of files) {
    const target = join(TARGET, file);
    mkdirSync(dirname(target), { recursive: true });
    if (edits[file]) {
      writeFileSync(
        target,
        apply(file, readFileSync(join(source, file), "utf8")),
      );
    } else {
      cpSync(join(source, file), target);
    }
  }
}
cpSync(join(OURS, "page"), TARGET, { recursive: true });
console.log(`Imported JS Paint ${VERSION.slice(0, 7)}`);
