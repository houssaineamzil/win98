import {
  calculator,
  displayProperties,
  explorer,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  notepad,
  pacman,
  paint,
  pinball,
  skiFree,
  snake,
  solitaire,
  soundRecorder,
  taskbarProperties,
  winamp,
} from "@/apps";
import { openExternalLink } from "@/shared/external-link";
import type { IconName } from "@/shared/icon-name";
import { openPath } from "@/system/apps";
import type { FilePath } from "@/system/files";
import { shutDown } from "@/system/session";

export type StartMenuItem =
  | { readonly kind: "separator" }
  | {
      readonly kind: "folder";
      readonly title: string;
      readonly icon: IconName;
      readonly items: readonly StartMenuItem[];
    }
  | {
      readonly kind: "command";
      readonly title: string;
      readonly icon: IconName;
      /** Left out while the program doesn't exist yet: shown disabled. */
      readonly run?: () => void;
    };

const folder = (
  title: string,
  items: readonly StartMenuItem[] = [],
  icon: IconName = "directory_closed-1",
): StartMenuItem => ({ kind: "folder", title, icon, items });

const program = (
  title: string,
  icon: IconName,
  run?: () => void,
): StartMenuItem => ({ kind: "command", title, icon, ...(run && { run }) });

/** A website inside the desktop. */
const page = (
  title: string,
  address: string,
  icon: IconName = "html-0",
): StartMenuItem =>
  program(title, icon, () => void internetExplorer.launch({ address }));

/** For websites that refuse to be shown in Internet Explorer. */
const link = (
  title: string,
  url: string,
  icon: IconName = "html-0",
): StartMenuItem => program(title, icon, () => openExternalLink(url));

const document = (title: string, path: FilePath): StartMenuItem =>
  program(title, "notepad_file-1", () => openPath(path));

const separator: StartMenuItem = { kind: "separator" };

export const startMenuItems: readonly StartMenuItem[] = [
  folder(
    "Programs",
    [
      folder("Accessories", [
        folder("Entertainment", [
          program("Sound Recorder", soundRecorder.icon, soundRecorder.open),
        ]),
        folder("Internet Tools"),
        folder("System Tools"),
        program("Calculator", calculator.icon, calculator.open),
        program("Minesweeper", minesweeper.icon, minesweeper.open),
        program("Notepad", notepad.icon, notepad.open),
        program("Pac-Man", pacman.icon, pacman.open),
        program("Paint", paint.icon, paint.open),
        program("Pinball", pinball.icon, pinball.open),
        program("SkiFree", skiFree.icon, skiFree.open),
        program("Snake", snake.icon, snake.open),
        program("Solitaire", solitaire.icon, solitaire.open),
      ]),
      folder("Online Services"),
      folder("StartUp"),
      program(
        "Internet Explorer",
        internetExplorer.icon,
        internetExplorer.open,
      ),
      program("Winamp", winamp.icon, winamp.open),
      program("MS-DOS Prompt", msDosPrompt.icon, msDosPrompt.open),
      program("Outlook Express", "outlook_express-2"),
      program("Windows Explorer", "computer_explorer-1", explorer.open),
    ],
    "file_program_group-1",
  ),
  folder(
    "Favorites",
    [
      folder("Channels"),
      folder("Links", [page("MySpace", "http://www.myspace.com/my_address")]),
      folder("Media", [
        link("My Big List of Films", "https://letterboxd.com/"),
      ]),
      page("My Github", "https://github.com/houssaineamzil"),
    ],
    "directory_favorites-1",
  ),
  folder(
    "Documents",
    [
      folder("ASCII Art", [
        document("facepalm", "C:\\My Documents\\ASCII Art\\facepalm.txt"),
        document("squirtel", "C:\\My Documents\\ASCII Art\\squirtel.txt"),
      ]),
      folder("Lyrics", [
        document("sunscreen", "C:\\My Documents\\Lyrics\\sunscreen.txt"),
        document(
          "all star lyrics",
          "C:\\My Documents\\Lyrics\\all star lyrics.txt",
        ),
      ]),
    ],
    "directory_open_cool-1",
  ),
  folder(
    "Settings",
    [
      program("Control Panel", "directory_control_panel-1"),
      program("Printers", "printer-1"),
      program(
        "Taskbar & Start Menu...",
        taskbarProperties.icon,
        taskbarProperties.open,
      ),
      separator,
      program("Folder Options", "directory_folder_options-1"),
      folder(
        "Active Desktop",
        [
          program(
            "Customize my Desktop...",
            displayProperties.icon,
            displayProperties.open,
          ),
        ],
        displayProperties.icon,
      ),
    ],
    "settings_gear-1",
  ),
  folder(
    "Find",
    [
      program("Files or Folders...", "search_file-2"),
      program("Computer...", "computer-1"),
      page(
        "On the Internet...",
        "http://www.google.com/",
        "internet_options-2",
      ),
      page("People...", "http://www.thefacebook.com/", "users-1"),
    ],
    "search_file-2",
  ),
  program("Help", "help_book_cool-1"),
  program("Run...", "executable-1"),
  separator,
  program("Shut Down...", "shut_down_normal-1", () => void shutDown()),
];
