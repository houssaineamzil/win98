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

## Look and behaviour: match 98.js.org (decided 2026-12-22)

- The target is a 1:1 match of https://98.js.org: desktop, folders, Internet Explorer and, one at a time, its programs. Measure the live site, then write our own code.
- Its repository has no licence. Only original Windows icons may be taken from it (`public/icons/32`), never its code or its own artwork. Toolbar pictures are Microsoft's too (`public/toolbar.png`: a row each for colour, gray and disabled). Check the licence of each bundled program before reusing one.
- Programs that don't exist yet stay off the desktop and are disabled in the Start menu. They join in the reference's order as they are built.
- Where the reference only pretends (New, Rename, Undo, Paste), ours works on the real disk.

## My Computer

- Deleting moves to `C:\Recycled`. Deleting there is permanent. Both ask first. Undo works per window, and undoing a copy sends it to the Recycle Bin instead of destroying it.
- `C:\`, My Documents, My Pictures, Network Neighborhood and Recycled can't be moved, renamed or deleted (`isSystemFolder`).
- Folder windows and file dialogs follow changes through `files.onChange` (`useListing`). Changes made in another browser tab only show after a refresh.
- Not built: dragging files, right-click menus, shortcuts, Restore in the Recycle Bin.

## Explorer: folders and websites in one window

- My Computer and Internet Explorer are one program (`src/apps/explorer`) with two starting points, as in Windows 98. The address bar takes a folder, a file or a website; `FolderPage` and `WebPage` share `ExplorerFrame`.
- Bars (menus, buttons, address) are moved by their grip (`BarStack`). The order lasts as long as the window. Unlike the reference, bars of different heights don't flicker while trading places.
- What doesn't fit in a bar moves behind a `»` button (`useOverflow`).
- Menu entries carry a `description`, shown in the status bar.
- Work Offline applies to every window (`connection.ts`).
- Disabled because not built: Explorer bars, Links, Radio, Print, Channel Guide, Internet Call, Folder Options.

## Paint

- The user chose to reuse JS Paint (MIT) instead of writing our own. It is plain JavaScript, so it stays in its own page (`public/programs/paint`), downloads when Paint opens, and never enters our bundle.
- `tools/jspaint/import.ts` copies one pinned version and edits it. Each edit must match exactly once.
- `src/apps/paint/jspaint.ts` is the typed contract; `tools/jspaint/page/src/connect.js` is the other side.
- Windows does the menus, title, Open and Save dialogs, simple messages, closing and wallpaper. JS Paint does the drawing and its own dialogs (Attributes, Edit Colors, Stretch/Skew).
- Left out because Windows 98 had none of it: Extras menu, history window, multi-user, Imgur, loading from a URL, speech, head tracking, themes, news. Its page may only contact this site.
- Opens at 960x540 (16:9, the user's choice) so the whole canvas shows; 98.js.org opens it at 275x400.
- Always the classic look: the original turns wintry in December and renames itself in June.
- Sessions are off. Drawings are saved as files, and unsaved work asks before closing.
- Fixed in our copy: thin outlines had a hole on some graphics cards, so fills leaked out of circles.
- Saves BMP (1, 4, 8, 24 bit), JPEG, PNG and TIFF. Browsers can't write GIF or WebP, so those open and are saved as another type.
- Not built: Help Topics, Recent File, and a way back to the original wallpaper (needs Display Properties).

## Minesweeper

- Our own code. The one in 98.js.org has no licence that we could find, and can't be won. Its picture sheet is original Windows artwork, so that is reused (recoloured to the Windows Standard greys) in `public/programs/minesweeper/sprite.png`.
- `game.ts` holds the rules as pure functions; the dice are passed in, so tests can choose where mines go.
- Sizes match 98.js.org exactly. So do the levels: Beginner is 9x9 there, although Windows 98 itself used 8x8. It opens on Intermediate the first time, like there.
- The first click never hits a mine: mines are laid after it. The clock starts at 1, stops at 999, and waits while the window is minimized.
- Both buttons, the middle button, or Shift with the left button open the cells around a number.
- Custom boards are 9 to 30 wide, 9 to 24 high, with 10 to (width - 1) x (height - 1) mines.
- Color off shows the board in grey tones, not the separate black and white artwork of the original.
- New in the system, for every program: `registry` (saved options and scores, database version 3), `showDialog` (a program's own dialogs) and `useContentSize` (windows that fit their content).
- Not built: Help Topics, flags on touch screens.

## Solitaire

- Our own code. The one in 98.js.org is MIT, but has no scoring, Undo, Deck or Options. Its picture sheet is the original Windows artwork, so that is reused in `public/programs/solitaire/cards.png`.
- `game.ts` holds the rules as pure functions. An illegal move gives back the same game, which is how the rest knows that nothing happened.
- The layout matches 98.js.org. The status bar is added below it, as in Windows 98, so the window is 20 pixels taller.
- Starts with Draw Three, Standard scoring, timed, like Windows 98.
- Standard: 10 points for a card home, 5 from the deck to a column, 5 for turning a card over, -15 for taking one back, -2 every ten seconds, -20 (Draw Three) or -100 (Draw One) for going through the deck too often, and 700,000 / seconds as a bonus after 30 seconds.
- Vegas: costs $52, pays $5 a card, and goes through the deck once (Draw One) or three times (Draw Three).
- Cards are turned over by clicking, and Undo goes back one move, but not past a card that was turned over.
- `registryReader` checks saved options, for every program. `GroupBox` is new in `ui`. The radio button and checkbox pictures were missing and are drawn by us.
- Not built: Help Topics, playing with the keyboard, and the small animations on some card backs.

## Sound Recorder

- Our own code: the one in 98.js.org has no licence, and can't save into the file system. The speaker and sound file icons are the original Windows ones.
- `sound.ts` edits sounds as pure functions, `wav.ts` reads and writes WAV files, `audio.ts` is the only place that touches the browser's speakers and microphone, and `recorder.ts` ties them together for one window.
- Records 22,050 Hz mono and stops after 60 seconds, like Windows 98. The browser compresses while recording; it is saved as 16-bit PCM.
- Recording replaces what is at the slider and keeps the rest. Sounds can be 10 minutes long at most, to protect memory.
- Opens WAV files, and through "All Files" anything else the browser can play. Always saves WAV.
- The microphone is only asked for on Record, and let go on Stop or when the window closes. Nothing leaves the computer.
- In the system: `reportFileErrors` (shared by Notepad, Paint and this), and shortcuts of the active window also work when nothing has the keyboard focus, for example after a focused button was disabled.
- `Range` in `ui` is redrawn after 98.js.org; its picture was missing.
- Not built: Help Topics, Audio Properties, converting to other formats.

## Calculator

- Our own code. Standard and Scientific, exact decimals of 32 digits, Hex, Dec, Oct and Bin, and the Statistics Box.
- `engine.ts` holds the rules as pure functions, `keypad.ts` where the buttons are, `keys.ts` the keyboard.
- Labels are the original words ("sqrt"), not the drawings of 98.js.org.
- `useWindowKeys` is new in the system: keys of the active window for programs without a text field.
- Not built: Help Topics.

## 3D Pipes and 3D Flower Box

- `defineScreenSaver` and `src/system/screen-saver` run one over everything until the mouse or a key moves. It has no window, so opening one returns `null`.
- 3D Pipes is the original page of 98.js.org (MIT), imported by `tools/pipes/import.ts`, which also fixes a memory leak.
- 3D Flower Box is our own WebGL: `motion.ts` for the shape, `drawing.ts` for the picture.
- One can start by itself: see Display Properties.

## MS-DOS Prompt

- Our own code, instead of the emulated one in 98.js.org. It uses the same files as every other program.
- `parse.ts` reads a line, `commands.ts` holds the commands, `shell.ts` runs them, `terminal.ts` is the screen and the keyboard, with a buffer for keys typed while a command runs.
- Starts programs by their `commands`, and opens files with the program for them.
- Runs batch files, one after the other, without `if`, `for` or `goto`.
- Not built: pipes, full screen, the toolbar.

## Winamp

- Webamp from npm, with Milkdrop (`webamp/butterchurn`). It draws its own windows, so it runs in a frameless one: only its own parts take the mouse.
- Runs once (`isSingle`). Opens sound files and skins from the disk. The taskbar button shows the track.
- `webamp.d.ts` is there because the package leaves out the types it names.

## Pinball

- The original game, from the port that 98.js.org uses. Its page (`tools/pinball/page`) and menus are ours: the page of 98.js.org has no licence.
- The game's own menus are above the top of the window. Ours press its keys, or click in those menus while a still picture covers them. Requests run one after the other, and real mouse events and a lost focus wait until they are done.
- It saves options and high scores when it quits, which never happens in a browser. So `page.js` reads them from its memory, at addresses that only fit the version in `tools/pinball/import.ts`. After an update, find them again.
- Stops and is quiet while another window is active.
- Not built: Help Topics, full screen.

## Right-click menus

- The browser's own menu never opens. `contextMenu.open(event, entries)` shows ours; the innermost one wins. Text fields get theirs by themselves (`src/shell/context-menu`).
- Embedded pages of ours stop the browser's menu themselves. Websites in Internet Explorer can't be reached, so those still show it.
- In Pinball the right button is the right flipper, and shows no menu.
- What isn't built is greyed: Move and Size, Send To.

## Taskbar menu, toolbars and Properties

- `src/system/taskbar` holds the options, the toolbars and the folders shown as toolbars, saved in the registry under `taskbar`.
- Cascade, Tile and Minimize All remember how the windows were (`undoable` in the windows store) until another window opens. The menu then offers "Undo Cascade" and so on. As in Windows, they are greyed when there is nothing to arrange.
- Toolbars (Address, Links, Desktop, and any folder through "New Toolbar...", at most five) are downloaded when one is first shown. They take at most 65% of the taskbar. What doesn't fit is behind `»`. Choosing a folder's toolbar in the menu again removes it.
- Taskbar Properties and New Toolbar are programs without a taskbar button (`isOffTaskbar`). Also opened from Start > Settings.
- Without "Always on top" the taskbar is in front only while it's used, and windows get the whole screen, as they do with "Auto hide".
- A dialog may belong to no window (`ownerId: null`): the taskbar's own error messages.
- Not built: the "Start Menu Programs" page's buttons (Add, Remove, Advanced, Clear).

## Websites younger than Windows 98

- `firstCopies` in `find-page.ts` pins a few to their first archived copy (Facebook: 12 February 2004), from the Start menu and when typed.
- Start menu websites open in Internet Explorer. Only Letterboxd opens a browser tab: it refuses to be embedded.
- GitHub refuses too, so `src/apps/explorer/github` draws its pages from the public API, in the Windows Classic look the user chose: profiles, projects, folders, files, commits, issues, pull requests, releases, branches, contributors and search.
  - Limits: 60 requests an hour per visitor without signing in. A project page takes 8, its folders none (the whole tree comes at once). Searches and the issue lists have a limit of their own. Answers are kept until the desktop starts again.
  - The commit message beside each file is not shown: it would take one request per file. The type and size are there instead. Watch, Star and Fork need an account and are greyed.
  - The `html` tag escapes everything put into it. Only HTML that GitHub has cleaned goes through `trusted`.
  - Pages are sandboxed like one from the disk. `public/programs/github/page.js` runs inside them and posts the address of a link to the window, which opens it.

## File types

- Each program lists its `documents.types` (extensions and an icon). Pairs follow 98.js.org: text and code in Notepad, pictures in Paint, `wav` in Sound Recorder, music and skins in Winamp, `html`/`htm` in Internet Explorer.
- Differences: `svg` opens as text, because saving it from Paint would replace it with a bitmap. `ico` and other formats that no program here can read have none.
- Everything opens files through `openFile(ownerId, path)`, which tells when no program exists.
- A page on the disk has a `file:///C:/...` address inside the program and shows its path. It runs in a sandbox without `allow-same-origin`, so its scripts can't reach the desktop or the files. Pictures and links to other files next to the page don't work yet.
- First-load budget raised from 176 to 180 KB (177 KB now).

