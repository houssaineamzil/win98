import { openDatabase, type RegistryValues } from "@/system/storage";

export type { RegistryValues };

/** Where programs keep their options and scores, one key per program. */
export const registry = {
  /** Empty when nothing was saved, or when the browser blocks storage. */
  read: async (key: string): Promise<RegistryValues> => {
    try {
      return (await (await openDatabase()).get("registry", key)) ?? {};
    } catch {
      return {};
    }
  },
  /** Without storage, what a program saves only lasts until the refresh. */
  write: async (key: string, values: RegistryValues): Promise<void> => {
    try {
      const database = await openDatabase();
      await database.put("registry", values, key);
    } catch {
      // Options and scores are never worth stopping a program for.
    }
  },
};

/** Reads saved values, using the fallback for anything missing or strange. */
export const registryReader = (values: RegistryValues) => ({
  number: (name: string, fallback: number): number => {
    const value = values[name];
    return typeof value === "number" && Number.isFinite(value)
      ? value
      : fallback;
  },
  text: (name: string, fallback: string): string => {
    const value = values[name];
    return typeof value === "string" ? value : fallback;
  },
  isOn: (name: string, fallback: boolean): boolean => {
    const value = values[name];
    return typeof value === "boolean" ? value : fallback;
  },
  /** One of a few fixed choices. */
  choice: <Choice extends string | number>(
    name: string,
    choices: readonly Choice[],
    fallback: Choice,
  ): Choice => choices.find((choice) => choice === values[name]) ?? fallback,
});
