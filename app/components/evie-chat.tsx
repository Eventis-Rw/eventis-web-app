"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface EvieAction {
  label: string;
  href?: string;
  external?: boolean;
  openGetApp?: boolean;
}

interface EvieMessage {
  id: string;
  sender: "evie" | "user";
  text: string;
  actions?: EvieAction[];
}

const INITIAL_SUGGESTIONS: string[] = [
  "What is Eventis?",
  "How do tickets work?",
  "Host an event",
  "About Find Love",
  "Get the mobile app",
];

const WELCOME_MESSAGE: EvieMessage = {
  id: "evie-welcome",
  sender: "evie",
  text: "Hi! I'm Evie, your Eventis assistant. Ask me anything about discovering events, tickets, Live rooms, organising events, Find Love, or getting the mobile app.",
};

interface KnowledgeRule {
  keywords: RegExp;
  reply: string;
  actions?: EvieAction[];
}

const KNOWLEDGE_RULES: KnowledgeRule[] = [
  {
    keywords: /\b(hi|hello|hey|yo|good morning|good afternoon|good evening|muraho|mwaramutse)\b/i,
    reply:
      "Hey there! I'm Evie, the Eventis assistant. What can I help you with today — tickets, hosting events, Eventis Live, Find Love, or the mobile app?",
  },
  {
    keywords: /\b(who are you|your name|what are you|evie|what can you do)\b/i,
    reply:
      "I'm Evie, Eventis's built-in assistant. I can answer questions about Eventis features, event tickets & cancellations, Organiser tools, Eventis Live, Find Love (18+), and help you reach our support team.",
  },
  {
    keywords: /\b(testing|test phase|get started|web app|website|desktop|launch|coming soon|when will web)\b/i,
    reply:
      "Eventis Web is currently in its testing phase while we polish the desktop experience. You can already enjoy the full Eventis experience on iOS and Android right now.",
    actions: [{ label: "Get the Eventis App", openGetApp: true }],
  },
  {
    keywords: /\b(download|install|mobile app|ios|android|iphone|play store|app store|get app)\b/i,
    reply:
      "Eventis is available on mobile for both iOS and Android. Tap below to open the App Store and Google Play download links.",
    actions: [{ label: "Open Download Links", openGetApp: true }],
  },
  {
    keywords: /\b(ticket|tickets|book|booking|buy|purchase|qr|refund|cancel|cancellation|seat|seats|3d|venue|momo|pay|payment)\b/i,
    reply:
      "Tickets booked on Eventis are delivered directly to your account with a scannable QR code—including interactive 2D & 3D seat selection for supported venues. For refund and cancellation eligibility, check our Cancellation Policy.",
    actions: [
      { label: "Cancellation Policy", href: "/legal/refunds" },
      { label: "Get the Eventis App", openGetApp: true },
    ],
  },
  {
    keywords: /\b(live|livestream|stream|audio room|video live|broadcast|stage|co-host|cohost)\b/i,
    reply:
      "Eventis Live lets hosts run interactive Video and Audio live rooms, link events directly to a stream, invite guests onto stage, and engage audiences with real-time reactions and chat—all available in the Eventis mobile app.",
    actions: [{ label: "Get the Eventis App", openGetApp: true }],
  },
  {
    keywords: /\b(organiser|organizer|host an event|post event|create event|publish|scanner|check-in|checkin|pricing|plan|business|venue studio)\b/i,
    reply:
      "Eventis Organisers can create and publish events, build 2D/3D venue seating layouts, configure ticket tiers, invite scanner staff for QR check-in, and track sales in real time.",
    actions: [
      { label: "Organiser Terms", href: "/legal/organiser" },
      { label: "Contact Partnership Team", href: "/contact" },
    ],
  },
  {
    keywords: /\b(find love|findlove|dating|match|matches|18\+|private vip|vip|verify|verification)\b/i,
    reply:
      "Find Love is Eventis's 18+ social discovery space. Members complete 18+ identity and photo verification before connecting, with dedicated Public and Private VIP privacy rules to keep interactions safe and authentic.",
    actions: [
      { label: "Find Love Terms", href: "/legal/findloveTerms" },
      { label: "Find Love Guidelines", href: "/legal/findloveGuidelines" },
    ],
  },
  {
    keywords: /\b(chat|message|messages|group chat|group|call|calls|voice call|video call)\b/i,
    reply:
      "Eventis includes direct and group chats with media, documents, event sharing, and audio/video group calls so you can coordinate plans with friends before and after any event.",
    actions: [{ label: "Get the Eventis App", openGetApp: true }],
  },
  {
    keywords: /\b(ride|rides|transport|taxi|moto|car|driver)\b/i,
    reply:
      "Heading to an event? Rides helps you move smoothly to your next destination. You can download the Rides app directly below.",
    actions: [
      {
        label: "Get Rides App",
        href: "https://www.rides.rw/download",
        external: true,
      },
    ],
  },
  {
    keywords: /\b(delete|account|privacy|data|gdpr|terms|cookie|safety|report|block|guidelines)\b/i,
    reply:
      "You can delete your account anytime from Settings inside the Eventis mobile app. For data, privacy, or safety requests, review our policies or contact our team directly.",
    actions: [
      { label: "Privacy Policy", href: "/legal/privacy" },
      { label: "Help Center", href: "/help" },
      { label: "Contact Us", href: "/contact" },
    ],
  },
  {
    keywords: /\b(contact|support|help|email|human|agent|team|partner|partnership|sponsor|bug|problem|issue)\b/i,
    reply:
      "Our team is happy to help! Send us a note through the Contact Us page or email info@eventis.today and we'll get back to you shortly.",
    actions: [
      { label: "Open Contact Us", href: "/contact" },
      { label: "Email info@eventis.today", href: "mailto:info@eventis.today", external: true },
    ],
  },
  {
    keywords: /\b(what is eventis|about eventis|eventis|features|how does it work)\b/i,
    reply:
      "Eventis connects people with possibilities—discover curated events, book QR tickets with 2D/3D venue seating, join Audio & Video Live rooms, chat & call in groups, and explore Find Love (18+), all in one platform.",
    actions: [
      { label: "Get the Eventis App", openGetApp: true },
      { label: "Help Center", href: "/help" },
    ],
  },
];