## Display Properties

- Two pages, Background and Screen Saver. Opened from the desktop's menu and from Start > Settings > Active Desktop.
- The list holds Windows' own pictures (`wallpapers.ts`), every picture in My Pictures, and what Browse found elsewhere.
- "Upload..." is ours: Windows 98 had no other computer to take pictures from. It puts the file in My Pictures, so nothing leaves the browser. At most 25 MB, and it must be a picture the browser can read.
- The wallpaper is a copy inside the settings, at most 2560 pixels on its longest side, so deleting the file doesn't remove it. `wallpaperFile` only says which line of the list to select.
- `Wallpaper` in `ui` draws both the desktop and the preview, which is a desktop of the real width made smaller.
- `blue.webp` is a small copy of the unused `blue.jpg` (17 MB).
- Screen Saver lists every program made with `defineScreenSaver` and runs the chosen one inside the little monitor. The choice and the wait (1 to 99 minutes, 14 at first) are in the registry under `screen-saver`. Nothing is chosen at first, as in Windows.
- `use-idle-start.ts` starts it. The mouse, wheel and keyboard count, also inside programs with a page of their own (Paint, Pinball). Websites can't be observed, so it doesn't start while the mouse is over one or it has the keyboard. Nor in a hidden browser tab.
- Not built: Pattern, the settings and the password of a screen saver, energy saving, and the pages Appearance, Effects, Web and Settings.

