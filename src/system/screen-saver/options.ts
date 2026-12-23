import { create } from "zustand";
import { registry, registryReader } from "@/system/registry";

export interface ScreenSaverOptions {
  /** The program that starts by itself, or `null` for none. */
  readonly appId: string | null;
  /** How long nobody has to be there. */
  readonly minutes: number;
}

export const SHORTEST_WAIT = 1;
export const LONGEST_WAIT = 99;

const KEY = "screen-saver";
const defaults: ScreenSaverOptions = { appId: null, minutes: 14 };

export const useScreenSaverOptions = create<ScreenSaverOptions>()(
  () => defaults,
);

export const loadScreenSaver = async (): Promise<void> => {
  const { number, text } = registryReader(await registry.read(KEY));
  const minutes = Math.round(number("minutes", defaults.minutes));
  useScreenSaverOptions.setState({
    appId: text("appId", "") || null,
    minutes: Math.min(LONGEST_WAIT, Math.max(SHORTEST_WAIT, minutes)),
  });
};

export const saveScreenSaver = async ({
  appId,
  minutes,
}: ScreenSaverOptions): Promise<void> => {
  useScreenSaverOptions.setState({ appId, minutes });
  await registry.write(KEY, { appId: appId ?? "", minutes });
};
