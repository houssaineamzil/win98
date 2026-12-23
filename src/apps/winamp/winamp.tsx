import { useEffect, useEffectEvent, useRef, useState } from "react";
import Webamp, { type Track, type WindowLayout } from "webamp/butterchurn";
import type { AppProps } from "@/system/apps";
import { chooseFileToOpen, reportFileErrors } from "@/system/dialogs";
import {
  DOCUMENTS,
  extensionOf,
  type FilePath,
  files,
  nameOf,
} from "@/system/files";
import {
  useDroppedFiles,
  useWindowId,
  useWindowTitle,
  windows,
} from "@/system/windows";
import type { WinampArgs } from "./index";
import styles from "./winamp.module.scss";

const APP_NAME = "Winamp";

const firstTracks: Track[] = [
  {
    metaData: { artist: "DJ Mike Llama", title: "Llama Whippin' Intro" },
    url: "/programs/winamp/llama.mp3",
    duration: 5.322286,
  },
];

const hasGraphics = (): boolean =>
  document.createElement("canvas").getContext("webgl2") !== null;

/** Everything below each other, with the pictures of Milkdrop beside it. */
const createLayout = (): WindowLayout => ({
  main: { position: { top: 0, left: 0 } },
  equalizer: { position: { top: 116, left: 0 } },
  playlist: {
    position: { top: 232, left: 0 },
    size: { extraWidth: 0, extraHeight: 4 },
  },
  ...(hasGraphics() && {
    milkdrop: {
      position: { top: 0, left: 275 },
      size: { extraWidth: 7, extraHeight: 12 },
    },
  }),
});

const Winamp = ({ args }: AppProps<WinampArgs>) => {
  const windowId = useWindowId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [webamp, setWebamp] = useState<Webamp | null>(null);
  const [title, setTitle] = useState(APP_NAME);
  useWindowTitle(title);

  const readFile = (path: FilePath) =>
    reportFileErrors(windowId, APP_NAME, () => files.readBytes(path));

  const chooseTracks = useEffectEvent(async (): Promise<Track[]> => {
    const path = await chooseFileToOpen(windowId, {
      fileTypes: [
        {
          label: "Music (*.mp3;*.ogg;*.m4a;*.flac;*.wav)",
          extensions: ["mp3", "ogg", "m4a", "aac", "flac", "wav"],
        },
        { label: "All Files (*.*)", extensions: [] },
      ],
      folder: DOCUMENTS,
      fileName: "",
    });
    const bytes = path && (await readFile(path));
    return bytes
      ? [{ blob: new Blob([bytes]), defaultName: nameOf(path) }]
      : [];
  });

  useEffect(() => {
    let isGone = false;
    let player: Webamp | null = null;
    const start = async () => {
      // React may start effects twice, and Webamp can't be started twice.
      await Promise.resolve();
      const root = rootRef.current;
      if (isGone || !root) return;
      player = new Webamp({
        initialTracks: firstTracks,
        windowLayout: createLayout(),
        filePickers: [
          {
            contextMenuName: "My Documents...",
            filePicker: () => chooseTracks(),
            requiresNetwork: false,
          },
        ],
      });
      player.onMinimize(() => windows.minimize(windowId));
      player.onClose(() => void windows.requestClose(windowId));
      player.onTrackDidChange((track) => {
        const { artist, title: song } = track?.metaData ?? {};
        const name = [artist, song].filter(Boolean).join(" - ");
        setTitle(name ? `${name} - ${APP_NAME}` : APP_NAME);
      });
      await player.renderInto(root);
      if (!isGone) setWebamp(player);
    };
    void start();
    return () => {
      isGone = true;
      player?.stop();
      player?.dispose();
    };
  }, [windowId]);

  /** A skin changes how it looks. Everything else is played in order. */
  const openFiles = async (player: Webamp, paths: readonly FilePath[]) => {
    const tracks: Track[] = [];
    for (const path of paths) {
      const bytes = await readFile(path);
      if (!bytes) continue;
      const blob = new Blob([bytes]);
      if (extensionOf(nameOf(path)) === "wsz") {
        const url = URL.createObjectURL(blob);
        player.setSkinFromUrl(url);
        await player.skinIsLoaded();
        URL.revokeObjectURL(url);
      } else tracks.push({ blob, defaultName: nameOf(path) });
    }
    if (tracks.length > 0) player.setTracksToPlay(tracks);
  };
  const openFirst = useEffectEvent(openFiles);
  useEffect(() => {
    if (webamp && args.path) void openFirst(webamp, [args.path]);
  }, [webamp, args]);
  useDroppedFiles((paths) => {
    if (webamp) void openFiles(webamp, paths);
  });

  return <div ref={rootRef} className={styles.root} />;
};

export default Winamp;
