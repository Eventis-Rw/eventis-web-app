"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ASSISTANT_MESSAGE_MAX,
  EMPTY_CHAT,
  assistantLinkPath,
  type AssistantAction,
  type AssistantPlatform,
} from "../lib/assistant-chat";
import { UNDER_DEVELOPMENT } from "../lib/under-development";
import {
  ASSISTANT_DEFAULTS,
  getAssistantChat,
  getAssistantConfig,
  type AssistantConfig,
} from "../web/assistant";
import { useToken } from "../web/ui";

function actionPath(action: AssistantAction, signedIn: boolean) {
  if (action.type === "link") return assistantLinkPath(action.url);
  // The report form needs an account, and is hidden while the site is gated.
  return signedIn && !UNDER_DEVELOPMENT ? "/report-problem" : "/contact";
}

export function EvieChatDrawer({
  open,
  onClose,
  onOpenGetApp,
  platform = "EVENTIS",
}: {
  open: boolean;
  onClose: () => void;
  onOpenGetApp?: () => void;
  platform?: AssistantPlatform;
}) {
  const chat = getAssistantChat(platform);
  const { messages, sending, error } = useSyncExternalStore(
    chat.subscribe,
    chat.getState,
    () => EMPTY_CHAT,
  );
  const signedIn = useToken() !== null;
  const [configs, setConfigs] = useState<
    Partial<Record<AssistantPlatform, AssistantConfig>>
  >({});
  const [draft, setDraft] = useState("");
  const { welcome, suggestions } =
    configs[platform] ?? ASSISTANT_DEFAULTS[platform];
  const configLoaded = configs[platform] !== undefined;

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || configLoaded) return;
    let current = true;
    getAssistantConfig(platform).then(
      (config) => {
        if (current) setConfigs((prev) => ({ ...prev, [platform]: config }));
      },
      () => {}, // The built-in copy stays up.
    );
    return () => {
      current = false;
    };
  }, [open, platform, configLoaded]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, error, open]);

  function sendPrompt(text: string) {
    if (chat.send(text)) setDraft("");
  }

  function handleReset() {
    chat.reset();
    setDraft("");
    inputRef.current?.focus();
  }

  if (!open) return null;

  return (
    <div className="cs-evie-layer" data-platform={platform} role="presentation">
      <div
        className="cs-evie-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="evie-chat-title"
        className="cs-evie-drawer"
      >
        <header className="cs-evie-head">
          <div className="cs-evie-identity">
            <span className="cs-evie-avatar" aria-hidden="true">
              <svg
                viewBox="8 0 128 126"
                fill="none"
                width="16"
                height="16"
              >
                <circle cx="108" cy="13" r="11" fill="#FFFFFF" />
                <path
                  fill="#FFFFFF"
                  fillRule="evenodd"
                  d="M63 28c-27 0-47 19-47 46s20 46 47 46c21 0 37-11 47-28l-18-9c-6 12-16 19-29 19-16 0-27-9-30-23l50-1 47-47c5-5 0-12-6-9L91 42C83 33 74 28 63 28Zm-29 35c4-13 14-20 29-20 12 0 21 6 25 17l-54 3Z"
                />
              </svg>
            </span>
            <div>
              <h2 id="evie-chat-title" className="cs-evie-name">
                Evie
              </h2>
              <p className="cs-evie-role">
                {platform === "FINDLOVE" ? "FindLove" : "Eventis"} AI assistant
              </p>
            </div>
          </div>

          <div className="cs-evie-head-actions">
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={handleReset}
                className="cs-evie-reset"
                title="Start a new chat"
              >
                New chat
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Evie chat"
              className="cs-icon-close"
            >
              ✕
            </button>
          </div>
        </header>

        <div ref={listRef} className="cs-evie-messages" aria-live="polite">
          <div className="cs-evie-row is-evie">
            <div className="cs-evie-bubble">{welcome}</div>
          </div>

          {messages.length === 0 ? (
            <div className="cs-evie-suggestions" aria-label="Suggested questions">
              {suggestions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => sendPrompt(item)}
                  className="cs-evie-chip"
                >
                  {item}
                </button>
              ))}
              {onOpenGetApp ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGetApp();
                  }}
                  className="cs-evie-action-pill"
                >
                  Get the Eventis App
                </button>
              ) : null}
            </div>
          ) : null}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`cs-evie-row ${msg.role === "user" ? "is-user" : "is-evie"}`}
            >
              <div className="cs-evie-bubble">{msg.text}</div>
              {msg.actions?.length ? (
                <div className="cs-evie-msg-actions">
                  {msg.actions.map((action) => {
                    const href = actionPath(action, signedIn);
                    return href ? (
                      <Link
                        key={action.type + action.label}
                        href={href}
                        onClick={onClose}
                        className="cs-evie-action-pill"
                      >
                        {action.label}
                      </Link>
                    ) : null;
                  })}
                </div>
              ) : null}
            </div>
          ))}

          {sending ? (
            <div className="cs-evie-row is-evie">
              <div className="cs-evie-bubble cs-evie-typing" aria-label="Evie is typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="cs-evie-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={chat.retry}>
                Try again
              </button>
            </div>
          ) : null}
        </div>

        <form
          className="cs-evie-composer"
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(draft);
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask Evie a question"
            aria-label="Message Evie"
            maxLength={ASSISTANT_MESSAGE_MAX}
            className="cs-evie-input"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="cs-evie-send"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 19V5" />
              <path d="m5 12 7-7 7 7" />
            </svg>
          </button>
        </form>
        <p className="cs-evie-notice">
          Evie is an AI and can make mistakes. Never share PINs, passwords or
          codes.
        </p>
      </section>
    </div>
  );
}

/** Floating button for the web app. Opens the drawer for the platform being browsed. */
export function EvieLauncher({ platform }: { platform: AssistantPlatform }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        className="cs-evie-launcher"
        data-platform={platform}
        aria-label="Chat with Evie, the support assistant"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>
      <EvieChatDrawer open={open} onClose={close} platform={platform} />
    </>
  );
}
