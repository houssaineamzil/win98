import { command, type MenuEntry, separator } from "@/shared/menu";
import { createTextEditor } from "@/shared/text-editor";

type TextField = HTMLInputElement | HTMLTextAreaElement;

/** Sliders and checkboxes are inputs too, but have no selection. */
export const isTextField = (target: EventTarget | null): target is TextField =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && target.selectionStart !== null);

export const textEntries = (field: TextField): readonly MenuEntry[] => {
  const editor = createTextEditor(() => field);
  const canEdit = !field.readOnly && !field.disabled;
  const hasSelection = field.selectionStart !== field.selectionEnd;
  const when = (isPossible: boolean, run: () => void) =>
    isPossible ? run : undefined;
  return [
    command("&Undo", when(canEdit, editor.undo)),
    separator,
    command("Cu&t", when(canEdit && hasSelection, editor.cut)),
    command("&Copy", when(hasSelection, editor.copy)),
    command(
      "&Paste",
      when(canEdit, () => void editor.paste()),
    ),
    command("&Delete", when(canEdit && hasSelection, editor.remove)),
    separator,
    command("Select &All", when(field.value !== "", editor.selectAll)),
  ];
};
