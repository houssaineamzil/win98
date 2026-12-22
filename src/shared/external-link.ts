/** Opens a website in a new browser tab. Anything that isn't https is ignored. */
export const openExternalLink = (url: string): void => {
  if (!URL.canParse(url) || new URL(url).protocol !== "https:") return;
  window.open(url, "_blank", "noopener,noreferrer");
};
