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
  write: async (key: string, values: RegistryValues): Promise<void> => {
    const database = await openDatabase();
    await database.put("registry", values, key);
  },
};