## Pac-Man and Snake

- Neither was part of Windows 98: the user asked for them. All of it is ours, also the icons, sounds and the maze, because the originals belong to others.
- `game.ts` holds the rules of each as pure functions, `drawing.ts` paints a canvas. Shared: `direction.ts`, `playNotes` (square-wave beeps), `GameScreen`, and `usePause` and `useFrames` in the windows module. They pause when another window is in front, and wait while a menu is open.
- Snake: three speeds with a best score each, walls or no walls, two quick turns are remembered.
- Pac-Man: the maze is the left half of the text in `maze.ts`, mirrored. Its tests check that there are no dead ends and that everything can be reached. Anyone in the maze is a `Mover` between two cells. The four ghosts hunt differently (`targetOf`), take breaks, and find home by the shortest way.
- Not built: playing by touch.

## SkiFree

- Written and drawn from scratch, because the original pictures and code belong to others. `pictures.ts` has every picture as letters, one per dot.
- `game.ts` is pure: `pass(game, seconds, random)` moves everything in steps of at most 1/60 second. `slope.ts` makes an endless slope in pieces from a seed, so going back shows the same trees.
- A monster comes at 2000 meters. It is faster than normal skiing and slower than Ski Fast, and gives up when it is far behind.
- The longest distance is kept in the registry. It is saved when a run stops, not with every meter.
- Not built: the slalom and freestyle courses, dogs and lifts of the original, playing by touch.

