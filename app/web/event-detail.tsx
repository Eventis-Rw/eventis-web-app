"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { getEventTiming } from "../lib/event-timing";
import { api } from "./api";
import { ChatDialog } from "./chat-controls";
import { EventLocationMapCard, buildMapsUrl } from "./event-location-map";
import { formatCompactCount, type EventRow, type List } from "./events";
import {
  EventisCommentIcon,
  EventisImpressionsIcon,
  EventisSaveIcon,
  EventisShareIcon,
  Icon,
} from "./icons";
import { Artwork } from "./presentation";
import { ActionForm, Field, Result, useData, useToken } from "./ui";

type Comment = {
  id: string;
  body: string;
  createdAt?: string;
  user: { displayName?: string; username?: string; avatarUrl?: string };
};

function parseDate(value: string) {
  return new Date(value.slice(0, 10) + "T12:00:00");
}

function formatScheduleLine(event: EventRow) {
  const startDate = event.start_date
    ? parseDate(event.start_date).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "Date to be confirmed";

  const hasEndDate =
    Boolean(event.end_date) &&
    event.end_date!.slice(0, 10) !== event.start_date?.slice(0, 10);

  const endDateFormatted = hasEndDate
    ? parseDate(event.end_date!).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      })
    : null;

  const startTime = event.time ? event.time.slice(0, 5) : "";
  const endTime = event.end_time ? event.end_time.slice(0, 5) : "";

  const timeRange =
    startTime && endTime
      ? `${startTime} – ${endTime}`
      : startTime || (endTime ? `Until ${endTime}` : "");

  return { startDate, endDateFormatted, timeRange };
}

