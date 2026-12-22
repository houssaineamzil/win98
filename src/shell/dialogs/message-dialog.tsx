import { useEffect } from "react";
import type { IconName } from "@/shared/icon-name";
import type {
  DialogButton,
  MessageDialogRequest,
  MessageIcon,
} from "@/system/dialogs";
import { Button, Message, playSound } from "@/ui";
import { DialogFrame, type DialogPlacement } from "./dialog-frame";

const icons: Record<MessageIcon, IconName> = {
  error: "msg_error-2",
  information: "msg_information-2",
  question: "msg_question-2",
  warning: "msg_warning-2",
};

const labels: Record<DialogButton, string> = {
  ok: "OK",
  cancel: "Cancel",
  yes: "Yes",
  no: "No",
  connect: "Connect",
  "stay-offline": "Stay Offline",
};

const WIDTH = 340;
const TEXT_LINE = { height: 16, characters: 42 };
const CHROME_HEIGHT = 112;

/** Tall enough for the text, so the dialog can open centered. */
const heightFor = (message: string): number => {
  const lines = message
    .split("\n")
    .reduce(
      (total, line) =>
        total + Math.max(1, Math.ceil(line.length / TEXT_LINE.characters)),
      0,
    );
  return CHROME_HEIGHT + Math.max(1, lines - 1) * TEXT_LINE.height;
};

export const MessageDialog = ({
  dialog,
  ...placement
}: DialogPlacement & { readonly dialog: MessageDialogRequest }) => {
  useEffect(() => {
    if (dialog.icon !== "information") playSound("chord");
  }, [dialog.icon]);

  return (
    <DialogFrame
      dialog={dialog}
      size={{ width: WIDTH, height: heightFor(dialog.message) }}
      {...placement}
    >
      <Message icon={icons[dialog.icon]} text={dialog.message}>
        {dialog.choices.map(({ button, choose }, index) => (
          <Button key={button} onClick={choose} autoFocus={index === 0}>
            {labels[button]}
          </Button>
        ))}
      </Message>
    </DialogFrame>
  );
};