## Files on the desktop

- The desktop shows the folder `C:\Windows\Desktop` after its fixed icons, so every program, folder window and MS-DOS sees the same files. Database version 4 adds the folder to disks from before.
- `system/file-commands` is everything one can do with files (clipboard, New, Rename, Delete, Undo, Properties, their menus). Folder windows and the desktop share it. The code that changes files is downloaded on first use.
- Programs and Windows' own folders on the desktop aren't files: they can only be opened. While one is selected, Cut, Copy, Delete, Rename and Properties are off.
- Clicking the desktop makes it active (`windows.activateDesktop`): no window has the keyboard then, as in Windows.
- Arrange Icons keeps Windows' own icons in front and sorts the rest.
- Icons can be dragged around the desktop. With Auto Arrange they go between the others; without it they stay where they are dropped, or in the closest free cell when that is on another icon. Line Up Icons moves them to the grid.
- `icon-layout.ts` works out every position, `arrangement.ts` saves them (registry keys `desktop` and `desktop-positions`). With Auto Arrange, positions only give the order. Icons that are gone keep their place for when they come back.
- Files can be dragged between the desktop, folder windows and onto folder icons: this moves them, and copies them with Ctrl. On the Recycle Bin it deletes them without asking, as Undo and Restore bring them back. Programs and Windows' own folders only move around the desktop.
- `use-item-drag.ts` knows nothing about files: a view and its items have a `dropTarget`, and the one under the mouse is what the drag reports. Pasting and dropping check every name first, so either all files move or none.
- Undo is shared by the desktop and every folder window.
- Dropping files on a program's icon, or on a shortcut to it, opens them (ten at most). Programs without `documentTypes` take nothing, and neither folders nor anything in the Recycle Bin can be opened this way: the pointer shows it.
- An open window takes files when its program calls `useDroppedFiles`. Notepad, Paint and Sound Recorder ask about unsaved changes first and take one file, Winamp plays them all, Internet Explorer shows pages and hands other files to their own program. A window that waits for a dialog takes nothing.
- Not built: Auto Arrange in folder windows, dropping on taskbar buttons or on MS-DOS.
- The code for windows and dialogs is downloaded right after the desktop shows. `sideEffects` in `package.json` lets the bundler leave out what an index file exports but nobody uses: a file that must run just by being imported needs an entry there.

