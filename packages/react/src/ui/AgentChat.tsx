import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowUp, Sparkles, Square, X } from "lucide-react";
import type { Message } from "@wisp/core";
import { useChat } from "../hooks.js";
import { ensureStyles } from "./styles.js";

interface ChatRootProps {
  children?: ReactNode;
  className?: string;
  onClose?: (() => void) | undefined;
  title?: string | undefined;
  /** Suggested first messages shown on the empty state. */
  suggestions?: string[] | undefined;
}

function ChatRoot({ children, className, onClose, title, suggestions }: ChatRootProps) {
  ensureStyles();
  return (
    <div className={["wisp-chat", className].filter(Boolean).join(" ")} data-wisp-chat>
      {children ?? (
        <DefaultChatLayout
          onClose={onClose}
          title={title}
          {...(suggestions && { suggestions })}
        />
      )}
    </div>
  );
}

interface HeaderProps {
  children?: ReactNode;
  onClose?: (() => void) | undefined;
  className?: string;
}

function Header({ children, onClose, className }: HeaderProps) {
  return (
    <div className={["wisp-chat__header", className].filter(Boolean).join(" ")}>
      <div className="wisp-chat__title">
        <span className="wisp-chat__avatar" aria-hidden="true">
          <Sparkles size={15} strokeWidth={2.4} />
        </span>
        <span>{children ?? "Ask AI"}</span>
        <span className="wisp-chat__status-dot" aria-hidden="true" />
      </div>
      {onClose && (
        <button
          type="button"
          className="wisp-chat__close"
          aria-label="Close chat"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface MessagesProps {
  className?: string;
  renderMessage?: (msg: Message, index: number) => ReactNode;
  emptyState?: ReactNode;
}

function Messages({ className, renderMessage, emptyState }: MessagesProps) {
  const { messages, streamingText, isStreaming } = useChat();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streamingText]);

  const showEmpty = messages.length === 0 && !isStreaming;

  return (
    <div
      ref={ref}
      role="log"
      aria-live="polite"
      className={["wisp-chat__messages", className].filter(Boolean).join(" ")}
    >
      {showEmpty && (emptyState ?? <DefaultEmptyState />)}
      {messages.map((m, i) =>
        renderMessage ? renderMessage(m, i) : <DefaultMessage key={i} message={m} />,
      )}
      {isStreaming && streamingText && (
        <div className="wisp-msg wisp-msg__streaming" data-role="assistant">
          {streamingText}
        </div>
      )}
    </div>
  );
}

function DefaultEmptyState() {
  return (
    <div className="wisp-welcome">
      <div className="wisp-welcome__badge" aria-hidden="true">
        <Sparkles size={20} strokeWidth={2.2} />
      </div>
      <div className="wisp-welcome__title">How can I help?</div>
      <div className="wisp-welcome__hint">
        Ask anything, or use a slash command. I'll call the right tool and stream the result back.
      </div>
    </div>
  );
}

function DefaultMessage({ message }: { message: Message }) {
  if (message.role === "tool") {
    const result = (message as { result: unknown }).result;
    const name = (message as { name: string }).name;
    const formatted =
      typeof result === "string" ? result : JSON.stringify(result, null, 0);
    return (
      <div className="wisp-msg" data-role="tool">
        <strong>{name}</strong>
        <span style={{ opacity: 0.75 }}>→ {formatted}</span>
      </div>
    );
  }
  if (message.role === "assistant" && "toolCalls" in message) {
    return null;
  }
  if (message.role === "system") return null;
  return (
    <div className="wisp-msg" data-role={message.role}>
      {(message as { content: string }).content}
    </div>
  );
}

interface InputProps {
  placeholder?: string;
  className?: string;
  onSubmit?: (text: string) => void;
}

function Input({ placeholder = "Ask anything...", className, onSubmit }: InputProps) {
  const { send, isStreaming, abort } = useChat();
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const text = value.trim();
    if (!text || isStreaming) return;
    setValue("");
    onSubmit?.(text);
    void send(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  // Auto-grow textarea up to max-height (CSS caps at 140px).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [value]);

  const sendDisabled = !isStreaming && value.trim().length === 0;
  const handleClick = () => (isStreaming ? abort() : submit());

  return (
    <form
      onSubmit={submit}
      className={["wisp-chat__input", className].filter(Boolean).join(" ")}
    >
      <div className="wisp-chat__textarea-wrap">
        <textarea
          ref={ref}
          className="wisp-chat__textarea"
          rows={1}
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Message"
        />
      </div>
      <button
        type="button"
        className="wisp-chat__send"
        disabled={sendDisabled}
        data-streaming={isStreaming ? "true" : "false"}
        aria-label={isStreaming ? "Stop generating" : "Send"}
        onClick={handleClick}
      >
        {isStreaming ? (
          <Square size={14} fill="currentColor" strokeWidth={0} />
        ) : (
          <ArrowUp size={18} strokeWidth={2.4} />
        )}
      </button>
    </form>
  );
}

interface DefaultLayoutProps {
  onClose?: (() => void) | undefined;
  title?: string | undefined;
  suggestions?: string[] | undefined;
}

function DefaultChatLayout({ onClose, title, suggestions }: DefaultLayoutProps) {
  const { error } = useChat();
  return (
    <>
      <Header onClose={onClose}>{title ?? "Ask AI"}</Header>
      <Messages
        {...(suggestions && {
          emptyState: <SuggestionsEmptyState suggestions={suggestions} />,
        })}
      />
      {error && (
        <div className="wisp-chat__error" role="alert">
          {error.message}
        </div>
      )}
      <Input />
    </>
  );
}

function SuggestionsEmptyState({ suggestions }: { suggestions: string[] }) {
  const { send } = useChat();
  return (
    <div className="wisp-welcome">
      <div className="wisp-welcome__badge" aria-hidden="true">
        <Sparkles size={20} strokeWidth={2.2} />
      </div>
      <div className="wisp-welcome__title">How can I help?</div>
      <div className="wisp-welcome__hint">Try one of these to get started.</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, width: "100%", maxWidth: 320 }}>
        {suggestions.map((s, i) => (
          <button
            key={i}
            type="button"
            className="wisp-msg"
            data-role="assistant"
            onClick={() => void send(s)}
            style={{ cursor: "pointer", textAlign: "left", maxWidth: "100%", border: "1px solid var(--wisp-border)" }}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

export const AgentChat = Object.assign(ChatRoot, {
  Header,
  Messages,
  Input,
});

export type { ChatRootProps as AgentChatProps, HeaderProps, MessagesProps, InputProps };
