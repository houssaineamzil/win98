import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { letterOf } from "@/shared/browser-keys";

const isShown = (button: HTMLElement) =>
  button.checkVisibility({ visibilityProperty: true });

const buttonsOf = (list: Element): readonly HTMLButtonElement[] =>
  [...list.querySelectorAll<HTMLButtonElement>("button:enabled")].filter(
    // Not the ones of a menu that is open inside this one.
    (button) =>
      button.closest('[role="menu"], [role="menubar"]') === list &&
      isShown(button),
  );

const findByLetter = (list: Element, letter: string) =>
  buttonsOf(list).find((button) =>
    button.querySelector(`:scope > [data-access-key="${letter}"]`),
  );

/** Opens the menu of a button and goes to its first entry. */
const enter = (button: HTMLButtonElement): void => {
  if (button.ariaExpanded !== "true") flushSync(() => button.click());
  const menu = button.parentElement?.querySelector(':scope > [role="menu"]');
  if (menu) buttonsOf(menu)[0]?.focus();
};

const press = (button: HTMLButtonElement): void => {
  if (button.ariaHasPopup === "menu") enter(button);
  else button.click();
};

/** Goes to the menus of `root`, or opens the one with an underlined letter. */
export const enterMenuBar = (root: Element, letter: string | null): boolean => {
  const bar = root.querySelector('[role="menubar"]');
  if (!bar) return false;
  const button = letter ? findByLetter(bar, letter) : buttonsOf(bar)[0];
  if (!button) return false;
  if (letter) enter(button);
  else button.focus();
  return true;
};

const step = (
  list: Element,
  from: HTMLButtonElement,
  by: 1 | -1,
): HTMLButtonElement | undefined => {
  const buttons = buttonsOf(list);
  return buttons.at((buttons.indexOf(from) + by) % buttons.length);
};

/** Left and Right in the bar itself, or from a menu to the one beside it. */
const goAlongBar = (button: HTMLButtonElement, by: 1 | -1) => {
  const container = button.closest("[data-bar-item]");
  const bar = button.closest('[role="menubar"]');
  const own = container?.querySelector<HTMLButtonElement>(":scope > button");
  const next = bar && own && step(bar, own, by);
  if (!next) return;
  if (own.ariaExpanded === "true") enter(next);
  else next.focus();
};

const run = (button: HTMLButtonElement, key: string): boolean => {
  const list = button.closest('[role="menu"], [role="menubar"]');
  if (!list) return false;
  const isInBar = list.role === "menubar";
  const hasMenu = button.ariaHasPopup === "menu";
  switch (key) {
    case "ArrowDown":
      if (isInBar) enter(button);
      else step(list, button, 1)?.focus();
      return true;
    case "ArrowUp":
      if (isInBar) enter(button);
      else step(list, button, -1)?.focus();
      return true;
    case "ArrowRight":
      if (hasMenu && !isInBar) enter(button);
      else goAlongBar(button, 1);
      return true;
    case "ArrowLeft": {
      const parent = list.parentElement?.closest('[role="menu"]');
      const opener = list.previousElementSibling;
      if (!isInBar && parent && opener instanceof HTMLButtonElement) {
        opener.focus();
        flushSync(() => opener.click());
      } else goAlongBar(button, -1);
      return true;
    }
    case "Enter":
    case " ":
      press(button);
      return true;
    default:
      return false;
  }
};

/** Arrows, Enter and the underlined letters, while a menu has the keyboard. */
export const handleMenuKeys = (event: KeyboardEvent<HTMLElement>): void => {
  if (!(event.target instanceof Element)) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const button = event.target.closest("button");
  const list = button?.closest('[role="menu"], [role="menubar"]');
  if (!button || !list) return;
  const letter = letterOf(event.nativeEvent);
  const chosen = letter && findByLetter(list, letter);
  if (chosen) press(chosen);
  else if (!run(button, event.key) && !letter) return;
  event.preventDefault();
  // Neither the program below nor its shortcuts should get this key.
  event.stopPropagation();
};
