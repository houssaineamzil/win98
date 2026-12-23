import { runCommand } from "@/system/apps";
import { openFile, showError } from "@/system/dialogs";
import { ROOT } from "@/system/files";
import { explorer, internetExplorer } from "./index";
import { findDestination, isFolder } from "./location";

/** Opens a program, folder, file or website, each in its own window. */
export const openAddress = async (typed: string): Promise<void> => {
  const text = typed.trim();
  if (text === "" || runCommand(text, null)) return;
  const destination = await findDestination(text, ROOT);
  switch (destination.kind) {
    case "problem":
      return showError(null, "Address", `${text}\n${destination.message}`);
    case "file":
      return openFile(null, destination.path);
    case "location": {
      const { address } = destination;
      (isFolder(address) ? explorer : internetExplorer).launch({ address });
    }
  }
};
