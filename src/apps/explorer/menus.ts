import { openExternalLink } from "@/shared/external-link";
import {
  command,
  type Menu,
  type MenuEntry,
  separator,
  submenu,
} from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { folderTitle, ROOT } from "@/system/files";
import { type WindowId, windows } from "@/system/windows";
import type { Order } from "./arrange";
import { toggleOffline } from "./connection";
import { canGoBack, canGoForward } from "./history";
import { isFolder, parentLocation, places } from "./location";
import type { Browser, FolderView, ViewOptions } from "./use-browser";
import type { FileCommands } from "./use-file-commands";
import { HOME_PAGE, MSN, SEARCH_PAGE } from "./web-address";

const viewModes: readonly (readonly [FolderView, string, string])[] = [
  ["large", "Lar&ge Icons", "Displays items by using large icons."],
  ["small", "S&mall Icons", "Displays items by using small icons."],
  ["list", "&List", "Displays items in a list."],
  [
    "details",
    "&Details",
    "Displays information about each item in the window.",
  ],
];

const orders: readonly (readonly [Order, string, string])[] = [
  ["name", "by &Name", "Sorts items alphabetically by name."],
  ["type", "by &Type", "Sorts items by type."],
  ["size", "by &Size", "Sorts items by size, from smallest to largest."],
  ["date", "by &Date", "Sorts items by date, newest first."],
];

export const nextViewMode = (current: FolderView): FolderView => {
  const index = viewModes.findIndex(([mode]) => mode === current);
  return viewModes[(index + 1) % viewModes.length]?.[0] ?? "large";
};

/** How a folder is shown. Also the arrow beside the Views button. */
export const folderViewEntries = ({
  address,
  view,
  changeView,
}: Browser): readonly MenuEntry[] => {
  const canChange = isFolder(address);
  return [
    command(
      "as &Web Page",
      canChange ? () => changeView({ webPage: !view.webPage }) : undefined,
      {
        mark: view.webPage ? "check" : undefined,
        description: "Displays items in Web View.",
      },
    ),
    separator,
    ...viewModes.map(([mode, label, description]) =>
      command(label, canChange ? () => changeView({ mode }) : undefined, {
        mark: view.mode === mode ? "bullet" : undefined,
        description,
      }),
    ),
  ];
};

const arrangeEntries = ({
  address,
  view,
  changeView,
}: Browser): readonly MenuEntry[] => [
  ...orders.map(([order, label, description]) =>
    command(
      label,
      isFolder(address) ? () => changeView({ order }) : undefined,
      { mark: view.order === order ? "bullet" : undefined, description },
    ),
  ),
  separator,
  command("&Auto Arrange", undefined, {
    mark: "check",
    description: "Arranges the icons automatically.",
  }),
];

/** A right-click on a file or folder. */
export const itemEntries = (
  commands: FileCommands,
  onOpen: () => void,
  isInBin: boolean,
): readonly MenuEntry[] =>
  isInBin
    ? [
        command("R&estore"),
        separator,
        command("Cu&t", commands.cut),
        separator,
        command("&Delete", commands.remove),
        separator,
        command("P&roperties", commands.showProperties, { isDefault: true }),
      ]
    : [
        command("&Open", onOpen, { isDefault: true }),
        separator,
        submenu("Se&nd To", [
          command("3½ Floppy (A)"),
          command("Desktop as Shortcut"),
          command("Mail Recipient"),
          command("My Documents"),
        ]),
        separator,
        command("Cu&t", commands.cut),
        command("&Copy", commands.copy),
        separator,
        command("Create &Shortcut"),
        command("&Delete", commands.remove),
        command("Rena&me", commands.rename),
        separator,
        command("P&roperties", commands.showProperties),
      ];

/** A right-click between the files. */
export const folderEntries = (
  browser: Browser,
  commands: FileCommands,
): readonly MenuEntry[] => [
  submenu("&View", folderViewEntries(browser)),
  separator,
  command("&Customize this Folder..."),
  separator,
  submenu("Arrange &Icons", arrangeEntries(browser)),
  command("Lin&e Up Icons"),
  separator,
  command("R&efresh", () => browser.navigate({ type: "refresh" })),
  separator,
  command("&Paste", commands.paste),
  command("Paste &Shortcut"),
  ...(commands.undo ? [command("&Undo", commands.undo)] : []),
  separator,
  submenu("Ne&w", newFileEntries(commands)),
  separator,
  command("P&roperties"),
];

