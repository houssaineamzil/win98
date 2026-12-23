import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { letterOf } from "@/shared/browser-keys";

/** Marks a list of buttons that the arrows go through: a `list` or a `bar`. */
const LIST = "[data-menu]";

const isShown = (button: HTMLElement) =>
  button.checkVisibility({ visibilityProperty: true });

const buttonsOf = (list: Element): readonly HTMLButtonElement[] =>
  [...list.querySelectorAll<HTMLButtonElement>("button:enabled")].filter(
    // Not the ones of a menu that is open inside this one.
    (button) => button.closest(LIST) === list && isShown(button),
  );

const findByLetter = (list: Element, letter: string) =>
  buttonsOf(list).find((button) =>
    button.querySelector(`:scope > [data-access-key="${letter}"]`),
  );

/** Opens the menu of a button and goes to its first entry. */
const enter = (button: HTMLButtonElement): void => {
  if (button.ariaExpanded !== "true") flushSync(() => button.click());
  const menu = button.parentElement?.querySelector(`:scope > ${LIST}`);
  if (menu) buttonsOf(menu)[0]?.focus();
};

const press = (button: HTMLButtonElement): void => {
  if (button.ariaHasPopup === "menu") enter(button);
  else button.click();
};

/** Goes to the menus of `root`, or opens the one with an underlined letter. */
export const enterMenuBar = (root: Element, letter: string | null): boolean => {
  const bar = root.querySelector('[data-menu="bar"]');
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
  const bar = button.closest('[data-menu="bar"]');
  const own = container?.querySelector<HTMLButtonElement>(":scope > button");
  const next = bar && own && step(bar, own, by);
  if (!next) return;
  if (own.ariaExpanded === "true") enter(next);
  else next.focus();
};

const run = (button: HTMLButtonElement, key: string): boolean => {
  const list = button.closest<HTMLElement>(LIST);
  if (!list) return false;
  const isInBar = list.dataset.menu === "bar";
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
      const parent = list.parentElement?.closest('[data-menu="list"]');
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

/** Without underlined letters, entries go by the first one of their name. */
const nextByFirstLetter = (list: Element, letter: string) => {
  const matches = buttonsOf(list).filter(
    (button) =>
      !button.querySelector("[data-access-key]") &&
      button.textContent.trim().toLowerCase().startsWith(letter),
  );
  const { activeElement } = document;
  const current = matches.findIndex((button) =>
    button.isSameNode(activeElement),
  );
  return { next: matches[(current + 1) % matches.length], matches };
};

const pressLetter = (list: Element, letter: string): void => {
  const chosen = findByLetter(list, letter);
  if (chosen) {
    press(chosen);
    return;
  }
  const { next, matches } = nextByFirstLetter(list, letter);
  next?.focus();
  // With several, people choose one with Enter.
  if (next && matches.length === 1) press(next);
};

const hasModifier = ({
  ctrlKey,
  metaKey,
  altKey,
}: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey">) =>
  ctrlKey || metaKey || altKey;

/** Runs a key on the button that has the keyboard. */
const pressOn = (button: HTMLButtonElement, event: KeyboardEvent): boolean => {
  const list = button.closest(LIST);
  if (!list) return false;
  const letter = letterOf(event);
  if (letter) pressLetter(list, letter);
  return letter !== null || run(button, event.key);
};

/** Arrows, Enter and letters, while a menu bar has the keyboard. */
export const handleMenuKeys = (
  event: ReactKeyboardEvent<HTMLElement>,
): void => {
  if (!(event.target instanceof Element) || hasModifier(event)) return;
  const button = event.target.closest("button");
  if (!button || !pressOn(button, event.nativeEvent)) return;
  event.preventDefault();
  // Neither the program below nor its shortcuts should get this key.
  event.stopPropagation();
};

/** The same for an open menu that doesn't have the keyboard yet. */
export const pressMenuKey = (root: Element, event: KeyboardEvent): boolean => {
  if (hasModifier(event)) return false;
  const { activeElement } = document;
  const button = root.contains(activeElement)
    ? activeElement?.closest("button")
    : null;
  if (button) return pressOn(button, event);
  const list = root.querySelector(LIST);
  if (!list) return false;
  const letter = letterOf(event);
  if (letter) pressLetter(list, letter);
  else if (event.key === "ArrowDown") buttonsOf(list)[0]?.focus();
  else if (event.key === "ArrowUp") buttonsOf(list).at(-1)?.focus();
  else return false;
  return true;
};
