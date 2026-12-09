"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon, type IconName } from "./icons";
import { api } from "./api";

export function ChatPopover({
  label,
  icon = "more",
  className = "",
  children,
}: {
  label: string;
  icon?: IconName;
  className?: string;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const [position, setPosition] = useState({ top: 0, left: 0 });
  return (
    <>
      <button
        className={"chat-icon-button " + className}
        type="button"
        aria-label={label}
        title={label}
        popoverTarget={id}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPosition({
            left: Math.max(
              12,
              Math.min(rect.right - 224, window.innerWidth - 236),
            ),
            top: Math.max(
              12,
              Math.min(rect.bottom + 6, window.innerHeight - 320),
            ),
          });
        }}
      >
        <Icon name={icon} size={20} />
      </button>
      <div
        id={id}
        popover="auto"
        className="chat-popover"
        style={position}
        aria-label={label}
      >
        {children(() => document.getElementById(id)?.hidePopover())}
      </div>
    </>
  );
}

export function ChatDialog({
  title,
  open = true,
  close,
  children,
}: {
  title: string;
  open?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) node.showModal();
    else if (!open && node?.open) node.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="chat-dialog"
      aria-labelledby={titleId}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            e.currentTarget.close();
        }
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button
          className="chat-icon-button"
          type="button"
          aria-label="Close dialog"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export type ComposerTarget = {
  id: string;
  kind: "reply" | "edit";
  author: string;
  text: string;
};

export function ChatComposer({
  target,
  cancelTarget,
  send,
  attach,
  poll,
  maxLength = 4000,
  placeholder = "Type a message",
}: {
  target: ComposerTarget | null;
  cancelTarget: () => void;
  send: (text: string) => Promise<void>;
  attach?: () => void;
  poll?: () => void;
  maxLength?: number;
  placeholder?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const savedDraft = useRef("");
  const previousTarget = useRef<ComposerTarget | null>(null);
  // An edit temporarily uses the composer; keep the user's unsent draft.
  useLayoutEffect(() => {
    const input = textarea.current;
    if (!input) return;
    if (target?.kind === "edit") {
      if (previousTarget.current?.kind !== "edit")
        savedDraft.current = input.value;
      input.value = target.text;
    } else if (previousTarget.current?.kind === "edit") {
      input.value = savedDraft.current;
    }
    previousTarget.current = target;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 140) + "px";
    if (target) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, [target]);
  return (
    <div className="thread-composer">
      {target && (
        <div className="composer-context">
          <Icon name={target.kind === "edit" ? "edit" : "reply"} size={19} />
          <div>
            <strong>
              {target.kind === "edit"
                ? "Edit message"
                : "Reply to " + target.author}
            </strong>
            <p>{target.text}</p>
          </div>
          <button
            className="chat-icon-button"
            type="button"
            aria-label={target.kind === "edit" ? "Cancel edit" : "Cancel reply"}
            onClick={cancelTarget}
            disabled={busy}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      <form
        className="chat-compose-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = textarea.current;
          const text = input?.value.trim();
          if (!text || busy || !input) return;
          setBusy(true);
          setError("");
          try {
            await send(text);
            if (target?.kind !== "edit") input.value = "";
            input.style.height = "auto";
            cancelTarget();
            input.focus();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {(attach || poll) && (
          <ChatPopover label="Add to chat" icon="plus">
            {(close) => (
              <>
                {attach && (
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      attach();
                    }}
                  >
                    <Icon name="attach" size={19} /> Photo or file
                  </button>
                )}
                {poll && (
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      poll();
                    }}
                  >
                    <Icon name="chart" size={19} /> Create poll
                  </button>
                )}
              </>
            )}
          </ChatPopover>
        )}
        <textarea
          ref={textarea}
          name="message"
          aria-label="Message"
          placeholder={placeholder}
          rows={1}
          maxLength={maxLength}
          autoComplete="off"
          required
          readOnly={busy}
          onChange={(e) => {
            e.currentTarget.style.height = "auto";
            e.currentTarget.style.height =
              Math.min(e.currentTarget.scrollHeight, 140) + "px";
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          className="chat-send"
          type="submit"
          aria-label={target?.kind === "edit" ? "Save edit" : "Send message"}
          disabled={busy}
        >
          <Icon name={target?.kind === "edit" ? "check" : "share"} size={21} />
        </button>
      </form>
      {error && (
        <p className="composer-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ChatTimeline({
  latest,
  readPath,
  sent,
  readMethod = "PATCH",
  onRead,
  children,
}: {
  latest?: string;
  readPath: string;
  sent: number;
  readMethod?: "PATCH" | "POST";
  onRead?: () => void;
  children: ReactNode;
}) {
  const node = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null),
    follow = useRef(true);
  useEffect(() => {
    void api(readPath, readMethod)
      .then(() => onRead?.())
      .catch(() => {});
  }, [readPath, readMethod, latest, onRead]);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (node.current && follow.current)
        node.current.scrollTop = node.current.scrollHeight;
    });
    if (content.current) observer.observe(content.current);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    follow.current = true;
    if (node.current) node.current.scrollTop = node.current.scrollHeight;
  }, [sent]);
  useLayoutEffect(() => {
    if (node.current && follow.current)
      node.current.scrollTop = node.current.scrollHeight;
  }, [latest]);
  return (
    <div
      className="message-timeline"
      ref={node}
      onScroll={(e) => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
    >
      <div className="timeline-content" ref={content}>
        {children}
      </div>
    </div>
  );
}
