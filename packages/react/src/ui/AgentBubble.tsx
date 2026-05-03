import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Sparkles } from "lucide-react";
import { AgentChat } from "./AgentChat.js";
import { ensureStyles } from "./styles.js";

export type BubblePosition = "bottom-right" | "bottom-left" | "top-right" | "top-left";

export interface AgentBubbleProps {
  position?: BubblePosition;
  label?: string;
  icon?: ReactNode;
  theme?: "light" | "dark" | "system";
  /** Show the small green "alive" indicator on the trigger. Default true. */
  showStatus?: boolean;
  /** Render custom content inside the panel instead of the default chat. */
  children?: ReactNode;
}

export function AgentBubble({
  position = "bottom-right",
  label = "Ask AI",
  icon,
  theme = "system",
  showStatus = true,
  children,
}: AgentBubbleProps) {
  ensureStyles();
  const [open, setOpen] = useState(false);

  const themeAttr = theme === "system" ? undefined : theme;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="wisp-trigger"
          data-pos={position}
          {...(themeAttr && { "data-wisp-theme": themeAttr })}
          aria-label={label}
        >
          <span className="wisp-trigger__icon">
            {icon ?? <Sparkles size={22} aria-hidden="true" strokeWidth={2.2} />}
          </span>
          {showStatus && (
            <span className="wisp-trigger__status" aria-hidden="true" />
          )}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="wisp-overlay" />
        <Dialog.Content
          className="wisp-panel"
          data-pos={position}
          {...(themeAttr && { "data-wisp-theme": themeAttr })}
          aria-describedby={undefined}
        >
          <Dialog.Title
            style={{
              position: "absolute",
              width: 1,
              height: 1,
              padding: 0,
              margin: -1,
              overflow: "hidden",
              clip: "rect(0 0 0 0)",
              whiteSpace: "nowrap",
              border: 0,
            }}
          >
            {label}
          </Dialog.Title>
          {children ?? <AgentChat title={label} onClose={() => setOpen(false)} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
