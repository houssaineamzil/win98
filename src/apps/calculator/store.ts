import { createStore } from "zustand";
import { registry, registryReader } from "@/system/registry";
import {
  type Calculator,
  changeView,
  newCalculator,
  type View,
} from "./engine";

const KEY = "calculator";
const views: readonly View[] = ["standard", "scientific"];

/** Read once, when the program is first used. */
export const savedView: Promise<View> = registry
  .read(KEY)
  .then((values) => registryReader(values).choice("View", views, "standard"));

export const saveView = (view: View): void =>
  void registry.write(KEY, { View: view });

/** One calculator, shared by its window and its Statistics Box. */
export const createCalculatorStore = (view: View) =>
  createStore<Calculator>()(() => changeView(newCalculator, view));

export type CalculatorStore = ReturnType<typeof createCalculatorStore>;