function EventDetailView({ event }: { event: EventRow }) {
  const router = useRouter();
  const token = useToken();
  const base = "/events/" + event.id;

  const [version, update] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const summary =
    useData<NonNullable<EventRow["interactions"]>>(
      base + "/interactions",
      version,
    )?.value ?? event.interactions;

  const savedList = useData<List<{ eventId: string }>>(
    token ? "/me/saved-events?limit=100" : null,
    version,
  );
  const [savedHere, setSavedHere] = useState<boolean>();
  const isSaved =
    savedHere ?? savedList?.value?.items.some((s) => s.eventId === event.id);

  const moreEvents = useData<List<EventRow>>(
    "/events?limit=10&activeSince=1970-01-01",
  )?.value?.items.filter((item) => item.id !== event.id);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 140);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const timing = getEventTiming({
    date: event.start_date,
    time: event.time,
    endDate: event.end_date,
    endTime: event.end_time,
  });

  const schedule = formatScheduleLine(event);
  const mapsUrl = buildMapsUrl(
    event.location,
    event.city,
    event.latitude,
    event.longitude,
  );

  const organiserName = event.organizer_name || "Event organiser";
  const hostHref = event.organisation_id
    ? `/organiser-profile/${encodeURIComponent(event.organisation_id)}`
    : null;

  const bannerUrl =
    typeof event.cover_image === "string" &&
    /^(https?:\/\/|\/[^/])/i.test(event.cover_image)
      ? event.cover_image
      : null;

  const hasBookingUrl =
    Boolean(event.booking_url) && /^https?:\/\//i.test(event.booking_url!);
  const isEnded = timing.kind === "ended";
  const priceDisplay = event.is_paid
    ? event.price_minor
      ? `${event.currency || "RWF"} ${Number(event.price_minor).toLocaleString()}`
      : "Paid entry"
    : "Free entry";

  async function interact(action: "save" | "like") {
    if (!token) {
      router.push("/auth/login?next=" + encodeURIComponent("/event/" + event.id));
      return;
    }
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (action === "save") {
        const result = await api<{ saved: boolean }>(
          base + "/save",
          isSaved ? "DELETE" : "POST",
        );
        setSavedHere(result.saved);
        setNotice(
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
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function shareEvent() {
    const url = location.origin + "/event/" + encodeURIComponent(event.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Event link copied.");
    } catch {
      setNotice(url);
    }
  }

  function renderPrimaryCta(fullWidth = true) {
    const cls = "ed-primary-cta" + (fullWidth ? " is-full" : "");
    if (isEnded) {
      return <span className={cls + " is-ended"}>Event ended</span>;
    }
    if (hasBookingUrl) {
      return (
        <a
          className={cls}
          href={event.booking_url}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="ticket" size={18} />
          Buy tickets
        </a>
      );
    }
    if (event.is_paid) {
      return (
        <Link className={cls} href={"/booking/" + event.id}>
          <Icon name="ticket" size={18} />
          Select seats &amp; buy tickets
        </Link>
      );
    }
    return (
      <Link className={cls} href={"/booking/" + event.id}>
        <Icon name="ticket" size={18} />
        Reserve free pass
      </Link>
    );
  }

  const ambientStyle = bannerUrl
    ? ({
        "--ed-ambient": `url("${encodeURI(bannerUrl).replace(/"/g, "%22")}")`,
      } as CSSProperties)
    : undefined;

  return (
    <div className="ed-page" style={ambientStyle}>
      {/* Soft top atmospheric tint sampled from the event poster */}
      {bannerUrl && <div className="ed-ambient-bg" aria-hidden="true" />}

      {/* Focused Top Navigation Bar */}
      <header className={"ed-topbar" + (scrolled ? " is-scrolled" : "")}>
        <div className="ed-topbar-inner">
          <div className="ed-topbar-left">
            <Link href="/" className="ed-back-pill" aria-label="Back to feed">
              <Icon name="chevronLeft" size={18} strokeWidth={2.2} />
              <span>Back</span>
            </Link>
            <Link href="/" className="ed-brand-mini" aria-label="Eventis home">
              <Image src="/media/eventis.png" alt="" width={24} height={24} />
              <span>Eventis</span>
            </Link>
          </div>

          <span
            className={"ed-topbar-title" + (scrolled ? " is-visible" : "")}
          >
            {event.title}
          </span>

          <div className="ed-topbar-actions">
            <button
              type="button"
              className={"ed-icon-pill" + (isSaved ? " is-saved" : "")}
              aria-label={isSaved ? "Remove from saved" : "Save event"}
              aria-pressed={!!isSaved}
              disabled={busy}
              onClick={() => interact("save")}
            >
              <EventisSaveIcon size={17} saved={!!isSaved} />
              <span className="ed-pill-label">{isSaved ? "Saved" : "Save"}</span>
            </button>
            <button
              type="button"
              className="ed-icon-pill"
              aria-label="Share event"
              onClick={() => void shareEvent()}
            >
              <EventisShareIcon size={17} />
            </button>
            <button
              type="button"
              className="ed-icon-pill"
              aria-label="Reviews and reporting"
              title="Reviews & reporting"
              onClick={() => setReportOpen(true)}
            >
              <Icon name="more" size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Flagship Event Showcase */}
      <div className="ed-container">
        <div className="ed-stage">
          {/* LEFT STICKY COLUMN: Poster Artwork + Instant Ticket & Action Card */}
          <aside className="ed-poster-col">
            <div className="ed-poster-frame">
              <Artwork
                className="ed-poster-art"
                src={bannerUrl}
                alt={event.title}
                priority
                icon="calendar"
              />
            </div>

            <div className="ed-ticket-card">
              <div className="ed-ticket-head">
                <div>
                  <small className="ed-ticket-label">Admission</small>
                  <strong className="ed-ticket-price">{priceDisplay}</strong>
                </div>
                <span
                  className={
                    "ed-status-badge" +
                    (timing.kind === "live"
                      ? " is-live"
                      : timing.kind === "ended"
                        ? " is-ended"
                        : "")
                  }
                >
                  {timing.kind === "live" && <i aria-hidden="true" />}
                  {timing.label}
                </span>
              </div>

              {renderPrimaryCta(true)}

              <div className="ed-quick-actions">
                <button
                  type="button"
                  className={"ed-quick-btn" + (isSaved ? " is-saved" : "")}
                  aria-pressed={!!isSaved}
                  disabled={busy}
                  onClick={() => interact("save")}
                >
                  <EventisSaveIcon size={16} saved={!!isSaved} />
                  <span>{isSaved ? "Saved" : "Save"}</span>
                </button>
                <button
                  type="button"
                  className="ed-quick-btn"
                  onClick={() => void shareEvent()}
                >
                  <EventisShareIcon size={16} />
                  <span>Share</span>
                </button>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ed-quick-btn"
                  >
                    <Icon name="directions" size={16} />
                    <span>Directions</span>
                  </a>
                )}
              </div>

              <div className="ed-ticket-stats">
                <button
                  type="button"
                  className={
                    "ed-stat-btn" + (summary?.liked ? " is-liked" : "")
                  }
                  aria-pressed={!!summary?.liked}
                  disabled={busy}
                  onClick={() => interact("like")}
                >
                  <Icon
                    name="heart"
                    size={17}
                    filled={!!summary?.liked}
                    strokeWidth={summary?.liked ? 2 : 1.8}
                  />
                  <span>{formatCompactCount(summary?.likeCount)} likes</span>
                </button>
                <button
                  type="button"
                  className="ed-stat-btn"
                  aria-expanded={showComments}
                  onClick={() => {
                    setShowComments(true);
                    document
                      .getElementById("ed-comments-section")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <EventisCommentIcon size={17} />
                  <span>{formatCompactCount(summary?.commentCount)}</span>
                </button>
                <span
                  className="ed-stat-pill"
                  aria-label={(event.views_count ?? 0) + " views"}
                >
                  <EventisImpressionsIcon size={17} />
                  <span>{formatCompactCount(event.views_count)} views</span>
                </span>
              </div>

              {notice && (
                <p className="ed-notice" role="status">
                  {notice}
                </p>
              )}
            </div>
          </aside>

          {/* RIGHT EDITORIAL COLUMN: Hero, Key Facts, Description, Map, Host & Discussion */}
          <div className="ed-info-col">
            <div className="ed-hero-block">
              <div className="ed-hero-badges">
                {event.category && (
                  <span className="ed-category-pill">{event.category}</span>
                )}
                <span
                  className={
                    "ed-status-badge" +
                    (timing.kind === "live"
                      ? " is-live"
                      : timing.kind === "ended"
                        ? " is-ended"
                        : "")
                  }
                >
                  {timing.kind === "live" && <i aria-hidden="true" />}
                  {timing.label}
                </span>
              </div>

              <h1 className="ed-title">{event.title}</h1>

              {hostHref ? (
                <Link href={hostHref} className="ed-hosted-by">
                  <Artwork
                    className="avatar-art ed-hosted-avatar"
                    src={event.organizer_avatar_url}
                    initial={organiserName[0]}
                    icon="user"
                  />
                  <span>
                    Hosted by <strong>{organiserName}</strong>
                  </span>
                </Link>
              ) : (
                <div className="ed-hosted-by">
                  <Artwork
                    className="avatar-art ed-hosted-avatar"
                    src={event.organizer_avatar_url}
                    initial={organiserName[0]}
                    icon="user"
                  />
                  <span>
                    Hosted by <strong>{organiserName}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Key Facts Cards: Schedule & Venue */}
            <div className="ed-facts-grid">
              <div className="ed-fact-card">
                <span className="ed-fact-icon" aria-hidden="true">
                  <Icon name="calendar" size={20} />
                </span>
                <div className="ed-fact-copy">
                  <small>Date &amp; time</small>
                  <strong>
                    {schedule.startDate}
                    {schedule.endDateFormatted
                      ? ` – ${schedule.endDateFormatted}`
                      : ""}
                  </strong>
                  <span>{schedule.timeRange || "Time TBA"}</span>
                </div>
              </div>

              {event.location && (
                <div className="ed-fact-card">
                  <span className="ed-fact-icon" aria-hidden="true">
                    <Icon name="pin" size={20} />
                  </span>
                  <div className="ed-fact-copy">
                    <small>Venue</small>
                    <strong>{event.location}</strong>
                    <span>
                      {event.city || "Rwanda"}
                      {mapsUrl && (
                        <>
                          {" · "}
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ed-inline-accent"
                          >
                            Directions ↗
                          </a>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* About Event */}
            {event.description && (
              <section className="ed-section">
                <h2>About this event</h2>
                <p className="ed-about-text">{event.description}</p>
              </section>
            )}

            {/* Location & Map */}
            {event.location && (
              <section className="ed-section">
                <div className="ed-section-head">
                  <h2>Location</h2>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ed-section-link"
                    >
                      Open in Maps
                      <Icon name="arrow" size={14} />
                    </a>
                  )}
                </div>
                <EventLocationMapCard
                  location={event.location}
                  city={event.city}
                  latitude={event.latitude}
                  longitude={event.longitude}
                />
              </section>
            )}

            {/* Host Card */}
            <section className="ed-section" id="event-host-section">
              <h2>Organised by</h2>
              {hostHref ? (
                <Link href={hostHref} className="ed-host-card">
                  <Artwork
                    className="avatar-art ed-host-card-avatar"
                    src={event.organizer_avatar_url}
                    initial={organiserName[0]}
                    icon="user"
                  />
                  <div className="ed-host-card-copy">
                    <strong>{organiserName}</strong>
                    <small>View host profile &amp; upcoming events</small>
                  </div>
                  <span className="ed-host-cta">View profile</span>
                </Link>
              ) : (
                <div className="ed-host-card">
                  <Artwork
                    className="avatar-art ed-host-card-avatar"
                    src={event.organizer_avatar_url}
                    initial={organiserName[0]}
                    icon="user"
                  />
                  <div className="ed-host-card-copy">
                    <strong>{organiserName}</strong>
                    <small>Verified Eventis organiser</small>
                  </div>
                </div>
              )}
            </section>

            {/* Good to Know */}
            <section className="ed-section">
              <h2>Good to know</h2>
              <div className="ed-guidance-grid">
                <div className="ed-guidance-card">
                  <Icon name="clock" size={18} />
                  <div>
                    <strong>Arrival schedule</strong>
                    <small>
                      {event.time
                        ? `Starts at ${event.time.slice(0, 5)}${event.end_time ? ` · Ends around ${event.end_time.slice(0, 5)}` : ""}`
                        : "Check event schedule for arrival guidance."}
                    </small>
                  </div>
                </div>
                <div className="ed-guidance-card">
                  <Icon name="shield" size={18} />
                  <div>
                    <strong>Entry &amp; verification</strong>
                    <small>
                      {event.is_paid
                        ? "Keep your QR ticket confirmation ready at check-in."
                        : "Free entry — save this event for live updates."}
                    </small>
                  </div>
                </div>
              </div>
            </section>

            {/* Comments & Discussion */}
            <section className="ed-section" id="ed-comments-section">
              <div className="ed-section-head">
                <h2>
                  Discussion{" "}
                  {summary?.commentCount
                    ? `(${formatCompactCount(summary.commentCount)})`
                    : ""}
                </h2>
                <button
                  type="button"
                  className="ed-toggle-comments"
                  onClick={() => setShowComments((open) => !open)}
                >
                  {showComments ? "Hide" : "Show comments"}
                </button>
              </div>
              {showComments && (
                <div className="living-comments-list ed-comments-wrap">
                  <Result<List<Comment>>
                    path={base + "/comments"}
                    version={version}
                  >
                    {(r) =>
                      r.items.length ? (
                        r.items.map((c) => (
                          <div className="living-comment-item" key={c.id}>
                            <Artwork
                              className="avatar-art living-comment-avatar"
                              src={c.user.avatarUrl}
                              initial={
                                (c.user.displayName || c.user.username || "U")[0]
                              }
                              icon="user"
                            />
                            <div>
                              <strong>
                                {c.user.username ||
                                  c.user.displayName ||
                                  "Member"}
                              </strong>
                              <p>{c.body}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="web-muted">
                          No comments yet. Start the conversation.
                        </p>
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
                      <Field name="body" label="Add a comment" />
                    </ActionForm>
                  ) : (
                    <Link
                      className="ed-inline-accent"
                      href={
                        "/auth/login?next=" +
                        encodeURIComponent("/event/" + event.id)
                      }
                    >
                      Sign in to comment →
                    </Link>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Full-Width Related Events Shelf */}
        {moreEvents && moreEvents.length > 0 && (
          <section className="ed-more-section">
            <div className="ed-section-head">
              <h2>More events you might like</h2>
              <Link href="/search" className="ed-section-link">
                Explore all
                <Icon name="arrow" size={14} />
              </Link>
            </div>
            <div className="ed-more-grid">
              {moreEvents.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  href={"/event/" + encodeURIComponent(item.id)}
                  className="ed-more-card"
                >
                  <div className="ed-more-poster-wrap">
                    <Artwork
                      className="ed-more-poster"
                      src={item.cover_image}
                      alt={item.title}
                      icon="calendar"
                    />
                  </div>
                  <div className="ed-more-copy">
                    <small>
                      {[
                        item.start_date &&
                          parseDate(item.start_date).toLocaleDateString("en", {
                            month: "short",
                            day: "numeric",
                          }),
                        item.category,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    <strong>{item.title}</strong>
                    {item.location && <span>{item.location}</span>}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile-Only Sticky Bottom Conversion Bar */}
      <div className="ed-mobile-bar">
        <div className="ed-mobile-bar-price">
          <small>Admission</small>
          <strong>{priceDisplay}</strong>
        </div>
        {renderPrimaryCta(false)}
      </div>

      {/* Reviews & Reporting Modal */}
      <ChatDialog
        title="Reviews & reporting"
        open={reportOpen}
        close={() => setReportOpen(false)}
      >
        <Result<List<{ id: string; rating: number; comment?: string }>>
          path={base + "/reviews"}
          version={version}
        >
          {(r) =>
            r.items.length ? (
              <div className="open-detail-list">
                {r.items.map((x) => (
                  <p key={x.id} className="web-muted">
                    <strong>{x.rating}/5</strong> · {x.comment || "Rated"}
                  </p>
                ))}
              </div>
            ) : (
              <p className="web-muted">No reviews yet.</p>
            )
          }
        </Result>
        {token ? (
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
        ) : (
          <Link
            className="web-cta"
            href={"/auth/login?next=" + encodeURIComponent("/event/" + event.id)}
          >
            Sign in to review or report
          </Link>
        )}
      </ChatDialog>
    </div>
  );
}

export function EventDetail({ id }: { id: string }) {
  return (
    <Result<EventRow> path={"/events/" + encodeURIComponent(id)}>
      {(event) => <EventDetailView event={event} />}
    </Result>
  );
}
