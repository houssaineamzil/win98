/**
 * Runs `watch` for every program that is a page of its own, like Paint. Real
 * websites don't let us listen, so there the browser keeps its keys.
 */
export const watchFrames = (
  watch: (frame: HTMLIFrameElement, page: Window) => void,
): (() => void) => {
  const listen = ({ target }: Event) => {
    if (!(target instanceof HTMLIFrameElement)) return;
    // Missing for pages of another website.
    const page = target.contentDocument?.defaultView;
    if (page) watch(target, page);
  };
  // A frame loading doesn't bubble, but it can be caught on the way down.
  document.addEventListener("load", listen, true);
  return () => document.removeEventListener("load", listen, true);
};
