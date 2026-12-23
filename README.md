# Win98

Windows 98 as an operating system in the browser. Files are stored in the browser (IndexedDB), so they survive a refresh. There is no server.

## Getting started

```bash
bun install
bunx playwright install chromium --only-shell   # once, for the browser tests
bun run dev
```

| Command          | What it does                                                      |
| ---------------- | ----------------------------------------------------------------- |
| `bun run dev`    | Start the desktop at http://localhost:3000                        |
| `bun run format` | Fix formatting, imports and simple lint problems                  |
| `bun run verify` | Everything: lint, types, tests, build, bundle size, browser tests |
| `bun run icons`  | Update the icon names after adding files to `public/icons`        |

## How it's organised

| Folder            | What goes there                                     | May use                  |
| ----------------- | --------------------------------------------------- | ------------------------ |
| `src/shared`      | Small types and helpers used everywhere             | nothing                  |
| `src/system`      | How the OS works: windows, files, dialogs, settings | `shared`                 |
| `src/ui`          | How it looks: every Win98 control and its styles    | `shared`                 |
| `src/apps/<name>` | One folder per program                              | `system`, `ui`, `shared` |
| `src/shell`       | Desktop, taskbar, Start menu, dialog windows        | everything               |

Lint enforces the last column. It also rejects `any`, `unknown` and `as` casts. Import modules through their index: `@/system/files`, `@/ui`.

## Adding an app

1. Describe it in `src/apps/paint/index.ts`:

   ```ts
   export const paint = defineApp<PaintArgs>({
     id: "paint",
     name: "Paint",
     icon: "paint-1",
     defaultArgs: {},
     window: { size: { width: 640, height: 480 } },
     documents: {
       types: [{ extensions: ["png"], icon: "paint_file-1" }],
       toArgs: (path) => ({ path }),
     },
     load: () => import("./paint"),
   });
   ```

2. Default-export the component from `paint.tsx`. It receives `{ args }`, fully typed.
3. Add it to the list in `src/apps/index.ts`, and to the Start menu in `src/shell/start-menu/start-menu-items.ts`.

For a game, use `window: { size, resizable: false, maximizable: false }`, and `useContentSize(size)` to make the window fit the board. Minesweeper (`src/apps/minesweeper`) shows how.

Inside an app:

| To                     | Use                                                     |
| ---------------------- | ------------------------------------------------------- |
| Set the title or menus | `useWindowTitle(title)`, `useWindowMenus(menus)`        |
| Ask before closing     | `useCloseGuard(hasUnsavedChanges, guard)`               |
| Read and write files   | `files.readText(path)`, `files.writeBytes(path, bytes)` |
| Report file problems   | `reportFileErrors(windowId, title, work)`               |
| Show dialogs           | `showMessage`, `chooseFileToOpen`, `chooseFileToSave`   |
| Show your own dialog   | `showDialog(windowId, { title, size, render, ... })`    |
| Save options or scores | `registry.read(key)`, `registry.write(key, values)`     |

| Show a right-click menu | `contextMenu.open(event, entries)` |
| Take keys, as a program without a text field | `useWindowKeys(contentRef, onKeyDown)` |

Optional in `defineApp`:

- `commands: ["pbrush"]` lets MS-DOS Prompt start it.
- `isSingle: true` brings the running one to the front instead of opening another.
- `window: { isFrameless: true }` draws no window around it. Winamp has its own.

A screen saver is `defineScreenSaver({ id, name, icon, load })`. It fills the screen until the mouse or a key moves. 3D Flower Box (`src/apps/flower-box`) shows how.

Notepad (`src/apps/notepad`) uses all of these and is a good example to copy.

## Paint

Paint is [JS Paint](https://github.com/1j01/jspaint) by Isaiah Odhner (MIT). `public/programs/paint` is a trimmed copy made by `tools/jspaint/import.ts`: change that script, or the files in `tools/jspaint/page`, and never the copy. `src/apps/paint` connects it to the system.

## Programs made by others

Copies in `public/programs` come from the scripts in `tools`: change those, never the copies.

| Program       | From                                                                                                  | Licence      |
| ------------- | ----------------------------------------------------------------------------------------------------- | ------------ |
| 3D Pipes      | [Pipes](https://github.com/1j01/pipes) by Isaiah Odhner                                               | MIT          |
| MS-DOS Prompt | Only the font: [IBM VGA 8x16](https://int10h.org/oldschool-pc-fonts/) by VileR                        | CC BY-SA 4.0 |
| Winamp        | [Webamp](https://github.com/captbaritone/webamp) by Jordan Eldredge                                   | MIT          |
| Pinball       | [SpaceCadetPinball](https://github.com/alula/SpaceCadetPinball) by Andrey Muzychenko, ported by Alula | MIT          |

Pinball's table, pictures and sounds (`SpaceCadetPinball.data`, `splash.png`) are the original ones and belong to Microsoft. Winamp's skin and `llama.mp3` belong to Winamp's owners.
