// Connects the game to the window it runs in, which sets `pinballHost`.
// In a block, as the game has many global names of its own.
{
  const host = frameElement?.pinballHost;
  const canvas = document.getElementById("canvas");
  const still = document.getElementById("still");

  /** The game reads its options and high scores here when it starts. */
  const SETTINGS_FOLDER = "/libsdl/SpaceCadetPinball";
  const SETTINGS = `${SETTINGS_FOLDER}/imgui_pb.ini`;
  const SAVE_EVERY = 1000;

  // It writes them when it quits, which it never does in a browser. So they're
  // read from its memory, at places that only fit this version of the program.
  const OPTIONS_ADDRESS = 3412832;
  const SCORES_ADDRESS = 3412960;
  const OPTIONS = [
    "Sounds",
    "Music",
    "FullScreen",
    "Players",
    "Left Flipper key",
    "Right Flipper key",
    "Plunger key",
    "Left Table Bump key",
    "Right Table Bump key",
    "Bottom Table Bump key",
  ];
  const SCORES = 5;
  const NAME_SIZE = 32;

  const readSettings = () => {
    const lines = OPTIONS.map(
      (name, index) => `${name}=${HEAP32[OPTIONS_ADDRESS / 4 + index]}`,
    );
    let checksum = 0;
    for (let index = 0; index < SCORES; index += 1) {
      const start = SCORES_ADDRESS + index * (NAME_SIZE + 4);
      const bytes = HEAPU8.slice(start, start + NAME_SIZE);
      const end = bytes.indexOf(0);
      const name = bytes.slice(0, end < 0 ? NAME_SIZE : end);
      const score = HEAP32[(start + NAME_SIZE) / 4];
      // As the game counts it: with letters from -128 to 127.
      for (const letter of new Int8Array(name.buffer)) checksum += letter;
      checksum += score;
      lines.push(`${index}.Name=${new TextDecoder().decode(name)}`);
      lines.push(`${index}.Score=${score}`);
    }
    lines.push(`Verification=${checksum | 0}`);
    return `[Pinball][Settings]\n${lines.join("\n")}\n`;
  };

  let saved = host?.settings;
  const save = () => {
    const settings = readSettings();
    if (settings === saved) return;
    saved = settings;
    host?.onSettings(settings);
  };

  // Taken before the game does, to be able to copy the picture at any time.
  canvas.getContext("webgl", { preserveDrawingBuffer: true });

  const keyCodes = { F2: 113, F3: 114, F5: 116, F6: 117, F8: 119 };

  /** The game draws on every second step. */
  const STEPS_TO_NOTICE = 4;
  let steps = 0;
  let waiting = [];
  const onStep = () => {
    steps += 1;
    const due = waiting.filter(({ at }) => at <= steps);
    if (due.length === 0) return;
    waiting = waiting.filter(({ at }) => at > steps);
    for (const { resolve } of due) resolve();
  };
  const nextSteps = () =>
    new Promise((resolve) => {
      waiting.push({ at: steps + STEPS_TO_NOTICE, resolve });
    });

  let isBusy = false;
  // While it does what our menus ask, the real mouse would choose as well, and
  // without the focus it would stop halfway.
  for (const type of [
    "blur",
    "mousemove",
    "mousedown",
    "mouseup",
    "mouseenter",
    "mouseleave",
    "wheel",
  ]) {
    window.addEventListener(
      type,
      (event) => {
        if (isBusy && event.isTrusted) event.stopImmediatePropagation();
      },
      true,
    );
  }

  const run = async (action, args) => {
    isBusy = true;
    // Without the focus, the game ignores the mouse and the keyboard.
    canvas.focus();
    await nextSteps();
    await action(...args);
    isBusy = false;
    // It didn't notice, so it hears it now.
    if (!document.hasFocus()) window.dispatchEvent(new FocusEvent("blur"));
    save();
  };

  /** One after the other: with a menu open, the game ignores the keyboard. */
  let last = Promise.resolve();
  const queued =
    (action) =>
    (...args) => {
      last = last.then(() => run(action, args));
      return last;
    };

  const press = async (key) => {
    const keyCode = keyCodes[key];
    for (const type of ["keydown", "keyup"]) {
      window.dispatchEvent(
        new KeyboardEvent(type, {
          key,
          code: key,
          keyCode,
          which: keyCode,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    await nextSteps();
  };

  const click = async (x, y) => {
    const { left, top } = canvas.getBoundingClientRect();
    for (const type of ["mousemove", "mousedown", "mouseup"]) {
      canvas.dispatchEvent(
        new MouseEvent(type, {
          clientX: left + x,
          clientY: top + y,
          buttons: type === "mousedown" ? 1 : 0,
          bubbles: true,
          cancelable: true,
        }),
      );
      await nextSteps();
    }
  };

  /** Chooses from the game's own menus, which are out of sight at the top. */
  const choose = async (places) => {
    still.getContext("2d").drawImage(canvas, 0, 0);
    still.hidden = false;
    for (const [x, y] of places) await click(x, y);
    still.hidden = true;
  };

  // The right mouse button is the right flipper.
  window.addEventListener("contextmenu", (event) => event.preventDefault());

  // The full screen would stretch the page inside its window.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "F4") return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );

  const onFail = () => host?.onFail();
  window.addEventListener("error", onFail);

  window.Module = {
    canvas,
    print() {},
    postMainLoop: onStep,
    preRun: [
      () => {
        if (!host?.settings) return;
        FS.createPath("/", SETTINGS_FOLDER.slice(1), true, true);
        FS.writeFile(SETTINGS, host.settings);
      },
    ],
    postRun: [
      () => {
        window.removeEventListener("error", onFail);
        save();
        setInterval(save, SAVE_EVERY);
        window.addEventListener("blur", save);
        host?.onReady({
          press: queued(press),
          choose: queued(choose),
          focus: () => canvas.focus(),
        });
      },
    ],
    onAbort: onFail,
  };
}
