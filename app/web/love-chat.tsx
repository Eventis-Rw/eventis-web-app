"use client";

import Link from "next/link";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { api, RequestError } from "./api";
import { ChatComposer, ChatPopover, ChatTimeline } from "./chat-controls";
import { Icon } from "./icons";
import { Artwork, EmptyState } from "./presentation";
import { useData } from "./ui";

type LoveProfile = {
  id: string;
  username: string;
  city?: string;
  age?: number;
  photos?: { url: string; role?: string; position?: number }[];
};
type LoveMessage = {
  id: string;
  text: string;
  own: boolean;
  sentAt: string;
  clientMessageId?: string | null;
  reactions?: { userId: string; emoji: string }[];
};
type LoveConversation = {
  profileId: string;
  profile: LoveProfile;
  connectionStatus: string;
  lastMessage: LoveMessage | null;
  unreadCount: number;
};
type ChatList = { items: LoveConversation[]; totalUnread: number };
type ChatMessages = {
  items: LoveMessage[];
  canSend: boolean;
  connectionStatus: string;
  otherReadAt: string | null;
  hasMore: boolean;
};

function portrait(profile?: LoveProfile) {
  return (
    profile?.photos?.find((p) => p.role === "PROFILE")?.url ||
    profile?.photos?.find((p) => p.position === 0)?.url ||
    profile?.photos?.[0]?.url
  );
}
function inboxTime(sentAt: string) {
  const value = new Date(sentAt);
  return value.toDateString() === new Date().toDateString()
    ? value.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : value.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
// A background refresh must not erase a conversation if the network drops.
function useChatQuery<T>(path: string, version: number) {
  const [state, setState] = useState<{
    path: string;
    value?: T;
    error?: Error;
  }>();
  useEffect(() => {
    let active = true;
    api<T>(path).then(
      (value) => {
        if (active) setState({ path, value });
      },
      (error) => {
        if (active)
          setState((previous) => ({
            path,
            value:
              error instanceof RequestError &&
              [401, 403, 404].includes(error.status)
                ? undefined
                : previous?.path === path
                  ? previous.value
                  : undefined,
            error,
          }));
      },
    );
    return () => {
      active = false;
    };
  }, [path, version]);
  return state?.path === path ? state : undefined;
}
function LoadingChat() {
  return (
    <div className="web-loading" role="status">
      <span aria-hidden="true" />
      <p>Loading messages…</p>
    </div>
  );
}

export function LoveChat({ id }: { id?: string }) {
  const [version, setVersion] = useState(0);
  const [listVersion, setListVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [unread, setUnread] = useState(false);
  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  const refreshList = useCallback(() => setListVersion((n) => n + 1), []);
  const chats = useChatQuery<ChatList>(
    "/findlove/chats",
    version + listVersion,
  );
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(update, 5000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [refresh]);
  const rows = chats?.value?.items.filter(
    (c) =>
      (!unread || c.unreadCount > 0) &&
      (c.profile?.username || "")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const current = chats?.value?.items.find((c) => c.profileId === id);
  return (
    <div className={"web-inbox love-inbox" + (id ? " has-thread" : "")}>
      <aside aria-label="FindLove conversations">
        <header className="inbox-heading">
          <h2>Messages</h2>
          <Link
            className="chat-icon-button"
            href="/love/connections"
            aria-label="FindLove connections"
            title="Connections"
          >
            <Icon name="heart" size={21} />
          </Link>
        </header>
        <div className="inbox-filters">
          <label className="inline-search">
            <Icon name="search" size={15} />
            <span className="sr-only">Search FindLove conversations</span>
            <input
              type="search"
              placeholder="Search messages"
              value={query}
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
        {chats?.error && (
          <div className="love-chat-error" role="alert">
            <p>{chats.error.message}</p>
            <button onClick={refresh}>Try again</button>
          </div>
        )}
        {!chats && <LoadingChat />}
        {rows?.map((c) => (
          <Link
            className="thread-row"
            aria-current={c.profileId === id ? "page" : undefined}
            key={c.profileId}
            href={"/love/chat/" + c.profileId}
          >
            <Artwork
              className="avatar-art"
              src={portrait(c.profile)}
              initial={c.profile?.username?.[0]}
              icon="heart"
            />
            <span className="thread-preview">
              <strong>{c.profile?.username || "Connection"}</strong>
              <small>
                {c.lastMessage
                  ? (c.lastMessage.own ? "You: " : "") + c.lastMessage.text
                  : "Say hello"}
              </small>
            </span>
            <span className="thread-status">
              {c.lastMessage && (
                <time dateTime={c.lastMessage.sentAt}>
                  {inboxTime(c.lastMessage.sentAt)}
                </time>
              )}
              {c.unreadCount > 0 && (
                <span
                  className="unread-count"
                  aria-label={c.unreadCount + " unread messages"}
                >
                  {c.unreadCount > 99 ? "99+" : c.unreadCount}
                </span>
              )}
            </span>
          </Link>
        ))}
        {rows?.length === 0 && (
          <EmptyState
            icon="heart"
            title={
              query || unread
                ? "No matching conversations"
                : "A connection starts with hello"
            }
          >
            {query || unread ? (
              <button
                onClick={() => {
                  setQuery("");
                  setUnread(false);
                }}
              >
                Show all conversations
              </button>
            ) : (
              <Link href="/love">Discover people</Link>
            )}
          </EmptyState>
        )}
      </aside>
      <section className="thread-pane" aria-label="FindLove chat">
        {id ? (
          <LoveThread
            key={id}
            id={id}
            chat={current}
            version={version}
            refresh={refresh}
            onRead={refreshList}
          />
        ) : (
          <EmptyState icon="heart" title="Make room for a connection">
            <p>Choose a conversation and pick up where you left off.</p>
            <Link className="web-cta" href="/love">
              Discover people
            </Link>
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function LoveThread({
  id,
  chat,
  version,
  refresh,
  onRead,
}: {
  id: string;
  chat?: LoveConversation;
  version: number;
  refresh: () => void;
  onRead: () => void;
}) {
  const base = "/findlove/chats/" + encodeURIComponent(id);
  const result = useChatQuery<ChatMessages>(
    base + "/messages?limit=50",
    version,
  );
  const data = result?.value;
  const profileResult = useData<LoveProfile>(
    !chat ? "/findlove/profiles/" + encodeURIComponent(id) : null,
  );
  const profile = chat?.profile || profileResult?.value;
  const username = profile?.username || "Connection";
  const [older, setOlder] = useState<LoveMessage[]>([]);
  const [hasOlder, setHasOlder] = useState<boolean>();
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [notice, setNotice] = useState("");
  const [sent, didSend] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const scrollAnchor = useRef<{ height: number; top: number } | null>(null);
  const pendingSend = useRef<{ text: string; clientMessageId: string } | null>(
    null,
  );
  const messages = [
    ...new Map(
      [...older, ...(data?.items || [])].map((m) => [m.id, m]),
    ).values(),
  ].sort(
    (a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id),
  );
  useLayoutEffect(() => {
    const node = panel.current?.querySelector<HTMLElement>(".message-timeline");
    if (node && scrollAnchor.current) {
      node.scrollTop =
        scrollAnchor.current.top +
        node.scrollHeight -
        scrollAnchor.current.height;
      scrollAnchor.current = null;
    }
  }, [older]);
  async function loadEarlier() {
    if (loadingOlder || !messages[0]) return;
    setLoadingOlder(true);
    setNotice("");
    try {
      const page = await api<ChatMessages>(
        base +
          "/messages?" +
          new URLSearchParams({ limit: "50", before: messages[0].sentAt }),
      );
      const node =
        panel.current?.querySelector<HTMLElement>(".message-timeline");
      if (node)
        scrollAnchor.current = {
          height: node.scrollHeight,
          top: node.scrollTop,
        };
      setOlder((previous) => [
        ...new Map(
          [...page.items, ...previous, ...(data?.items || [])].map((m) => [
            m.id,
            m,
          ]),
        ).values(),
      ]);
      setHasOlder(page.hasMore);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setLoadingOlder(false);
    }
  }
  return (
    <div className="love-thread" ref={panel}>
      <header className="thread-header">
        <Link
          className="thread-back"
          href="/love/messages"
          aria-label="Back to FindLove messages"
        >
          <Icon name="back" />
        </Link>
        <Link
          className="love-chat-contact"
          href={"/love/" + id}
          aria-label={"View " + username + "’s profile"}
        >
          <Artwork
            className="avatar-art"
            src={portrait(profile)}
            initial={username[0]}
            icon="heart"
          />
          <span className="thread-title">
            <strong>{username}</strong>
            <small>
              {(data?.connectionStatus || chat?.connectionStatus) === "PENDING"
                ? "Connection request pending"
                : (data?.connectionStatus || chat?.connectionStatus) ===
                    "ACCEPTED"
                  ? [profile?.city, "Connected"].filter(Boolean).join(" · ")
                  : "FindLove conversation"}
            </small>
          </span>
        </Link>
        <Link
          className="chat-icon-button"
          href={"/love/" + id}
          aria-label="View FindLove profile"
          title="View profile"
        >
          <Icon name="user" size={20} />
        </Link>
      </header>
      {!result && <LoadingChat />}
      {result?.error && (
        <div className="love-chat-error" role="alert">
          <p>{result.error.message}</p>
          <button onClick={refresh}>Try again</button>
        </div>
      )}
      {data && (
        <>
          <ChatTimeline
            latest={data.items.at(-1)?.id}
            readPath={base + "/read"}
            readMethod="POST"
            sent={sent}
            onRead={onRead}
          >
            {(hasOlder ?? data.hasMore) && (
              <button
                className="load-earlier"
                disabled={loadingOlder}
                onClick={() => void loadEarlier()}
              >
                {loadingOlder ? "Loading…" : "Load earlier messages"}
              </button>
            )}
            {!messages.length && (
              <EmptyState icon="heart" title={"Say hello to " + username}>
                <p>A little hello can be the start of something good.</p>
              </EmptyState>
            )}
            {messages.map((m, index) => {
              const previous = messages[index - 1];
              const newDay =
                !previous ||
                new Date(previous.sentAt).toDateString() !==
                  new Date(m.sentAt).toDateString();
              const grouped =
                !newDay &&
                previous.own === m.own &&
                new Date(m.sentAt).getTime() -
                  new Date(previous.sentAt).getTime() <
                  5 * 60_000;
              const read =
                m.own &&
                !!data.otherReadAt &&
                new Date(data.otherReadAt).getTime() >=
                  new Date(m.sentAt).getTime();
              const reactions = [...new Set(m.reactions?.map((r) => r.emoji))];
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <div className="message-date">
                      {new Date(m.sentAt).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </div>
                  )}
                  <article
                    className={
                      "message-bubble" +
                      (m.own ? " own-message" : "") +
                      (grouped ? " grouped-message" : "")
                    }
                    data-message-id={m.id}
                  >
                    <ChatPopover
                      label="Message options"
                      icon="chevron"
                      className="message-menu-trigger"
                    >
                      {(close) => (
                        <button
                          onClick={async () => {
                            close();
                            try {
                              await navigator.clipboard.writeText(m.text);
                              setNotice("Message copied.");
                            } catch {
                              setNotice(
                                "Could not copy. Select the message text to copy it.",
                              );
                            }
                          }}
                        >
                          <Icon name="copy" size={18} /> Copy
                        </button>
                      )}
                    </ChatPopover>
                    <p className="message-text">{m.text}</p>
                    <footer className="message-meta">
                      <time
                        dateTime={m.sentAt}
                        title={new Date(m.sentAt).toLocaleString()}
                      >
                        {new Date(m.sentAt).toLocaleTimeString(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                      {m.own && (
                        <span
                          className={read ? "message-read" : ""}
                          aria-label={read ? "Read" : "Sent"}
                          title={read ? "Read" : "Sent"}
                        >
                          <Icon name={read ? "checks" : "check"} size={15} />
                        </span>
                      )}
                    </footer>
                    {reactions.length > 0 && (
                      <div className="love-message-reactions">
                        {reactions.map((emoji) => (
                          <span key={emoji} aria-label={emoji + " reaction"}>
                            {emoji}{" "}
                            <small>
                              {
                                m.reactions?.filter((r) => r.emoji === emoji)
                                  .length
                              }
                            </small>
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                </Fragment>
              );
            })}
          </ChatTimeline>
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
          {data.connectionStatus === "PENDING" && (
            <div className="love-pending-notice">
              <Icon name="heart" size={17} />
              <span>
                {data.canSend
                  ? "You can send one message while your connection request is pending."
                  : "Keep chatting once your connection request is accepted."}
              </span>
              <Link href="/love/connections">Connections</Link>
            </div>
          )}
          {data.canSend && (
            <ChatComposer
              target={null}
              cancelTarget={() => {}}
              maxLength={2000}
              placeholder={"Message " + username}
              send={async (text) => {
                if (pendingSend.current?.text !== text)
                  pendingSend.current = {
                    text,
                    clientMessageId: crypto.randomUUID(),
                  };
                await api(base + "/messages", "POST", pendingSend.current);
                pendingSend.current = null;
                didSend((n) => n + 1);
                refresh();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
