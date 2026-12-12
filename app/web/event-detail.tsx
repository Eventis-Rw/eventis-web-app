"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  const heroActionsRef = useRef<HTMLDivElement>(null);

  const [version, update] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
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
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrollProgress(Math.min(1, Math.max(0, y / 300)));
        if (heroActionsRef.current) {
          const rect = heroActionsRef.current.getBoundingClientRect();
          setCollapsed(rect.bottom < 126);
        } else {
          setCollapsed(y > 260);
        }
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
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
    ? "/organiser-profile/" + event.organisation_id
    : null;
  const hasBookingUrl =
    Boolean(event.booking_url) && /^https?:\/\//i.test(event.booking_url || "");
  const isEnded = timing.kind === "ended";
  const bannerUrl =
    typeof event.cover_image === "string" &&
    /^(https?:\/\/|\/[^/])/i.test(event.cover_image)
      ? event.cover_image
      : null;

  async function interact(action: "save" | "like") {
    if (!token) {
      router.push(
        "/auth/login?next=" + encodeURIComponent("/event/" + event.id),
      );
      return;
    }
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (action === "save") {
        const res = await api<{ saved: boolean }>(
          base + "/save",
          isSaved ? "DELETE" : "POST",
        );
        setSavedHere(res.saved);
        setNotice(
          res.saved ? "Saved to your events." : "Removed from saved events.",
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

  return (
    <div className="living-event-page">
      {/* Full-Screen Living Banner Backdrop (Apple Music / Luma style) */}
      <div className="living-banner-stage" aria-hidden="true">
        {bannerUrl ? (
          <>
            <img
              className="living-banner-sharp"
              src={bannerUrl}
              alt=""
              style={{
                opacity: Math.max(0.18, 1 - scrollProgress * 0.85),
                transform: `scale(${1 + scrollProgress * 0.06})`,
              }}
            />
            <img
              className="living-banner-ambient"
              src={bannerUrl}
              alt=""
              style={{
                opacity: Math.min(1, 0.25 + scrollProgress * 0.75),
                transform: `scale(${1.1 + scrollProgress * 0.08})`,
              }}
            />
          </>
        ) : (
          <div className="living-banner-fallback" />
        )}
        <div
          className="living-banner-veil"
          style={{
            opacity: Math.min(1, 0.52 + scrollProgress * 0.42),
          }}
        />
      </div>

      {/* Pinned Top Nav + Scroll-to-Collapse Compact Pill Bar */}
      <div
        className={
          "living-sticky-bar" + (collapsed ? " is-collapsed" : "")
        }
      >
        <div className="living-nav-row">
          <Link href="/" className="living-glass-back" aria-label="Back to feed">
            <Icon name="chevronLeft" size={20} />
          </Link>
          <span
            className="living-sticky-title"
            style={{ opacity: Math.min(1, Math.max(0, (scrollProgress - 0.45) * 2.2)) }}
          >
            {event.title}
          </span>
          <button
            type="button"
            className="living-glass-back"
            aria-label="Report event"
            title="Report event"
            onClick={() => setReportOpen(true)}
          >
            <Icon name="more" size={18} />
          </button>
        </div>

        <div
          className={
            "living-collapsed-pills" + (collapsed ? " is-visible" : "")
          }
          aria-hidden={!collapsed}
        >
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer">
              <Icon name="directions" size={15} />
              Directions
            </a>
          )}
          <button type="button" onClick={() => void shareEvent()}>
            <EventisShareIcon size={15} />
            Share
          </button>
          {hostHref ? (
            <Link href={hostHref}>
              <Icon name="user" size={15} />
              Host
            </Link>
          ) : (
            <a href="#event-host-section">
              <Icon name="user" size={15} />
              Host
            </a>
          )}
        </div>
      </div>

      {/* Main Scroll Content Over Living Banner */}
      <div className="living-event-shell">
        <header className="living-hero">
          {bannerUrl && (
            <div className="living-hero-poster-wrap">
              <img
                src={bannerUrl}
                alt={event.title}
                className="living-hero-poster"
              />
            </div>
          )}

          <div className="living-hero-meta">
            <div className="living-status-row">
              <span
                className={
                  "living-status-pill" +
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
              {event.category && (
                <span className="living-category-pill">{event.category}</span>
              )}
            </div>

            <h1>{event.title}</h1>

            <p className="living-hero-sub">
              {schedule.startDate}
              {schedule.timeRange ? ` · ${schedule.timeRange}` : ""}
            </p>
          </div>

          {/* At-rest: 3 Separate Frosted Glass Circular Buttons */}
          <div
            ref={heroActionsRef}
            className={
              "living-hero-circles" + (collapsed ? " is-faded" : "")
            }
          >
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="living-circle-action"
              >
                <span className="living-circle-glass">
                  <Icon name="directions" size={20} />
                </span>
                <small>Directions</small>
              </a>
            ) : (
              <span className="living-circle-action is-disabled">
                <span className="living-circle-glass">
                  <Icon name="directions" size={20} />
                </span>
                <small>Directions</small>
              </span>
            )}

            <button
              type="button"
              className="living-circle-action"
              onClick={() => void shareEvent()}
            >
              <span className="living-circle-glass">
                <EventisShareIcon size={20} />
              </span>
              <small>Share</small>
            </button>

            {hostHref ? (
              <Link href={hostHref} className="living-circle-action">
                <span className="living-circle-glass">
                  <Icon name="user" size={20} />
                </span>
                <small>Host</small>
              </Link>
            ) : (
              <a href="#event-host-section" className="living-circle-action">
                <span className="living-circle-glass">
                  <Icon name="user" size={20} />
                </span>
                <small>Host</small>
              </a>
            )}
          </div>

          {/* Engagement Row: Like · Comment · Impressions ONLY (no duplicate Share/Save) */}
          <div className="living-engagement-row">
            <button
              type="button"
              className="living-engagement-btn"
              aria-pressed={!!summary?.liked}
              disabled={busy}
              onClick={() => interact("like")}
            >
              <Icon name="heart" size={19} />
              <span>{formatCompactCount(summary?.likeCount)}</span>
            </button>
            <button
              type="button"
              className="living-engagement-btn"
              aria-expanded={showComments}
              onClick={() => setShowComments((open) => !open)}
            >
              <EventisCommentIcon size={19} />
              <span>{formatCompactCount(summary?.commentCount)}</span>
            </button>
            <span
              className="living-engagement-stat"
              aria-label={(event.views_count ?? 0) + " views"}
            >
              <EventisImpressionsIcon size={19} />
              <span>{formatCompactCount(event.views_count)}</span>
            </span>
          </div>

          {notice && (
            <p className="living-notice" role="status">
              {notice}
            </p>
          )}
        </header>

        {/* Open-Canvas Details Section */}
        <section className="living-section">
          <h2>Details</h2>
          <div className="open-detail-list">
            <div className="open-detail-row">
              <Icon name="calendar" size={19} />
              <div>
                <strong>
                  {schedule.startDate}
                  {schedule.endDateFormatted
                    ? ` – ${schedule.endDateFormatted}`
                    : ""}
                </strong>
                <small>
                  {schedule.timeRange || "Time TBA"} · {timing.label}
                </small>
              </div>
            </div>
            <div className="open-detail-row">
              <Icon name="ticket" size={19} />
              <div>
                <strong>
                  {event.is_paid
                    ? event.price_minor
                      ? `${event.currency || "RWF"} ${Number(event.price_minor).toLocaleString()}`
                      : "Paid entry"
                    : "Free entry"}
                </strong>
                <small>
                  {isEnded
                    ? "This event has ended"
                    : event.is_paid
                      ? "Tickets available online"
                      : "Open admission"}
                </small>
              </div>
              <Link href={"/booking/" + event.id} className="open-inline-link">
                Admission →
              </Link>
            </div>
          </div>
        </section>

        {/* Single Location Section with Open on map outside top-right + Keyless ArcGIS Map */}
        {event.location && (
          <section className="living-section">
            <div className="living-section-header">
              <h2>Location</h2>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="open-map-link"
                >
                  Open on map
                  <Icon name="arrow" size={14} />
                </a>
              )}
            </div>
            <div className="open-detail-row open-location-text">
              <Icon name="pin" size={19} />
              <div>
                <strong>{event.location}</strong>
                {event.city && <small>{event.city}</small>}
              </div>
            </div>
            <EventLocationMapCard
              location={event.location}
              city={event.city}
              latitude={event.latitude}
              longitude={event.longitude}
            />
          </section>
        )}

        {/* Host Section */}
        <section className="living-section" id="event-host-section">
          <h2>Host</h2>
          {hostHref ? (
            <Link href={hostHref} className="living-host-row">
              <Artwork
                className="avatar-art living-host-avatar"
                src={event.organizer_avatar_url}
                initial={organiserName[0]}
                icon="user"
              />
              <div className="living-host-copy">
                <strong>{organiserName}</strong>
                <small>View host profile & upcoming events</small>
              </div>
              <Icon name="arrow" size={17} />
            </Link>
          ) : (
            <div className="living-host-row">
              <Artwork
                className="avatar-art living-host-avatar"
                src={event.organizer_avatar_url}
                initial={organiserName[0]}
                icon="user"
              />
              <div className="living-host-copy">
                <strong>{organiserName}</strong>
                <small>Eventis organiser</small>
              </div>
            </div>
          )}
        </section>

        {/* About Event Section */}
        {event.description && (
          <section className="living-section">
            <h2>About event</h2>
            <p className="living-about-text">{event.description}</p>
          </section>
        )}

        {/* Before You Go Section */}
        <section className="living-section">
          <h2>Before you go</h2>
          <div className="open-detail-list">
            <div className="open-detail-row">
              <Icon name="clock" size={18} />
              <div>
                <strong>Arrive on time</strong>
                <small>
                  {event.time
                    ? `Starts at ${event.time.slice(0, 5)}${event.end_time ? ` · Ends around ${event.end_time.slice(0, 5)}` : ""}`
                    : "Check event schedule for arrival guidance."}
                </small>
              </div>
            </div>
            <div className="open-detail-row">
              <Icon name="shield" size={18} />
              <div>
                <strong>Entry & verification</strong>
                <small>
                  {event.is_paid
                    ? "Keep your ticket confirmation ready at the entrance."
                    : "Free entry — save this event to stay updated on any changes."}
                </small>
              </div>
            </div>
          </div>
        </section>

        {/* Inline Comments Drawer/Section */}
        {showComments && (
          <section className="living-section">
            <h2>Comments</h2>
            <div className="living-comments-list">
              <Result<List<Comment>> path={base + "/comments"} version={version}>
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
                            {c.user.username || c.user.displayName || "Member"}
                          </strong>
                          <p>{c.body}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="web-muted">No comments yet. Start the conversation.</p>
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
                  className="open-inline-link"
                  href={
                    "/auth/login?next=" +
                    encodeURIComponent("/event/" + event.id)
                  }
                >
                  Sign in to comment →
                </Link>
              )}
            </div>
          </section>
        )}

        {/* More Events — 176×228 Full-Bleed Portrait Cards */}
        {moreEvents && moreEvents.length > 0 && (
          <section className="living-section living-more-section">
            <div className="living-section-header">
              <h2>More events</h2>
              <Link href="/search" className="open-map-link">
                Explore all
                <Icon name="arrow" size={14} />
              </Link>
            </div>
            <div className="more-events-rail">
              {moreEvents.slice(0, 8).map((item) => (
                <Link
                  key={item.id}
                  href={"/event/" + encodeURIComponent(item.id)}
                  className="more-event-portrait"
                >
                  <Artwork
                    className="more-event-portrait-img"
                    src={item.cover_image}
                    alt={item.title}
                    icon="calendar"
                  />
                  <div className="more-event-portrait-scrim" />
                  <div className="more-event-portrait-copy">
                    {item.start_date && (
                      <small>
                        {parseDate(item.start_date).toLocaleDateString("en", {
                          month: "short",
                          day: "numeric",
                        })}
                      </small>
                    )}
                    <strong>{item.title}</strong>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Action Bar: Two Separate Frosted Floating Pills */}
      <div className="living-bottom-veil">
        <div className="living-bottom-pills">
          <button
            type="button"
            className={
              "living-save-pill" + (isSaved ? " is-saved" : "")
            }
            aria-pressed={!!isSaved}
            disabled={busy}
            onClick={() => interact("save")}
          >
            <EventisSaveIcon size={19} saved={!!isSaved} />
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>

          {isEnded ? (
            <span className="living-primary-pill is-ended">Event ended</span>
          ) : hasBookingUrl ? (
            <a
              className="living-primary-pill"
              href={event.booking_url}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="ticket" size={18} />
              Buy tickets
            </a>
          ) : event.is_paid ? (
            <Link
              className="living-primary-pill"
              href={"/booking/" + event.id}
            >
              <Icon name="ticket" size={18} />
              Buy tickets
            </Link>
          ) : (
            <button
              type="button"
              className="living-primary-pill"
              onClick={() => void shareEvent()}
            >
              <EventisShareIcon size={18} />
              Share event
            </button>
          )}
        </div>
      </div>

      {/* Frosted Glass Reviews & Reporting Sheet */}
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