export const placeEntries = ({ visit }: Browser): readonly MenuEntry[] =>
  places.map((folder) => command(folderTitle(folder), () => visit(folder)));

export const favorites = ({ visit }: Browser): readonly MenuEntry[] => [
  command("Google", () => visit(HOME_PAGE), { description: HOME_PAGE }),
  command("MSN", () => visit(MSN), { description: MSN }),
];

const newFileEntries = (
  commands: FileCommands | null,
): readonly MenuEntry[] => [
  command("&Folder", commands?.newFolder),
  command("&Shortcut"),
  separator,
  command("&Text Document", commands?.newTextDocument),
  command("WordPad Document"),
  command("Bitmap Image"),
  command("Wave Sound"),
];

const newEntries = ({
  commands,
  source,
  onNewWindow,
}: MenuContext): readonly MenuEntry[] => [
  command("&Window", onNewWindow, {
    description: "Opens this location in another window.",
  }),
  ...(source
    ? [
        command("&Tab in Your Browser", () => openExternalLink(source), {
          description: "Opens this page outside the desktop.",
        }),
      ]
    : [separator, ...newFileEntries(commands)]),
];

const fileMenu = (context: MenuContext): Menu => ({
  label: "&File",
  entries: [
    submenu("&New", newEntries(context)),
    separator,
    command("Create &Shortcut", undefined, {
      description: "Creates shortcuts to the selected items.",
    }),
    command("&Delete", context.commands?.remove, {
      shortcut: "Del",
      description: "Deletes the selected items.",
    }),
    command("Rena&me", context.commands?.rename, {
      description: "Renames the selected item.",
    }),
    command("P&roperties", context.commands?.showProperties, {
      description: "Displays the properties of the selected items.",
    }),
    separator,
    command("&Work Offline", toggleOffline, {
      mark: context.isOffline ? "check" : undefined,
      description: "Shows Web pages without downloading them.",
    }),
    command("&Close", () => void windows.requestClose(context.windowId), {
      description: "Closes the window.",
    }),
  ],
});

const editMenu = ({ commands }: MenuContext): Menu => ({
  label: "&Edit",
  entries: [
    command("&Undo", commands?.undo, {
      shortcut: "Ctrl+Z",
      description: "Undoes the last thing you did to a file.",
    }),
    separator,
    command("Cu&t", commands?.cut, {
      shortcut: "Ctrl+X",
      description:
        "Removes the selected items and copies them onto the Clipboard.",
    }),
    command("&Copy", commands?.copy, {
      shortcut: "Ctrl+C",
      description:
        "Copies the selected items to the Clipboard. To put them in the new location, use the Paste command.",
    }),
    command("&Paste", commands?.paste, {
      shortcut: "Ctrl+V",
      description:
        "Inserts the items you have copied or cut into the selected location.",
    }),
    command("Paste &Shortcut", undefined, {
      description:
        "Creates shortcuts to the items you have copied or cut into the selected location.",
    }),
    separator,
    command("Select &All", commands?.selectAll, {
      shortcut: "Ctrl+A",
      description: "Selects all items in the window.",
    }),
    command("&Invert Selection", commands?.invertSelection, {
      description: "Reverses which items are selected and which are not.",
    }),
  ],
});

type Toggle = {
  readonly [Option in keyof ViewOptions]: ViewOptions[Option] extends boolean
    ? Option
    : never;
}[keyof ViewOptions];

const explorerBars = submenu(
  "&Explorer Bar",
  [
    command("&Search", undefined, {
      shortcut: "Ctrl+E",
      description: "Shows the Search bar.",
    }),
    command("&Favorites", undefined, {
      shortcut: "Ctrl+I",
      description: "Shows the Favorites bar.",
    }),
    command("&History", undefined, {
      shortcut: "Ctrl+H",
      description: "Shows the History bar.",
    }),
    command("F&olders", undefined, { description: "Shows the Folders bar." }),
    separator,
    command("&Tip of the Day"),
  ],
  { description: "Shows or hides an Explorer bar." },
);

