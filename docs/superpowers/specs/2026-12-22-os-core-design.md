# Win98 OS core: design

## Intent

Turn the Windows 98 lookalike into an operating system in the browser that working apps plug into (next: Explorer, Paint, Minesweeper, Solitaire). This change is the foundation: modular, strictly typed, good developer experience, known bugs fixed. The look stays the same.

This repo is only ever Windows 98. A macOS or Windows 7 version would be a **separate repo copied from this one**, replacing `ui/` and `shell/` and keeping `shared/`, `system/` and `apps/`. So how the OS works must not depend on how it looks.

## Decided with the owner

- Files live in the browser (IndexedDB) behind a small interface. No server, no accounts.
- Anything used in more than one place is centralised. Apps never import each other.
- All styles and controls live in one UI module, separate from behaviour.
- No `any`, no `unknown`.
- Internet Explorer opens a site's 1998 copy from the Internet Archive if there is one, otherwise the live site. The address bar shows the original address, never the archive's.
- Later apps are separate pieces of work, one at a time.

## Our calls

- **Refresh is a reboot**: files and settings persist, windows close, the browser warns if work is unsaved. The owner was asked and did not object; window state is therefore not serialised.
- Next.js, Zustand, SCSS modules and Biome stay. ESLint (broken) and Tailwind (only its CSS reset was used) go.
- Unbuilt Start menu entries stay visible but disabled.

## Approaches considered

- **A. Folders in one project with lint-enforced boundaries. Chosen.** Simple to work in; relies on the lint rules.
- B. Monorepo packages: stronger boundaries, too much overhead for one site.
- C. An iframe per app: real isolation, but typing, menus, dialogs and files all become messaging.

## Layers

| Layer          | Holds                                                        | May import               |
| -------------- | ------------------------------------------------------------ | ------------------------ |
| `shared/`      | geometry, menu and icon types, tiny helpers                  | nothing                  |
| `system/`      | windows, apps, files, dialogs, settings, session. No styling | `shared`                 |
| `ui/`          | Win98 controls and all their styles, sounds                  | `shared`                 |
| `apps/<name>/` | one app each                                                 | `system`, `ui`, `shared` |
| `shell/`       | desktop, taskbar, Start menu, dialog windows, wiring         | everything               |

Modules are imported through their index only (`@/system/files`, `@/ui`).

## Behaviour

- **Apps**: `defineApp<Args>()` returns a typed handle with `launch(args)`. Components load on first launch. File types are declared by the app; `openPath(path)` finds the app.
- **Windows**: one stacking list is the only source of truth. The active window is the topmost one that isn't minimised, so "active" can't go stale. Minimised windows stay mounted. Maximised windows are sized by CSS.
- **Closing**: a window can register a close guard. The title bar, menus and Shut Down all go through it.
- **Menus**: apps describe menus as data. An entry without an action is disabled. Declaring a shortcut makes it work.
- **Dialogs**: promise-based message, open and save dialogs, modal to their owner window.
- **Files**: Windows paths, case-insensitive names, typed error codes, sample documents created once on first run.
- **Failure**: an app that crashes or fails to load shows an error inside its own window only.

## Non-goals

New apps, real Explorer, Run/Find/Control Panel, multi-tab sync, touch layout.

## What would make this a failure

Losing a user's text; a loaded screen looking different without approval; adding an app needing edits all over the core.

## Needs the owner's eye

Message, Open and Save dialogs, shortcuts shown in menus.
