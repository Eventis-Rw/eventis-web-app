"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getEventTiming } from "../lib/event-timing";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Stories } from "./stories";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import {
  CategoryIcon,
  EventisCommentIcon,
  EventisImpressionsIcon,
  EventisSaveIcon,
  EventisShareIcon,
  Icon,
  type IconName,
} from "./icons";
import { ChatPopover } from "./chat-controls";
import { HomeRightRail } from "./home-rail";
import { api } from "./api";
import { ActionForm, Field, Member, Result, useData, useToken } from "./ui";

export type EventRow = {
  id: string;
  title: string;
  category: string;
  location: string;
  description: string;
  start_date: string;
  time: string;
  cover_image: string | null;
  organizer_name?: string;
  booking_url?: string;
  interactions?: { liked: boolean; commentCount: number; likeCount: number };
  is_paid: boolean;
  price_minor: string;
  currency: string;
  status: string;
  end_date?: string | null;
  end_time?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  organisation_id?: string | null;
  organizer_avatar_url?: string | null;
  views_count?: number;
  saves_count?: number;
};
export type List<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
};
type Comment = {
  id: string;
  body: string;
  user: { displayName?: string; username?: string };
};
const categoryIcons: Record<string, IconName> = {
  All: "grid",
  Music: "music",
  Sports: "sport",
  Business: "briefcase",
  Food: "food",
  Tech: "tech",
  Art: "art",
  Nightlife: "moon",
  Community: "people",
};
const categories = [
  "All",
  "Music",
  "Sports",
  "Business",
  "Food",
  "Tech",
  "Art",
  "Nightlife",
  "Community",
];
const detail = (id: string) => "/event/" + encodeURIComponent(id);
function date(value: string) {
  return new Date(value.slice(0, 10) + "T12:00:00");
}
function countdownFor(event: EventRow, now: number) {
  const time = /^(\d{1,2}:\d{2})/.exec(event.time)?.[1] || "00:00";
  const start = new Date(event.start_date.slice(0, 10) + "T" + time + ":00");
  const remaining = start.getTime() - now;
  if (!Number.isFinite(start.getTime()) || remaining <= 0) return null;
  const totalMinutes = Math.floor(remaining / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return (
    String(days).padStart(2, "0") +
    "d : " +
    String(hours).padStart(2, "0") +
    "h : " +
    String(minutes).padStart(2, "0") +
    "m"
  );
}
export function formatCompactCount(value?: number | null) {
  const n = Number(value || 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}
function capitalizeFirst(name?: string) {
  const first = (name || "").trim().split(/\s+/)[0];
  if (!first) return "Guest";
  return first.charAt(0).toUpperCase() + first.slice(1);
}
function subscribeNoop() {
  return () => {};
}
function getClientGreeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good morning"
    : hour < 18
      ? "Good afternoon"
      : "Good evening";
}
function HomeGreetingHeader() {
  const token = useToken();
  const greeting = useSyncExternalStore(
    subscribeNoop,
    getClientGreeting,
    () => "Welcome back",
  );
  const me = useData<{
    displayName?: string;
    avatarUrl?: string;
    roles?: string[];
  }>(token ? "/auth/me" : null)?.value;
  const orgs = useData<{ items: { id: string }[] }>(
    token ? "/me/organisations" : null,
  )?.value;
  const app = useData<{ application: { status: string } | null }>(
    token && !orgs?.items?.length ? "/me/organiser-application" : null,
  )?.value;
  if (!token) return null;
  const hasStudio =
    Boolean(orgs?.items?.length) ||
    Boolean(
      app?.application &&
        app.application.status !== "REJECTED" &&
        app.application.status !== "CANCELLED",
    ) ||
    Boolean(me?.roles?.some((r) => /organis|organiz|host|admin/i.test(r)));
  const firstName = capitalizeFirst(me?.displayName);
  return (
    <header className="home-greeting-bar x-home-greeting">
      <Link href="/profile" className="home-greeting-identity">
        <Artwork
          className="avatar-art home-greeting-avatar"
          src={me?.avatarUrl}
          initial={firstName[0]}
          icon="user"
        />
        <span className="home-greeting-copy">
          <small>{greeting}</small>
          <strong>{firstName}</strong>
        </span>
      </Link>
      {hasStudio && (
        <Link href="/organiser" className="home-studio-pill">
          <Icon name="briefcase" size={14} />
          Studio
        </Link>
      )}
    </header>
  );
}
function Card({
  event,
  full = false,
  feed = false,
  priority = false,
  initiallySaved,
}: {
  event: EventRow;
  full?: boolean;
  feed?: boolean;
  priority?: boolean;
  initiallySaved?: boolean;
}) {
  const router = useRouter(),
    token = useToken(),
    base = "/events/" + event.id;
  const [version, update] = useState(0),
    [comments, show] = useState(full),
    [message, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [countdownNow, setCountdownNow] = useState(() => Date.now());
  useEffect(() => {
    if (!feed) return;
    const timer = window.setInterval(() => setCountdownNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [feed]);
  const summary =
    useData<NonNullable<EventRow["interactions"]>>(
      full || version ? base + "/interactions" : null,
      version,
    )?.value ?? event.interactions;
  const saved = useData<List<{ eventId: string }>>(
    token && full ? "/me/saved-events?limit=100" : null,
    version,
  );
  const [savedHere, setSaved] = useState<boolean>();
  const isSaved =
    savedHere ??
    initiallySaved ??
    saved?.value?.items.some((s) => s.eventId === event.id);
  async function interact(action: "save" | "like") {
    if (!token) {
      router.push("/auth/login?next=" + encodeURIComponent(detail(event.id)));
      return;
    }
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      if (action === "save") {
        const result = await api<{ saved: boolean }>(
          base + "/save",
          isSaved ? "DELETE" : "POST",
        );
        setSaved(result.saved);
        notify(
          result.saved ? "Saved to your events." : "Removed from saved events.",
        );
      } else {
        const current =
          summary ??
          (await api<NonNullable<EventRow["interactions"]>>(
            base + "/interactions",
          ));
        await api(base + "/like", current.liked ? "DELETE" : "POST");
      }
      update((v) => v + 1);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const timing = getEventTiming({
    date: event.start_date,
    time: event.time,
    endDate: event.end_date,
    endTime: event.end_time,
  });
  const organiser = event.organizer_name || "Event organiser";
  const identity = (
    <>
      <Artwork
        className="avatar-art"
        src={event.organizer_avatar_url}
        initial={organiser[0]}
      />
      <span>
        <strong>{organiser}</strong>
        {event.location && <small>{event.location}</small>}
      </span>
    </>
  );
  return (
    <article
      className={
        "web-post" + (full ? " detail-post" : feed ? " feed-post" : "")
      }
    >
      {feed && (
        <header className="feed-post-header">
          {event.organisation_id ? (
            <Link
              className="feed-organiser"
              href={"/organiser-profile/" + event.organisation_id}
            >
              {identity}
            </Link>
          ) : (
            <div className="feed-organiser">{identity}</div>
          )}
          <Link
            className="feed-details-link"
            href={detail(event.id)}
            aria-label={"View " + event.title}
          >
            <Icon name="arrow" size={20} />
          </Link>
        </header>
      )}
      <div
        className="event-visual"
        style={
          feed &&
          event.cover_image &&
          /^(https?:\/\/|\/[^/])/i.test(event.cover_image)
            ? ({
                "--poster-ambient": `url("${encodeURI(event.cover_image).replace(/"/g, "%22")}")`,
              } as React.CSSProperties)
            : undefined
        }
      >
        <Link
          href={
            full && event.cover_image && /^https?:\/\//i.test(event.cover_image)
              ? event.cover_image
              : detail(event.id)
          }
          aria-label={full ? "View event poster" : event.title}
        >
          <Artwork
            className="web-poster"
            src={event.cover_image}
            alt={event.title}
            priority={full || priority}
            icon={categoryIcons[event.category] || "calendar"}
          />
        </Link>
        {feed && (
          <>
            <div className="feed-status-pill">
              {timing.kind === "ended" ? (
                <Icon name="calendar" size={16} />
              ) : (
                <Icon name="clock" size={16} />
              )}
              <span>
                {timing.kind === "ended"
                  ? timing.label
                  : timing.kind === "live"
                    ? "Happening now"
                    : countdownFor(event, countdownNow) || timing.label}
              </span>
            </div>
            <div className="feed-card-overlay">
              <div className="feed-card-location">
                <Icon name="pin" size={16} />
                <span>{event.location}</span>
              </div>
              <h2>
                <Link href={detail(event.id)}>{event.title}</Link>
              </h2>
              <div className="feed-card-organiser-row">
                {event.organisation_id ? (
                  <Link
                    className="feed-card-organiser"
                    href={"/organiser-profile/" + event.organisation_id}
                  >
                    <Artwork
                      className="feed-organiser-avatar"
                      src={event.organizer_avatar_url}
                      initial={(event.organizer_name || "E")[0]}
                      icon="user"
                    />
                    <span>{event.organizer_name || "Event organiser"}</span>
                  </Link>
                ) : (
                  <div className="feed-card-organiser">
                    <Artwork
                      className="feed-organiser-avatar"
                      src={event.organizer_avatar_url}
                      initial={(event.organizer_name || "E")[0]}
                      icon="user"
                    />
                    <span>{event.organizer_name || "Event organiser"}</span>
                  </div>
                )}
                <strong>
                  {event.is_paid
                    ? event.price_minor
                      ? event.currency +
                        " " +
                        Number(event.price_minor).toLocaleString()
                      : "Paid entry"
                    : "Free"}
                </strong>
              </div>
            </div>
          </>
        )}
        {!feed && event.start_date && (
          <time className="poster-date" dateTime={event.start_date}>
            <small>
              {date(event.start_date).toLocaleDateString("en", {
                month: "short",
              })}
            </small>
            <strong>{date(event.start_date).getDate()}</strong>
          </time>
        )}
        {!full && (
          <div className="event-card-overlay-actions">
            <button
              type="button"
              className={
                "overlay-glass-circle" + (isSaved ? " is-saved" : "")
              }
              aria-label={isSaved ? "Unsave event" : "Save event"}
              aria-pressed={!!isSaved}
              disabled={busy}
              onClick={() => interact("save")}
            >
              <EventisSaveIcon size={18} saved={!!isSaved} />
            </button>
            <ChatPopover
              label="More options"
              icon="more"
              className="overlay-glass-circle"
            >
              {(close) => (
                <>
                  <Link href={detail(event.id)} onClick={close}>
                    <Icon name="arrow" size={16} /> View event details
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      void interact("save");
                    }}
                  >
                    <EventisSaveIcon size={16} saved={!!isSaved} />
                    {isSaved ? "Remove from saved" : "Save event"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      close();
                      try {
                        await navigator.clipboard.writeText(
                          location.origin + detail(event.id),
                        );
                        notify("Event link copied.");
                      } catch {
                        notify(location.origin + detail(event.id));
                      }
                    }}
                  >
                    <EventisShareIcon size={16} /> Copy event link
                  </button>
                  {event.organisation_id && (
                    <Link
                      href={"/organiser-profile/" + event.organisation_id}
                      onClick={close}
                    >
                      <Icon name="user" size={16} /> View host profile
                    </Link>
                  )}
                </>
              )}
            </ChatPopover>
          </div>
        )}
      </div>
      <section className="post-copy">
        {!feed && (
          <>
            <div className="post-kicker">
              <span>{event.category || "Event"}</span>
              <span>
                {timing.kind === "ended"
                  ? "Ended"
                  : event.is_paid
                    ? "Paid entry"
                    : "Free entry"}
              </span>
            </div>
            {full ? (
              <h1>{event.title}</h1>
            ) : (
              <h2>
                <Link href={detail(event.id)}>{event.title}</Link>
              </h2>
            )}
            <p className="event-meta">
              <Icon name="pin" size={16} />
              {event.location}
            </p>
            <div className="organiser-byline">
              <Artwork
                className="avatar-art"
                src={event.organizer_avatar_url}
                initial={(event.organizer_name || "E")[0]}
              />
              {event.organisation_id ? (
                <Link href={"/organiser-profile/" + event.organisation_id}>
                  {event.organizer_name || "Event organiser"}
                </Link>
              ) : (
                event.organizer_name || "Event organiser"
              )}
            </div>
          </>
        )}
        {full && (
          <>
            <div className="event-facts">
              <h3>At a glance</h3>
              <div className="fact-row">
                <span className="tile-icon">
                  <Icon name="calendar" />
                </span>
                <div>
                  <small>Date & schedule</small>
                  <strong>
                    {date(event.start_date).toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </strong>
                  <p>
                    {event.time} · {timing.label}
                  </p>
                </div>
              </div>
              <div className="fact-row">
                <span className="tile-icon">
                  <Icon name="pin" />
                </span>
                <div>
                  <small>Venue & location</small>
                  <strong>{event.location}</strong>
                  {event.city && <p>{event.city}</p>}
                </div>
                <a
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(
                      [event.location, event.city].filter(Boolean).join(", "),
                    )
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Map <Icon name="arrow" size={13} />
                </a>
              </div>
              <div className="fact-row">
                <span className="tile-icon">
                  <Icon name="ticket" />
                </span>
                <div>
                  <small>Admission & tickets</small>
                  <strong>
                    {event.is_paid
                      ? event.price_minor
                        ? event.currency +
                          " " +
                          Number(event.price_minor).toLocaleString()
                        : "Paid entry"
                      : "Free entry"}
                  </strong>
                  {timing.kind === "ended" && <p>This event has ended.</p>}
                  <Link href={"/booking/" + event.id}>Admission details →</Link>
                </div>
              </div>
            </div>
            {event.description && (
              <div className="event-description">
                <h3>About this event</h3>
                <p>{event.description}</p>
              </div>
            )}
          </>
        )}
        <div className="web-actions web-post-actions">
          <button
            type="button"
            aria-label={summary?.liked ? "Unlike event" : "Like event"}
            aria-pressed={!!summary?.liked}
            disabled={busy}
            onClick={() => interact("like")}
          >
            <Icon name="heart" size={20} />
            <span>{summary?.likeCount ? formatCompactCount(summary.likeCount) : "0"}</span>
          </button>
          <button
            type="button"
            aria-label="Comment on event"
            aria-expanded={comments}
            onClick={() => show(!comments)}
          >
            <EventisCommentIcon size={20} />
            <span>
              {summary?.commentCount
                ? formatCompactCount(summary.commentCount)
                : "0"}
            </span>
          </button>
          <span
            className="event-impressions-metric"
            aria-label={(event.views_count ?? 0) + " views"}
            title="Views"
          >
            <EventisImpressionsIcon size={19} />
            <span>{formatCompactCount(event.views_count)}</span>
          </span>
          <button
            type="button"
            className="post-share-action"
            aria-label="Share event"
            onClick={async () => {
              const url = location.origin + detail(event.id);
              if (navigator.share) {
                try {
                  await navigator.share({ title: event.title, url });
                  return;
                } catch {}
              }
              try {
                await navigator.clipboard.writeText(url);
                notify("Event link copied.");
              } catch {
                notify(url);
              }
            }}
          >
            <EventisShareIcon size={20} />
          </button>
        </div>
        {feed && (
          <Link className="feed-view-more" href={detail(event.id)}>
            View More
          </Link>
        )}
        {full &&
          event.booking_url &&
          /^https?:\/\//i.test(event.booking_url) && (
            <a
              className="web-cta"
              href={event.booking_url}
              rel="noreferrer"
              target="_blank"
            >
              Book tickets
            </a>
          )}
        {message && <p role="status">{message}</p>}
        {comments && (
          <div className="post-comments">
            <Result<List<Comment>> path={base + "/comments"} version={version}>
              {(r) =>
                r.items.length ? (
                  r.items.map((c) => (
                    <p key={c.id}>
                      <strong>{c.user.username || c.user.displayName}</strong>{" "}
                      {c.body}
                    </p>
                  ))
                ) : (
                  <p>No comments yet.</p>
                )
              }
            </Result>
            {token ? (
              <ActionForm
                label="Post comment"
                reset
                submit={async (f) => {
                  await api(base + "/comments", "POST", {
                    body: f.get("body"),
                  });
                  update((v) => v + 1);
                }}
              >
                <Field name="body" label="Your comment" />
              </ActionForm>
            ) : (
              <Link
                href={
                  "/auth/login?next=" + encodeURIComponent(detail(event.id))
                }
              >
                Log in to comment
              </Link>
            )}
          </div>
        )}
        {full && (
          <details>
            <summary>Reviews and reporting</summary>
            <Result<List<{ id: string; rating: number; comment?: string }>>
              path={base + "/reviews"}
              version={version}
            >
              {(r) =>
                r.items.map((x) => (
                  <p key={x.id}>
                    {x.rating}/5 · {x.comment}
                  </p>
                ))
              }
            </Result>
            {token && (
              <>
                <ActionForm
                  label="Submit review"
                  success="Review saved."
                  submit={async (f) => {
                    await api(base + "/reviews", "POST", {
                      rating: Number(f.get("rating")),
                      comment: f.get("review"),
                    });
                    update((v) => v + 1);
                  }}
                >
                  <label>
                    Rating
                    <select name="rating">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <Field name="review" label="Review" required={false} />
                </ActionForm>
                <ActionForm
                  label="Report event"
                  success="Report sent."
                  submit={(f) =>
                    api(base + "/reports", "POST", { reason: f.get("reason") })
                  }
                >
                  <Field name="reason" label="Reason for reporting" />
                </ActionForm>
              </>
            )}
          </details>
        )}
      </section>
    </article>
  );
}
export { EventDetail } from "./event-detail";
function CategoryTabs({
  category,
  href,
}: {
  category: string;
  href: (cat: string, p: number) => string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: true });

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const sync = () => {
      const left = el.scrollLeft > 6;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 6;
      setEdges((prev) =>
        prev.left === left && prev.right === right ? prev : { left, right },
      );
    };
    const raf = window.requestAnimationFrame(sync);
    el.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(raf);
      el.removeEventListener("scroll", sync);
      ro.disconnect();
    };
  }, []);

  function scrollBy(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }

  return (
    <div
      className={
        "x-feed-tabs-shell" +
        (edges.left ? " has-left" : "") +
        (edges.right ? " has-right" : "")
      }
    >
      {edges.left && (
        <button
          type="button"
          className="x-tabs-scroll-btn is-left"
          aria-label="Scroll categories left"
          onClick={() => scrollBy(-220)}
        >
          <Icon name="chevronLeft" size={16} strokeWidth={2.2} />
        </button>
      )}
      <nav
        ref={scrollerRef}
        className="x-feed-tabs"
        aria-label="Event categories"
      >
        {categories.map((c) => {
          const active = category === c;
          return (
            <Link
              key={c}
              href={href(c, 1)}
              className={"x-feed-tab" + (active ? " is-active" : "")}
              aria-current={active ? "true" : undefined}
            >
              <span className="x-cat-icon-chip" aria-hidden="true">
                <CategoryIcon category={c} active={active} size={20} />
              </span>
              <span>{c}</span>
              {active && <i className="x-tab-indicator" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>
      {edges.right && (
        <button
          type="button"
          className="x-tabs-scroll-btn is-right"
          aria-label="Scroll categories right"
          onClick={() => scrollBy(220)}
        >
          <Icon name="chevronLeft" size={16} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}

export function Feed({
  category = "All",
  query = "",
  page = 1,
  search = false,
}: {
  category?: string;
  query?: string;
  page?: number;
  search?: boolean;
}) {
  const token = useToken();
  const saved = useData<List<{ eventId: string }>>(
    token ? "/me/saved-events?limit=100" : null,
  );
  const savedIds = new Set(saved?.value?.items.map((item) => item.eventId));
  const params = new URLSearchParams({
    page: String(page),
    limit: "12",
    activeSince: "1970-01-01",
  });
  if (category === "Community")
    params.set(
      "excludeCategories",
      categories.filter((c) => c !== "All" && c !== "Community").join(","),
    );
  else if (category !== "All") params.set("category", category);
  if (query) params.set("search", query);
  const href = (cat: string, p: number) =>
    (search ? "/search" : "/") +
    "?" +
    new URLSearchParams({ category: cat, q: query, page: String(p) });
  const searchForm = (
    <form action="/search" className="discover-search" role="search">
      <Icon name="search" size={19} />
      <input
        key={query}
        aria-label="Search events, artists, and venues"
        placeholder="Search events, artists, and venues"
        name="q"
        type="search"
        defaultValue={query}
      />
      {category !== "All" && (
        <input type="hidden" name="category" value={category} />
      )}
      <button aria-label="Search">
        <Icon name="arrow" size={18} />
      </button>
    </form>
  );
  const filters = (
    <nav className="web-filters" aria-label="Event categories">
      {categories.map((c) => (
        <Link
          key={c}
          aria-current={category === c ? "true" : undefined}
          href={href(c, 1)}
        >
          {categoryIcons[c] && <Icon name={categoryIcons[c]} size={15} />} {c}
        </Link>
      ))}
    </nav>
  );
  if (!search) {
    return (
      <div className="home-feed x-home-layout">
        <div className="x-feed-column">
          <h1 className="sr-only">Event feed</h1>

          {/* Mobile-only greeting header (desktop already shows user & Studio in sidebars) */}
          <HomeGreetingHeader />

          {/* Stories Strip (shown for signed-in members; guests land straight on categories & events) */}
          {token && (
            <div className="x-stories-bar">
              <Stories />
            </div>
          )}

          {/* Sticky Stacked-Icon Category Bar */}
          <CategoryTabs category={category} href={href} />

          {/* Compact Search Bar on Mobile / Tablet when Right Rail is hidden */}
          <div className="x-inline-mobile-search">{searchForm}</div>

          <Result<List<EventRow>> path={"/events?" + params}>
            {(r) => (
              <>
                <div className="event-grid feed-stream x-eventis-feed-stream">
                  {r.items.map((e, index) => (
                    <Card
                      key={e.id + (token ? ":member" : ":guest")}
                      event={e}
                      feed
                      priority={index === 0}
                      initiallySaved={savedIds.has(e.id)}
                    />
                  ))}
                </div>
                {!r.items.length && (
                  <div className="x-feed-empty-wrap">
                    {category === "All" && !query ? (
                      <EmptyState
                        icon="calendar"
                        title="Great experiences are on the way"
                        text="No live events just yet — exciting concerts, hangouts, and moments are being curated for you. Check back soon!"
                      />
                    ) : (
                      <EmptyState
                        icon="search"
                        title="No matching events just yet"
                        text="Nothing matches this filter right now — feel free to explore all upcoming experiences."
                      >
                        <Link href="/">Explore all events</Link>
                      </EmptyState>
                    )}
                  </div>
                )}
                {(page > 1 || page * r.limit < r.total) && (
                  <nav
                    className="web-actions feed-pagination x-feed-pagination"
                    aria-label="Feed pages"
                  >
                    {page > 1 && (
                      <Link
                        className="web-button"
                        href={href(category, page - 1)}
                      >
                        Previous events
                      </Link>
                    )}
                    {page * r.limit < r.total && (
                      <Link
                        className="web-button"
                        href={href(category, page + 1)}
                      >
                        More events →
                      </Link>
                    )}
                  </nav>
                )}
                {r.items.length > 0 && page * r.limit >= r.total && (
                  <footer className="feed-end-footer x-feed-end-footer">
                    <div className="feed-end-hairline" aria-hidden="true">
                      <span />
                      <i />
                      <span />
                    </div>
                    <button
                      type="button"
                      className="back-to-top-pill"
                      onClick={() =>
                        window.scrollTo({ top: 0, behavior: "smooth" })
                      }
                    >
                      <Icon name="arrowUp" size={14} />
                      Back to top
                    </button>
                  </footer>
                )}
              </>
            )}
          </Result>
        </div>

        <HomeRightRail initialQuery={query} />
      </div>
    );
  }

  return (
    <div className="search-feed">
      <PageIntro title="Search events">{searchForm}</PageIntro>
      {filters}
      <div className="web-columns">
        <div className="feed-primary">
          <h2 className="section-heading">
            {query ? "Results for “" + query + "”" : "All events"}
          </h2>
          <Result<List<EventRow>> path={"/events?" + params}>
            {(r) => (
              <>
                <div className="event-grid">
                  {r.items.map((e, index) => (
                    <Card
                      key={e.id + (token ? ":member" : ":guest")}
                      event={e}
                      feed={false}
                      priority={index === 0}
                      initiallySaved={savedIds.has(e.id)}
                    />
                  ))}
                </div>
                {!r.items.length && (
                  <EmptyState
                    icon="search"
                    title="No matching events just yet"
                    text="Nothing matches this filter right now — feel free to explore all upcoming experiences."
                  >
                    <Link href="/search">Explore all events</Link>
                  </EmptyState>
                )}
                <nav
                  className="web-actions feed-pagination"
                  aria-label="Feed pages"
                >
                  {page > 1 && (
                    <Link
                      className="web-button"
                      href={href(category, page - 1)}
                    >
                      Previous events
                    </Link>
                  )}
                  {page * r.limit < r.total && (
                    <Link
                      className="web-button"
                      href={href(category, page + 1)}
                    >
                      More events →
                    </Link>
                  )}
                </nav>
              </>
            )}
          </Result>
        </div>
      </div>
    </div>
  );
}
export function Saved() {
  return (
    <>
      <PageIntro title="Saved events" />
      <Member>
        <Result<
          List<{
            eventId: string;
            title: string;
            location: string;
            coverImage?: string;
            startDate?: string;
            category?: string;
          }>
        > path="/me/saved-events">
          {(r) =>
            r.items.length ? (
              <div className="saved-grid">
                {r.items.map((e) => (
                  <Link
                    className="saved-card"
                    key={e.eventId}
                    href={detail(e.eventId)}
                  >
                    <Artwork
                      className="saved-art"
                      src={e.coverImage}
                      icon="bookmark"
                    />
                    <span className="saved-copy">
                      <small>
                        {[
                          e.category,
                          e.startDate &&
                            date(e.startDate).toLocaleDateString(undefined, {
                              day: "numeric",
                              month: "short",
                            }),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      <strong>{e.title}</strong>
                      <span className="event-meta">
                        <Icon name="pin" size={15} />
                        {e.location}
                      </span>
                    </span>
                    <Icon name="arrow" size={18} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon="bookmark" title="No saved events yet">
                <Link href="/">Discover events</Link>
              </EmptyState>
            )
          }
        </Result>
      </Member>
    </>
  );
}
