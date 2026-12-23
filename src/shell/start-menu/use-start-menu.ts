import { create } from "zustand";

export const useStartMenu = create<{ readonly isOpen: boolean }>()(() => ({
  isOpen: false,
}));

export const toggleStartMenu = (): void =>
  useStartMenu.setState(({ isOpen }) => ({ isOpen: !isOpen }));

export const closeStartMenu = (): void =>
  useStartMenu.setState({ isOpen: false });
