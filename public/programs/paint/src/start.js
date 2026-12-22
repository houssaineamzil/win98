import { file_save } from "./functions.js";
import { menus } from "./menus.js";

// Missing when something above failed, which has shown its own message.
if (window.$toolbox) window.connectToWindows({ menus, file_save });
