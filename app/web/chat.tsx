"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { GroupCall } from "./group-call";
import {
  CHAT_THEMES,
  setChatTheme,
  useChatTheme,
  type ChatThemeId,
} from "./chat-themes";
import {
  ChatTimeline,
  ChatComposer,
  ChatDialog,
  ChatPopover,
  type ComposerTarget,
} from "./chat-controls";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { parseGroupCallInvite } from "../lib/group-call-invite";
import { useCalls } from "./calls";
import { api } from "./api";
import {
  ActionForm,
  Field,
  Links,
  Member,
  Result,
  useData,
  useToken,
} from "./ui";
import type { EventRow, List } from "./events";

type Person = {
  avatarUrl?: string;
  id: string;
  username: string;
  displayName?: string;
};
type Message = {
  id: string;
  senderId: string;
  content: string | null;
  createdAt: string;
  deletedAt: string | null;
  editedAt?: string | null;
  replyToId?: string | null;
  forwardedFromId?: string | null;
  reactions?: { userId: string; emoji: string }[];
  receipts?: {
    participantId: string;
    readAt: string | null;
    deliveredAt: string | null;
  }[];
  poll?: {
    id: string;
    question: string;
    options: { id: string; text: string; voterIds: string[] }[];
  };
  attachments: { id: string; fileName: string }[];
};
type Conversation = {
  avatarUrl?: string;
  id: string;
  title?: string;
  type: string;
  participants: {
    userId: string;
    isMuted?: boolean;
    isArchived?: boolean;
    profile?: Person;
  }[];
  unreadCount: number;
  lastMessage?: Message;
};
function name(c: Conversation, me?: string) {
  return (
    c.title ||
    c.participants
      .filter((p) => p.userId !== me)
      .map((p) => p.profile?.username || p.profile?.displayName)
      .filter(Boolean)
      .join(", ") ||
    "Conversation"
  );
}
// Mobile appends machine-readable data after the human-readable message.
const tagPattern =
  /\s*(?:\[\[EVENTIS_(?:LIST_OP|LIST|CALL|STORY):[^\]\n]+\]\]|\[eventis-call:(?:VIDEO|VOICE):[a-zA-Z0-9_-]+\])\s*$/;
