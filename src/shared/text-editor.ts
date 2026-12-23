/**
 * Runs a browser editing command on a text box. `execCommand` is old, but
 * nothing else keeps the undo history intact.
 */
export const createTextEditor = (find: () => HTMLElement | null) => {
  const run = (name: string, value?: string) => () => {
    find()?.focus();
    document.execCommand(name, false, value);
  };
  return {
    undo: run("undo"),
    cut: run("cut"),
    copy: run("copy"),
    remove: run("delete"),
    selectAll: run("selectAll"),
    insert: (text: string) => run("insertText", text)(),
    paste: async () => {
      // Rejected when the person doesn't allow reading the clipboard.
      const text = await navigator.clipboard.readText().catch(() => "");
      if (text) run("insertText", text)();
    },
  };
};