const viewMenu = ({ browser }: MenuContext): Menu => {
  const { view, changeView, navigate } = browser;
  const toggle = (label: string, option: Toggle, description: string) =>
    command(label, () => changeView({ [option]: !view[option] }), {
      mark: view[option] ? "check" : undefined,
      description,
    });
  return {
    label: "&View",
    entries: [
      submenu(
        "&Toolbars",
        [
          toggle(
            "&Standard Buttons",
            "buttons",
            "Displays the Standard Buttons toolbar.",
          ),
          toggle("&Address Bar", "addressBar", "Displays the Address bar."),
          command("&Links", undefined, {
            description: "Displays the Quick Links bar.",
          }),
          command("&Radio"),
          separator,
          toggle(
            "&Text Labels",
            "textLabels",
            "Adds a text label under each toolbar button.",
          ),
        ],
        { description: "Shows or hides toolbars." },
      ),
      toggle("Status &Bar", "statusBar", "Shows or hides the status bar."),
      explorerBars,
      separator,
      ...folderViewEntries(browser),
      separator,
      submenu("Arrange &Icons", arrangeEntries(browser), {
        description: "Contains commands for arranging items in the window.",
      }),
      command("Line &Up Icons", undefined, {
        description: "Arranges icons in a grid.",
      }),
      separator,
      command("&Refresh", () => navigate({ type: "refresh" }), {
        shortcut: "F5",
        description: "Refreshes the contents of the current pane.",
      }),
      command("Folder &Options...", undefined, {
        description: "Enables you to change settings.",
      }),
    ],
  };
};

const goMenu = ({ browser }: MenuContext): Menu => {
  const { address, history, navigate, visit } = browser;
  const parent = parentLocation(address);
  return {
    label: "&Go",
    entries: [
      command("&Back", () => navigate({ type: "back" }), {
        shortcut: "Alt+Left Arrow",
        disabled: !canGoBack(history),
        description: "Goes to the previous page.",
      }),
      command("&Forward", () => navigate({ type: "forward" }), {
        shortcut: "Alt+Right Arrow",
        disabled: !canGoForward(history),
        description: "Goes to the next page.",
      }),
      command("&Up One Level", parent ? () => visit(parent) : undefined, {
        shortcut: "Alt+Up Arrow",
        description: "Goes up one level.",
      }),
      separator,
      command("&Home Page", () => visit(HOME_PAGE), {
        shortcut: "Alt+Home",
        description: "Goes to your home page.",
      }),
      command("Channel &Guide", undefined, {
        description: "Opens the Channel Guide Web page.",
      }),
      command("&Search the Web", () => visit(SEARCH_PAGE), {
        description: "Opens a page to search the Web.",
      }),
      separator,
      command("My &Computer", () => visit(ROOT), {
        description: "Opens My Computer.",
      }),
      command("&Internet Call", undefined, {
        description: "Opens your Internet call and meeting program.",
      }),
    ],
  };
};

const favoritesMenu = ({ browser }: MenuContext): Menu => ({
  label: "F&avorites",
  entries: [
    command("&Add to Favorites...", undefined, {
      description: "Adds the current page to your Favorites list.",
    }),
    command("&Organize Favorites...", undefined, {
      description: "Opens the Favorites folder.",
    }),
    separator,
    ...favorites(browser),
  ],
});

const toolsMenu: Menu = {
  label: "&Tools",
  entries: [
    submenu("&Find", [
      command("&Files or Folders..."),
      command("&Computer..."),
      command("On the &Internet..."),
    ]),
    separator,
    command("Map &Network Drive...", undefined, {
      description: "Connects to a network drive.",
    }),
    command("&Disconnect Network Drive...", undefined, {
      description: "Disconnects from a network drive.",
    }),
    command("&Synchronize...", undefined, {
      description: "Updates all offline content.",
    }),
  ],
};

const helpMenu = ({ windowId }: MenuContext): Menu => ({
  label: "&Help",
  entries: [
    command("&Help Topics", undefined, { description: "Opens Help." }),
    separator,
    command(
      "&About Windows 98",
      () =>
        void showMessage(windowId, {
          title: "About Windows",
          message:
            "Windows 98 in your browser\n\nYour files are stored in this browser, on this computer. Websites open as they were in 1998, or live when there is no copy.",
          icon: "information",
          buttons: ["ok"],
          dismissButton: "ok",
        }),
      { description: "Displays program information." },
    ),
  ],
});

interface MenuContext {
  readonly windowId: WindowId;
  readonly browser: Browser;
  readonly isOffline: boolean;
  readonly onNewWindow: () => void;
  /** What can be done with files, while a folder is shown. */
  readonly commands: FileCommands | null;
  /** Where the page is really loaded from, while a website is shown. */
  readonly source: string | null;
}

/** The menus of every folder and website. What isn't built is disabled. */
export const createMenus = (context: MenuContext): readonly Menu[] => [
  fileMenu(context),
  editMenu(context),
  viewMenu(context),
  goMenu(context),
  favoritesMenu(context),
  toolsMenu,
  helpMenu(context),
];