function getEvieReply(query: string): { text: string; actions?: EvieAction[] } {
  const trimmed = query.trim();
  for (const rule of KNOWLEDGE_RULES) {
    if (rule.keywords.test(trimmed)) {
      return { text: rule.reply, actions: rule.actions };
    }
  }
  return {
    text: "I don't have a specific answer for that yet, but I can help with Eventis tickets, Live rooms, hosting events, Find Love, or the mobile app—or connect you straight to our team.",
    actions: [
      { label: "Contact Our Team", href: "/contact" },
      { label: "Help Center", href: "/help" },
    ],
  };
}

export function EvieChatDrawer({
  open,
  onClose,
  onOpenGetApp,
}: {
  open: boolean;
  onClose: () => void;
  onOpenGetApp: () => void;
}) {
  const [messages, setMessages] = useState<EvieMessage[]>([WELCOME_MESSAGE]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyTimerRef = useRef<number | null>(null);
  const nextIdRef = useRef(1);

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
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing, open]);

  function sendPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text || typing) return;

    nextIdRef.current += 1;
    const userMsg: EvieMessage = {
      id: `user-${nextIdRef.current}`,
      sender: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setDraft("");

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      const reply = getEvieReply(text);
      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `evie-${nextIdRef.current}`,
          sender: "evie",
          text: reply.text,
          actions: reply.actions,
        },
      ]);
      return;
    }

    setTyping(true);
    replyTimerRef.current = window.setTimeout(() => {
      const reply = getEvieReply(text);
      nextIdRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `evie-${nextIdRef.current}`,
          sender: "evie",
          text: reply.text,
          actions: reply.actions,
        },
      ]);
      setTyping(false);
      replyTimerRef.current = null;
    }, 340);
  }

  function handleReset() {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setTyping(false);
    setMessages([WELCOME_MESSAGE]);
    setDraft("");
    inputRef.current?.focus();
  }

  if (!open) return null;

  const showSuggestions = messages.length === 1 && !typing;

  return (
    <div className="cs-evie-layer" role="presentation">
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
              <span className="cs-evie-status-dot" />
            </span>
            <div>
              <h2 id="evie-chat-title" className="cs-evie-name">
                Evie
              </h2>
              <p className="cs-evie-role">Eventis Assistant · Online</p>
            </div>
          </div>

          <div className="cs-evie-head-actions">
            {messages.length > 1 ? (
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
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`cs-evie-row ${msg.sender === "user" ? "is-user" : "is-evie"}`}
            >
              <div className="cs-evie-bubble">{msg.text}</div>
              {msg.actions && msg.actions.length > 0 ? (
                <div className="cs-evie-msg-actions">
                  {msg.actions.map((action) =>
                    action.openGetApp ? (
                      <button
                        key={action.label}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenGetApp();
                        }}
                        className="cs-evie-action-pill"
                      >
                        {action.label}
                      </button>
                    ) : action.external && action.href ? (
                      <a
                        key={action.label}
                        href={action.href}
                        target={action.href.startsWith("http") ? "_blank" : undefined}
                        rel={
                          action.href.startsWith("http")
                            ? "noopener noreferrer"
                            : undefined
                        }
                        className="cs-evie-action-pill"
                      >
                        {action.label}
                      </a>
                    ) : action.href ? (
                      <Link
                        key={action.label}
                        href={action.href}
                        onClick={onClose}
                        className="cs-evie-action-pill"
                      >
                        {action.label}
                      </Link>
                    ) : null,
                  )}
                </div>
              ) : null}
            </div>
          ))}

          {showSuggestions ? (
            <div className="cs-evie-suggestions" aria-label="Suggested questions">
              {INITIAL_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => sendPrompt(item)}
                  className="cs-evie-chip"
                >
                  {item}
                </button>
              ))}
            </div>
          ) : null}

          {typing ? (
            <div className="cs-evie-row is-evie">
              <div className="cs-evie-bubble cs-evie-typing" aria-label="Evie is typing">
                <span />
                <span />
                <span />
              </div>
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
            placeholder="Ask Evie anything about Eventis..."
            aria-label="Message Evie"
            maxLength={500}
            className="cs-evie-input"
          />
          <button
            type="submit"
            disabled={!draft.trim() || typing}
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
      </section>
    </div>
  );
}