function messageParts(content = "") {
  let text = content;
  while (tagPattern.test(text)) text = text.replace(tagPattern, "");
  return { text: text.trim(), suffix: content.slice(text.length) };
}
function messageLabel(m?: Message) {
  if (!m) return "Open conversation";
  if (m.deletedAt) return "Message deleted";
  const clean = messageParts(m.content || "").text;
  if (clean) return clean;
  if (m.poll) return m.poll.question;
  if (m.attachments?.length) return m.attachments[0].fileName;
  if (m.content?.includes("[[EVENTIS_LIST_OP:")) return "List updated";
  if (m.content?.includes("[[EVENTIS_LIST:")) return "Shared list";
  return m.content ? "Conversation update" : "";
}
function SharedEvent({ id, text }: { id: string; text: string }) {
  const data = useData<EventRow>("/events/" + encodeURIComponent(id));
  const event = data?.value;
  return (
    <Link className="shared-event-card" href={"/event/" + id}>
      {event?.cover_image && (
        <Artwork className="shared-event-art" src={event.cover_image} />
      )}
      <span>
        <strong>{event?.title || text || "Shared event"}</strong>
        {event && (
          <small>
            {[event.start_date, event.location].filter(Boolean).join(" · ")}
          </small>
        )}
        <span className="shared-event">
          <Icon name="ticket" size={15} />
          Open event <Icon name="arrow" size={14} />
        </span>
      </span>
    </Link>
  );
}
function MessageBody({ m }: { m: Message }) {
  const text = messageLabel(m);
  const urlMatch = text.match(/https?:\/\/[^\s]+\/event\/([a-zA-Z0-9_-]+)\s*$/);
  let url: URL | null = null;
  try {
    url = urlMatch ? new URL(urlMatch[0].trim()) : null;
  } catch {
    /* Keep malformed shared links as message text. */
  }
  const event =
    url && (url.hostname === "eventis.app" || url.origin === location.origin)
      ? urlMatch
      : null;
  const call =
    !m.deletedAt &&
    m.content?.match(
      /\[\[EVENTIS_CALL:(VOICE|VIDEO):(MISSED|ENDED|REJECTED|CANCELLED)(?::(\d+))?\]\]/,
    );
  if (call)
    return (
      <div className="call-record">
        <span className="tile-icon">
          <Icon name={call[1] === "VIDEO" ? "live" : "phone"} />
        </span>
        <div>
          <strong>{call[1] === "VIDEO" ? "Video call" : "Voice call"}</strong>
          <small>
            {call[2] === "ENDED" && call[3]
              ? Number(call[3]) >= 60
                ? Math.floor(Number(call[3]) / 60) +
                  " min " +
                  (Number(call[3]) % 60) +
                  " sec"
                : call[3] + " sec"
              : {
                  MISSED: "Missed",
                  ENDED: "Ended",
                  REJECTED: "Declined",
                  CANCELLED: "No answer",
                }[call[2]]}
          </small>
        </div>
      </div>
    );
  if (!m.deletedAt && !m.content && (m.poll || m.attachments?.length))
    return null;
  return event && !m.deletedAt ? (
    <SharedEvent
      id={event[1]}
      text={
        text
          .slice(0, event.index)
          .replace(/^Check out this event: /, "")
          .split("\n")[0]
      }
    />
  ) : (
    <p className="message-text">{text}</p>
  );
}
function ThreadList({
  version,
  me,
  archived = false,
  active,
}: {
  version: number;
  me?: string;
  archived?: boolean;
  active?: string;
}) {
  const [query, setQuery] = useState(""),
    [unread, setUnread] = useState(false);
  return (
    <>
      <div className="inbox-filters">
        <label className="inline-search">
          <Icon name="search" size={15} />
          <span className="sr-only">Search conversations</span>
          <input
            type="search"
            value={query}
            placeholder="Search chats"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="segmented">
          <button aria-pressed={!unread} onClick={() => setUnread(false)}>
            All
          </button>
          <button aria-pressed={unread} onClick={() => setUnread(true)}>
            Unread
          </button>
        </div>
      </div>
      <Result<List<Conversation>>
        path={"/chat/conversations?service=EVENTIS&archived=" + archived}
        version={version}
      >
        {(r) => {
          const filtered = r.items.filter(
            (c) =>
              (!unread || c.unreadCount > 0) &&
              name(c, me).toLowerCase().includes(query.toLowerCase()),
          );
          return filtered.length ? (
            filtered.map((c) => (
              <Link
                className="thread-row"
                aria-current={active === c.id ? "page" : undefined}
                key={c.id}
                href={"/chat/" + c.id}
              >
                <Artwork
                  className="avatar-art"
                  src={
                    c.avatarUrl ||
                    (c.type === "DIRECT"
                      ? c.participants.find((p) => p.userId !== me)?.profile
                          ?.avatarUrl
                      : null)
                  }
                  initial={name(c, me)[0]}
                />
                <span className="thread-preview">
                  <strong>{name(c, me)}</strong>
                  <small>{messageLabel(c.lastMessage)}</small>
                </span>
                <span className="thread-status">
                  {c.lastMessage && (
                    <time dateTime={c.lastMessage.createdAt}>
                      {new Date(
                        c.lastMessage.createdAt,
                      ).toLocaleDateString() === new Date().toLocaleDateString()
                        ? new Date(c.lastMessage.createdAt).toLocaleTimeString(
                            undefined,
                            { hour: "numeric", minute: "2-digit" },
                          )
                        : new Date(c.lastMessage.createdAt).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" },
                          )}
                    </time>
                  )}
                  {c.unreadCount > 0 && (
                    <span
                      className="unread-count"
                      aria-label={c.unreadCount + " unread"}
                    >
                      {c.unreadCount}
                    </span>
                  )}
                </span>
              </Link>
            ))
          ) : (
            <EmptyState
              icon="chat"
              title={
                query || unread
                  ? "No matching conversations"
                  : "No conversations yet"
              }
            >
              <Link href="/chat/search">Start a conversation</Link>
            </EmptyState>
          );
        }}
      </Result>
    </>
  );
}
function Thread({
  id,
  v,
  refresh,
  me,
}: {
  id: string;
  v: number;
  refresh: () => void;
  me?: string;
}) {
  const base = "/chat/conversations/" + id;
  const calls = useCalls();
  const [sendVersion, didSend] = useState(0);
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState<
    (ComposerTarget & { original: string }) | null
  >(null);
  const [dialog, setDialog] = useState<
    "attachment" | "poll" | "settings" | null
  >(null);
  const [forward, setForward] = useState<Message | null>(null);
  const [headerVersion, refreshHeader] = useState(0);
  const conversation = useData<Conversation>(base, headerVersion);
  const c = conversation?.value;
  const senders = new Map(
    c?.participants.map((p) => [
      p.userId,
      p.profile?.username || p.profile?.displayName,
    ]),
  );
  const author = (m: Message) =>
    m.senderId === me ? "You" : senders.get(m.senderId) || "Member";
  const selectMessage = (m: Message, kind: "reply" | "edit") =>
    setTarget({
      id: m.id,
      kind,
      author: author(m),
      text:
        kind === "edit" ? messageParts(m.content || "").text : messageLabel(m),
      original: m.content || "",
    });
  async function react(m: Message, emoji: string) {
    setNotice("");
    try {
      await api("/chat/messages/" + m.id + "/reaction", "PUT", {
        emoji: m.reactions?.some((r) => r.userId === me && r.emoji === emoji)
          ? null
          : emoji,
      });
      refresh();
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  return (
    <>
      {conversation?.error && (
        <p role="alert">
          {conversation.error.message}{" "}
          <button onClick={() => refreshHeader((n) => n + 1)}>Try again</button>
        </p>
      )}
      {c && (
        <header className="thread-header">
          <Link className="thread-back" href="/chat" aria-label="Back to inbox">
            <Icon name="back" />
          </Link>
          <Artwork
            className="avatar-art"
            src={
              c.avatarUrl ||
              (c.type === "DIRECT"
                ? c.participants.find((p) => p.userId !== me)?.profile
                    ?.avatarUrl
                : null)
            }
            initial={name(c, me)[0]}
          />
          <button
            className="thread-title"
            onClick={() => setDialog("settings")}
            aria-label="Conversation info"
          >
            <strong>{name(c, me)}</strong>
            <small>
              {c.type === "GROUP"
                ? c.participants.length + " members"
                : "Contact info"}
            </small>
          </button>
          {c.type === "DIRECT" && calls && (
            <div className="thread-call-actions">
              <ActionForm
                icon="phone"
                label="Voice call"
                submit={() => calls.start(id, "VOICE")}
              />
              <ActionForm
                icon="live"
                label="Video call"
                submit={() => calls.start(id, "VIDEO")}
              />
            </div>
          )}
          <button
            className="chat-icon-button"
            aria-label="Conversation options"
            title="Conversation options"
            onClick={() => setDialog("settings")}
          >
            <Icon name="more" />
          </button>
        </header>
      )}
      <Result<{ items: Message[] }> path={base + "/messages"} version={v}>
        {(r) => {
          const ordered = [...r.items].sort((a, b) =>
            a.createdAt.localeCompare(b.createdAt),
          );
          const messages = new Map(ordered.map((m) => [m.id, m]));
          return (
            <ChatTimeline
              latest={ordered.at(-1)?.id}
              readPath={base + "/read"}
              sent={sendVersion}
            >
              {!ordered.length && (
                <EmptyState title="Start the conversation" icon="chat">
                  Say hello with a message below.
                </EmptyState>
              )}
              {ordered.map((m, index) => {
                const previous = ordered[index - 1];
                const newDay =
                  !previous ||
                  new Date(m.createdAt).toDateString() !==
                    new Date(previous.createdAt).toDateString();
                const grouped =
                  !newDay &&
                  previous.senderId === m.senderId &&
                  new Date(m.createdAt).getTime() -
                    new Date(previous.createdAt).getTime() <
                    5 * 60_000;
                const replied = m.replyToId
                  ? messages.get(m.replyToId)
                  : undefined;
                const reactions = [
                  ...new Set(m.reactions?.map((r) => r.emoji)),
                ];
                // Receipts refer to participant records, not user IDs.
                // The API creates one receipt per original recipient.
                const read =
                  !!m.receipts?.length && m.receipts.every((r) => r.readAt);
                const delivered =
                  !!m.receipts?.length &&
                  m.receipts.every((r) => r.deliveredAt || r.readAt);
                return (
                  <Fragment key={m.id}>
                    {newDay && (
                      <div className="message-date">
                        {new Date(m.createdAt).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                    )}
                    <article
                      id={"message-" + m.id}
                      className={
                        "message-bubble" +
                        (m.senderId === me ? " own-message" : "") +
                        (grouped ? " grouped-message" : "") +
                        (m.deletedAt ? " deleted-message" : "")
                      }
                    >
                      {!m.deletedAt && (
                        <ChatPopover
                          label="Message options"
                          icon="chevron"
                          className="message-menu-trigger"
                        >
                          {(close) => (
                            <>
                              <div className="quick-reactions">
                                {["👍", "❤️", "😂", "🙏"].map((emoji) => (
                                  <button
                                    type="button"
                                    key={emoji}
                                    aria-label={"React with " + emoji}
                                    aria-pressed={
                                      !!m.reactions?.some(
                                        (r) =>
                                          r.userId === me && r.emoji === emoji,
                                      )
                                    }
                                    onClick={() => {
                                      close();
                                      void react(m, emoji);
                                    }}
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  close();
                                  selectMessage(m, "reply");
                                }}
                              >
                                <Icon name="reply" size={18} /> Reply
                              </button>
                              {m.content && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    close();
                                    try {
                                      await navigator.clipboard.writeText(
                                        messageParts(m.content || "").text,
                                      );
                                      setNotice("Message copied.");
                                    } catch {
                                      setNotice(
                                        "Could not copy. You can select the message text to copy it.",
                                      );
                                    }
                                  }}
                                >
                                  <Icon name="copy" size={18} /> Copy
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  close();
                                  setForward(m);
                                }}
                              >
                                <Icon name="share" size={18} /> Forward
                              </button>
                              {m.senderId === me && !!m.content && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    close();
                                    selectMessage(m, "edit");
                                  }}
                                >
                                  <Icon name="edit" size={18} /> Edit
                                </button>
                              )}
                            </>
                          )}
                        </ChatPopover>
                      )}
                      {c?.type === "GROUP" && m.senderId !== me && !grouped && (
                        <span className="message-sender">{author(m)}</span>
                      )}
                      {m.forwardedFromId && !m.deletedAt && (
                        <span className="message-forwarded">
                          <Icon name="share" size={12} /> Forwarded
                        </span>
                      )}
                      {m.replyToId && !m.deletedAt && (
                        <a
                          className="message-reply-preview"
                          href={"#message-" + m.replyToId}
                          onClick={(e) => {
                            const node = document.getElementById(
                              "message-" + m.replyToId,
                            );
                            e.preventDefault();
                            if (node) node.scrollIntoView({ block: "center" });
                          }}
                        >
                          <strong>{replied ? author(replied) : "Reply"}</strong>
                          <span>
                            {replied
                              ? messageLabel(replied)
                              : "Earlier message"}
                          </span>
                        </a>
                      )}
                      <MessageBody m={m} />
                      {!m.deletedAt &&
                        m.content &&
                        parseGroupCallInvite(m.content) && (
                          <GroupCall
                            id={id}
                            invite={parseGroupCallInvite(m.content)!}
                          />
                        )}
                      {!m.deletedAt && m.poll && (
                        <div className="message-poll">
                          <h3>{m.poll.question}</h3>
                          {m.poll.options.map((o) => (
                            <ActionForm
                              key={o.id}
                              label={o.text + " · " + o.voterIds.length}
                              submit={async () => {
                                await api(
                                  "/chat/polls/" + m.poll!.id + "/vote",
                                  "POST",
                                  { pollOptionId: o.id },
                                );
                                refresh();
                              }}
                            />
                          ))}
                        </div>
                      )}
                      {!m.deletedAt &&
                        m.attachments.map((a) => (
                          <button
                            className="message-file"
                            key={a.id}
                            onClick={async () => {
                              try {
                                const res = await fetch(
                                  "/api/v1/chat/attachments/" +
                                    a.id +
                                    "/content",
                                  {
                                    headers: {
                                      Authorization:
                                        "Bearer " +
                                        localStorage.getItem("@eventis_jwt"),
                                    },
                                  },
                                );
                                if (!res.ok)
                                  throw new Error(
                                    "Could not download attachment.",
                                  );
                                const url = URL.createObjectURL(
                                  await res.blob(),
                                );
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = a.fileName;
                                link.click();
                                setTimeout(
                                  () => URL.revokeObjectURL(url),
                                  1000,
                                );
                              } catch (e) {
                                setNotice((e as Error).message);
                              }
                            }}
                          >
                            <Icon name="attach" size={18} />
                            <span>{a.fileName}</span>
                            <Icon name="arrow" size={16} />
                          </button>
                        ))}
                      <footer className="message-meta">
                        {!!m.editedAt && !m.deletedAt && <span>edited</span>}
                        <time
                          dateTime={m.createdAt}
                          title={new Date(m.createdAt).toLocaleString()}
                        >
                          {new Date(m.createdAt).toLocaleTimeString(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                        {m.senderId === me && !m.deletedAt && (
                          <span
                            className={read ? "message-read" : ""}
                            aria-label={
                              read ? "Read" : delivered ? "Delivered" : "Sent"
                            }
                            title={
                              read ? "Read" : delivered ? "Delivered" : "Sent"
                            }
                          >
                            <Icon
                              name={delivered || read ? "checks" : "check"}
                              size={15}
                            />
                          </span>
                        )}
                      </footer>
                      {!m.deletedAt && reactions.length > 0 && (
                        <div className="message-reactions">
                          {reactions.map((emoji) => (
                            <button
                              type="button"
                              key={emoji}
                              aria-label={emoji + " reaction"}
                              aria-pressed={
                                !!m.reactions?.some(
                                  (r) => r.userId === me && r.emoji === emoji,
                                )
                              }
                              onClick={() => void react(m, emoji)}
                            >
                              {emoji}{" "}
                              <span>
                                {
                                  m.reactions?.filter((r) => r.emoji === emoji)
                                    .length
                                }
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  </Fragment>
                );
              })}
            </ChatTimeline>
          );
        }}
      </Result>
      {notice && (
        <div className="chat-notice" role="status">
          <span>{notice}</span>
          <button
            className="chat-icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      <ChatComposer
        target={target}
        cancelTarget={() => setTarget(null)}
        attach={() => setDialog("attachment")}
        poll={() => setDialog("poll")}
        send={async (text) => {
          setNotice("");
          if (target?.kind === "edit") {
            await api("/chat/messages/" + target.id, "PATCH", {
              content: text + messageParts(target.original).suffix,
            });
          } else {
            await api(base + "/messages", "POST", {
              content: text,
              clientMessageId: crypto.randomUUID(),
              ...(target?.kind === "reply" ? { replyToId: target.id } : {}),
            });
            didSend((n) => n + 1);
          }
          refresh();
        }}
      />
      {forward && (
        <ChatDialog title="Forward message" close={() => setForward(null)}>
          <p className="forward-preview">{messageLabel(forward)}</p>
          <Result<List<Conversation>> path="/chat/conversations">
            {(dest) =>
              dest.items.length ? (
                <ActionForm
                  label="Forward message"
                  submit={async (f) => {
                    await api(
                      "/chat/messages/" + forward.id + "/forward",
                      "POST",
                      { conversationIds: [f.get("destination")] },
                    );
                    setForward(null);
                    setNotice("Message forwarded.");
                  }}
                >
                  <label>
                    Forward to
                    <select name="destination">
                      {dest.items.map((x) => (
                        <option key={x.id} value={x.id}>
                          {name(x, me)}
                        </option>
                      ))}
                    </select>
                  </label>
                </ActionForm>
              ) : (
                <EmptyState
                  title="No conversations to forward to"
                  icon="chat"
                />
              )
            }
          </Result>
        </ChatDialog>
      )}
      {dialog === "attachment" && (
        <ChatDialog title="Send an attachment" close={() => setDialog(null)}>
          <ActionForm
            label="Send attachment"
            submit={async (f) => {
              await api(base + "/messages/attachments", "POST", f);
              didSend((n) => n + 1);
              refresh();
              setDialog(null);
            }}
          >
            <Field type="file" name="file" label="Photo or file" />
          </ActionForm>
        </ChatDialog>
      )}
      {dialog === "poll" && (
        <ChatDialog title="Create a poll" close={() => setDialog(null)}>
          <ActionForm
            label="Create poll"
            submit={async (f) => {
              await api(base + "/messages/poll", "POST", {
                question: f.get("question"),
                options: [f.get("first"), f.get("second")],
              });
              didSend((n) => n + 1);
              refresh();
              setDialog(null);
            }}
          >
            <Field name="question" label="Question" />
            <Field name="first" label="First option" />
            <Field name="second" label="Second option" />
          </ActionForm>
        </ChatDialog>
      )}
      {c && (
        <ChatDialog
          title="Conversation info"
          open={dialog === "settings"}
          close={() => setDialog(null)}
        >
          <div className="chat-contact-heading">
            <Artwork
              className="avatar-art"
              src={c.avatarUrl}
              initial={name(c, me)[0]}
            />
            <strong>{name(c, me)}</strong>
          </div>
          {c.type === "GROUP" && (
            <>
              <GroupCall id={id} />
              <Link
                className="web-button"
                href={"/chat/group-info?id=" + encodeURIComponent(id)}
              >
                Manage group
              </Link>
            </>
          )}
          <ActionForm
            label="Save settings"
            submit={async (f) => {
              await api(base + "/settings", "PATCH", {
                isMuted: f.has("mute"),
                isArchived: f.has("archive"),
              });
              refreshHeader((n) => n + 1);
              refresh();
              setDialog(null);
              setNotice("Settings updated.");
            }}
          >
            <label>
              <span>
                <input
                  name="mute"
                  type="checkbox"
                  defaultChecked={
                    c.participants.find((p) => p.userId === me)?.isMuted
                  }
                />{" "}
                Mute notifications
              </span>
            </label>
            <label>
              <span>
                <input
                  name="archive"
                  type="checkbox"
                  defaultChecked={
                    c.participants.find((p) => p.userId === me)?.isArchived
                  }
                />{" "}
                Archive conversation
              </span>
            </label>
          </ActionForm>
          <div className="chat-contact-list">
            {c.participants.map((p) => (
              <Link
                key={p.userId}
                href={"/chat/contact/" + p.userId + "?conversationId=" + id}
              >
                <Artwork
                  className="avatar-art chat-participant-avatar"
                  src={p.profile?.avatarUrl}
                  initial={
                    (p.profile?.username || p.profile?.displayName || "M")[0]
                  }
                  icon="user"
                />
                <span>
                  {p.profile?.username || p.profile?.displayName || "Member"}
                </span>
                <Icon name="arrow" size={15} />
              </Link>
            ))}
          </div>
        </ChatDialog>
      )}
    </>
  );
}

function ChatThemeModal({
  open,
  close,
  active,
}: {
  open: boolean;
  close: () => void;
  active: ChatThemeId;
}) {
  const groups = ["Eye Comfort", "Signature"] as const;
  return (
    <ChatDialog title="Chat themes" open={open} close={close}>
      <div className="chat-theme-groups">
        {groups.map((group) => (
          <section key={group} className="chat-theme-group">
            <h3>{group}</h3>
            <div className="chat-theme-grid">
              {CHAT_THEMES.filter((t) => t.group === group).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={
                    "chat-theme-card" + (active === theme.id ? " is-active" : "")
                  }
                  aria-pressed={active === theme.id}
                  onClick={() => setChatTheme(theme.id)}
                >
                  <div
                    className="chat-theme-swatch"
                    style={{ background: theme.canvas }}
                    aria-hidden="true"
                  >
                    <span
                      className="swatch-bubble-in"
                      style={{ background: theme.incoming }}
                    />
                    <span
                      className="swatch-bubble-out"
                      style={{
                        background: `linear-gradient(135deg, ${theme.outgoingStart}, ${theme.outgoingEnd})`,
                      }}
                    />
                    <i
                      className="swatch-accent-dot"
                      style={{ background: theme.accent }}
                    />
                  </div>
                  <div className="chat-theme-copy">
                    <strong>{theme.name}</strong>
                    <small>{theme.description}</small>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ChatDialog>
  );
}

function ChatWorkspace({ id }: { id?: string }) {
  const [v, update] = useState(0),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [themeOpen, setThemeOpen] = useState(false);
  const chatTheme = useChatTheme();
  const token = useToken(),
    router = useRouter(),
    me = useData<Person>("/auth/me")?.value;
  useEffect(() => {
    if (!token) return;
    let alive = true;
    let close: (() => void) | undefined;
    import("socket.io-client").then(({ io }) => {
      if (!alive) return;
      const socket = io(
        process.env.NEXT_PUBLIC_EVENTIS_API_URL ||
          "https://eventis-api.brother-1.hubfly.app",
        { transports: ["websocket"], auth: { token }, path: "/socket.io" },
      );
      const sync = () => update((n) => n + 1);
      for (const e of [
        "connect",
        "chat:message:new",
        "chat:message:updated",
        "chat:message:deleted",
        "chat:message:reactions",
        "chat:receipts:read",
        "chat:receipts:delivered",
      ])
        socket.on(e, sync);
      close = () => {
        socket.disconnect();
      };
    });
    return () => {
      alive = false;
      close?.();
    };
  }, [token]);
  const refresh = () => update((n) => n + 1);
  return (
    <>
      {id && ["archived", "history", "search"].includes(id) && (
        <Links
          active={
            id && !["archived", "history", "search"].includes(id)
              ? "/chat"
              : undefined
          }
          items={[
            ["Inbox", "/chat"],
            ["New chat", "/chat/search"],
            ["Groups", "/chat/groups"],
            ["Archived", "/chat/archived"],
            ["Call history", "/chat/history"],
          ]}
        />
      )}
      {id === "search" ? (
        <>
          <ActionForm
            label="Find people"
            submit={async (f) => {
              setSearch(String(f.get("query")));
            }}
          >
            <Field label="Username" name="query" />
          </ActionForm>
          {search && (
            <Result<List<Person>>
              path={"/chat/users/search?query=" + encodeURIComponent(search)}
            >
              {(r) =>
                r.items.map((p) => (
                  <label className="web-row" key={p.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.id]
                            : selected.filter((i) => i !== p.id),
                        )
                      }
                    />
                    {p.username || p.displayName}
                  </label>
                ))
              }
            </Result>
          )}
          {selected.length > 0 && (
            <ActionForm
              label="Start conversation"
              submit={async (f) => {
                const c = await api<Conversation>(
                  "/chat/conversations",
                  "POST",
                  {
                    userIds: selected,
                    type: selected.length > 1 ? "GROUP" : "DIRECT",
                    ...(selected.length > 1 ? { title: f.get("title") } : {}),
                  },
                );
                router.push("/chat/" + c.id);
              }}
            >
              {selected.length > 1 && <Field name="title" label="Group name" />}
            </ActionForm>
          )}
        </>
      ) : id === "history" ? (
        <Result<
          List<{ id: string; type: string; status: string; startedAt: string }>
        > path="/chat/calls/history">
          {(r) =>
            r.items.length ? (
              r.items.map((c) => (
                <p className="web-row" key={c.id}>
                  {c.type} · {c.status} ·{" "}
                  {new Date(c.startedAt).toLocaleString()}
                </p>
              ))
            ) : (
              <p>No calls yet.</p>
            )
          }
        </Result>
      ) : id === "archived" ? (
        <ThreadList version={v} me={me?.id} archived />
      ) : (
      <div className={"web-inbox" + (id ? " has-thread" : "")} data-chat-theme={chatTheme}>
          <aside>
            <header className="inbox-heading">
              <h1>Chats</h1>
              <div>
                <button
                  type="button"
                  className="chat-icon-button"
                  aria-label="Chat themes"
                  title="Chat themes"
                  onClick={() => setThemeOpen(true)}
                >
                  <Icon name="palette" size={20} />
                </button>
                <Link
                  className="chat-icon-button"
                  href="/chat/search"
                  aria-label="New chat"
                  title="New chat"
                >
                  <Icon name="edit" size={21} />
                </Link>
                <ChatPopover label="Chat navigation">
                  {(close) => (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          setThemeOpen(true);
                        }}
                      >
                        <Icon name="palette" size={18} /> Chat themes
                      </button>
                      <Link onClick={close} href="/chat/groups">
                        <Icon name="people" size={18} /> Groups
                      </Link>
                      <Link onClick={close} href="/chat/archived">
                        <Icon name="bookmark" size={18} /> Archived chats
                      </Link>
                      <Link onClick={close} href="/chat/history">
                        <Icon name="phone" size={18} /> Call history
                      </Link>
                    </>
                  )}
                </ChatPopover>
              </div>
            </header>
            <ThreadList version={v} me={me?.id} active={id} />
          </aside>
          <section className="thread-pane">
            {id ? (
              <Thread key={id} id={id} v={v} refresh={refresh} me={me?.id} />
            ) : (
              <EmptyState icon="chat" title="Your conversations, together">
                <p>Choose a chat to pick up where you left off.</p>
                <Link className="web-cta" href="/chat/search">
                  Start a conversation
                </Link>
              </EmptyState>
            )}
          </section>
          <ChatThemeModal
            open={themeOpen}
            close={() => setThemeOpen(false)}
            active={chatTheme}
          />
        </div>
      )}
    </>
  );
}
export function Chat({ id }: { id?: string }) {
  const token = useToken();
  const overview = !id || !["archived", "history", "search"].includes(id);
  return (
    <div className={overview && token ? "chat-screen" : ""}>
      {(!overview || !token) && <PageIntro title="Chat" />}
      <Member>
        <ChatWorkspace id={id} />
      </Member>
    </div>
  );
}