## Shortcuts

- A shortcut is a file that ends in `.lnk`, with its target as text inside: `program:notepad`, `C:\\a.txt`, or a folder with `\\` at the end. The disk also keeps the target in the file's entry (always worked out from the text again), so lists show the right icon at once. Copying, moving and MS-DOS need nothing special.
- The ending is never shown (`titleOf`). A `.lnk` file with anything else inside is an ordinary file. A shortcut never points at another shortcut, so opening one always ends.
- `openShortcut` opens the target, or tells that it was changed or moved. Dropping on a shortcut to a folder drops into that folder. Open dialogs follow shortcuts.
- Made by Create Shortcut, Paste Shortcut, Send To > Desktop as Shortcut, and the New > Shortcut wizard (`apps/create-shortcut`). Send To > My Documents moves, as Windows does on the same disk.
- The programs that are always on the desktop aren't `.lnk` files, but Create Shortcut works on them.
- Not built: finding a target that was moved, shortcuts to websites, changing a shortcut's target or icon, dragging with Ctrl+Shift or the right button, Send To > Floppy and Mail Recipient.

## Keyboard

- `shell/keyboard` listens last, on `window`: a key that no program used and that the browser would act on is stopped (`shared/browser-keys.ts` has the list). Copy, paste, typing, zoom, F12 and everything with Shift stay with the browser, so Ctrl+Shift+R still reloads.
- Paint, Pinball and 3D Pipes are pages of their own, so their keys are passed on to the desktop. Real websites inside Internet Explorer don't allow that.
- Alt with a letter opens a menu, Alt or F10 alone goes to the menus, then arrows, Enter, letters and Escape work. After a menu closes, the keyboard goes back to where it was.
- Ctrl+Esc opens the Start menu and Alt+F4 closes a window, when the computer lets the browser have them.
- Full screen (F11 or the button beside the clock) also asks for every key with the Keyboard Lock API: Ctrl+W, Ctrl+N, Alt+Tab, the Windows key. Only browsers made from Chromium have it, and Escape has to be held to leave. Without it, full screen still works.
- The Start menu and right-click menus take the arrows, Enter and letters while they are open, whatever has the keyboard (`useMenuKeyboard`). Every list of a menu has `data-menu`. Entries without an underlined letter go by their first one: a single match opens, several take turns.
- Not built: Alt+Space.

## Recycle Bin

- `files.move` writes `deleted` (from where, and when) on whatever enters `C:\Recycled` and drops it when it leaves, so every way in and out counts. The entries inside a deleted folder don't have it.
- Restore never replaces anything: when the name is taken, the restored file gets a number. Folders that are gone are made again. Files from before this was recorded go to the desktop.
- In the bin, double-click shows Properties, and New, Rename and Copy are off. Details shows Original Location and Date Deleted.
- Empty Recycle Bin is in the icon's menu, in the window's menus and in its left panel, beside Restore All. It asks first and can't be undone.
- MS-DOS `del` deletes for good, as in Windows.
