"use client";
import Link from "next/link";
import { useState } from "react";
import { getEventTiming } from "../lib/event-timing";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import { EventisSaveIcon, Icon } from "./icons";
import { api } from "./api";
import { Member, Result, useData, useToken } from "./ui";
import type { EventRow, List } from "./events";

type OrganisationDetail = {
  id?: string;
  name: string;
  description?: string;
  location?: string;
  activities?: string;
  website?: string | null;
  logoUrl?: string | null;
  avatarUrl?: string | null;
  saved?: boolean;
};

function parseEventDate(value: string) {
  return new Date(value.slice(0, 10) + "T12:00:00");
}

function HostProfileView({
  id,
  org,
}: {
  id: string;
  org: OrganisationDetail;
}) {
  const token = useToken();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [saved, setSaved] = useState<boolean>(!!org.saved);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const eventsData = useData<List<EventRow>>(
    "/events?limit=100&activeSince=1970-01-01",
  );
  const hostEvents = (eventsData?.value?.items || []).filter(
    (item) => item.organisation_id === id,
  );

  const upcomingEvents = hostEvents.filter((event) => {
    const timing = getEventTiming({
      date: event.start_date,
      time: event.time,
      endDate: event.end_date,
      endTime: event.end_time,
    });
    return timing.kind !== "ended";
  });
  const pastEvents = hostEvents.filter((event) => {
    const timing = getEventTiming({
      date: event.start_date,
      time: event.time,
      endDate: event.end_date,
      endTime: event.end_time,
    });
    return timing.kind === "ended";
  });

  const latestCover =
    hostEvents.find((e) => e.cover_image)?.cover_image || null;
  const hostAvatar =
    org.avatarUrl ||
    org.logoUrl ||
    hostEvents.find((e) => e.organizer_avatar_url)?.organizer_avatar_url ||
    null;
  const websiteUrl =
    org.website && /^https?:\/\//i.test(org.website)
      ? org.website
      : org.website
        ? "https://" + org.website
        : null;

  const visibleEvents = tab === "upcoming" ? upcomingEvents : pastEvents;

  async function toggleSaveHost() {
    if (!token || busy) return;
    setBusy(true);
    setNotice("");
    try {
      await api("/organisations/" + id + "/save", saved ? "DELETE" : "POST");
      setSaved((prev) => !prev);
      setNotice(saved ? "Host removed from saved." : "Host saved.");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="host-profile-page">
      {/* Atmospheric Blurred Cover from Host's Latest Event fading into #08080A */}
      <div className="host-cover-stage" aria-hidden="true">
        {latestCover ? (
          <img src={latestCover} alt="" className="host-cover-blur" />
        ) : (
          <div className="host-cover-ambient" />
        )}
        <div className="host-cover-fade" />
      </div>

      <div className="host-profile-inner">
        <div className="host-back-row">
          <Link href="/" className="living-glass-back" aria-label="Back to feed">
            <Icon name="chevronLeft" size={20} />
          </Link>
        </div>

        {/* Centered 84×84 Circular Avatar with Amber-Gold Rim */}
        <header className="host-hero">
          <div className="host-avatar-rim">
            <Artwork
              className="avatar-art host-avatar-img"
              src={hostAvatar}
              initial={org.name?.[0] || "E"}
              icon="user"
            />
          </div>
          <h1>{org.name}</h1>
          {org.location && (
            <p className="host-location">
              <Icon name="pin" size={15} />
              <span>{org.location}</span>
            </p>
          )}
          {org.description && <p className="host-bio">{org.description}</p>}
          {org.activities && <p className="host-activities">{org.activities}</p>}

          {/* Open Inline Stats Strip: Upcoming · Hosted · Past (no stat boxes) */}
          <div className="host-inline-stats" aria-label="Host statistics">
            <span>
              <strong>{upcomingEvents.length}</strong> Upcoming
            </span>
            <i aria-hidden="true">·</i>
            <span>
              <strong>{hostEvents.length}</strong> Hosted
            </span>
            <i aria-hidden="true">·</i>
            <span>
              <strong>{pastEvents.length}</strong> Past
            </span>
          </div>

          {/* Clean Save host + Website Pills */}
          <div className="host-action-pills">
            {token ? (
              <button
                type="button"
                className={"host-pill-btn" + (saved ? " is-saved" : "")}
                aria-pressed={saved}
                disabled={busy}
                onClick={() => void toggleSaveHost()}
              >
                <EventisSaveIcon size={17} saved={saved} />
                <span>{saved ? "Saved host" : "Save host"}</span>
              </button>
            ) : (
              <Link
                href={
                  "/auth/login?next=" +
                  encodeURIComponent("/organiser-profile/" + id)
                }
                className="host-pill-btn"
              >
                <EventisSaveIcon size={17} />
                <span>Save host</span>
              </Link>
            )}

            {websiteUrl && (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="host-pill-btn"
              >
                <Icon name="globe" size={16} />
                <span>Website</span>
              </a>
            )}
          </div>
          {notice && (
            <p className="living-notice" role="status">
              {notice}
            </p>
          )}
        </header>

        {/* Clean Underline Tabs: Upcoming & Past */}
        <div className="host-underline-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "upcoming"}
            className={tab === "upcoming" ? "is-active" : ""}
            onClick={() => setTab("upcoming")}
          >
            Upcoming <span>{upcomingEvents.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "past"}
            className={tab === "past" ? "is-active" : ""}
            onClick={() => setTab("past")}
          >
            Past <span>{pastEvents.length}</span>
          </button>
        </div>

        <section className="host-events-list">
          {!eventsData ? (
            <div className="web-loading" role="status">
              <span aria-hidden="true" />
              <p>Loading events…</p>
            </div>
          ) : visibleEvents.length ? (
            visibleEvents.map((event) => (
              <Link
                key={event.id}
                href={"/event/" + encodeURIComponent(event.id)}
                className="host-event-row"
              >
                <Artwork
                  className="host-event-thumb"
                  src={event.cover_image}
                  alt={event.title}
                  icon="calendar"
                />
                <div className="host-event-copy">
                  <small>
                    {event.start_date
                      ? parseEventDate(event.start_date).toLocaleDateString(
                          "en",
                          { month: "short", day: "numeric", year: "numeric" },
                        )
                      : "Date TBA"}
                    {event.time ? ` · ${event.time.slice(0, 5)}` : ""}
                  </small>
                  <strong>{event.title}</strong>
                  {event.location && (
                    <span className="host-event-venue">
                      <Icon name="pin" size={13} />
                      {event.location}
                    </span>
                  )}
                </div>
                <Icon name="arrow" size={16} />
              </Link>
            ))
          ) : (
            <EmptyState
              icon="calendar"
              title={
                tab === "upcoming" ? "No upcoming events" : "No past events"
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}

export function OrganiserProfile({ id }: { id: string }) {
  return (
    <Result<OrganisationDetail> path={"/organisations/" + id}>
      {(o) => <HostProfileView id={id} org={o} />}
    </Result>
  );
}

type Booking = {
  id: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  eventLocation: string;
  eventDate: string;
  quantity: number;
  status: string;
  ticketCode: string;
};
export function Tickets({ id, event }: { id?: string; event?: string }) {
  return (
    <div className="web-sequence">
      <PageIntro title={event ? "Event admission" : "Your tickets"} />
      <Member>
        <Result<{ id: string }> path="/auth/me">
          {(user) => {
            let entries: Booking[] = [];
            try {
              entries = JSON.parse(
                localStorage.getItem("@eventis_bookings_v2") || "[]",
              );
            } catch {}
            const bookings = entries.filter(
              (b) =>
                b.userId === user.id &&
                (!id || b.id === id) &&
                (!event || b.eventId === event),
            );
            if (bookings.length)
              return bookings.map((b) => (
                <article key={b.id} className="web-panel admission-card">
                  <span className="tile-icon">
                    <Icon name="ticket" />
                  </span>
                  <h2>
                    <Link href={"/ticket/" + b.id}>{b.eventTitle}</Link>
                  </h2>
                  <p>
                    {b.eventDate} · {b.eventLocation}
                  </p>
                  <p>
                    {b.quantity} · {b.status}
                  </p>
                  <strong>{b.ticketCode}</strong>
                </article>
              ));
            return event ? (
              <Result<EventRow> path={"/events/" + event}>
                {(e) => (
                  <section className="web-panel admission-card">
                    <Artwork
                      className="admission-art"
                      src={e.cover_image}
                      icon="ticket"
                    />
                    <h2>{e.title}</h2>
                    <p>
                      {e.is_paid
                        ? e.price_minor
                          ? e.currency + " " + e.price_minor
                          : "Paid entry"
                        : "Free entry"}
                    </p>
                    <p>
                      {e.location} · {e.start_date} · {e.time}
                    </p>
                    {e.booking_url && /^https?:\/\//i.test(e.booking_url) && (
                      <a
                        className="web-cta"
                        rel="noreferrer"
                        target="_blank"
                        href={e.booking_url}
                      >
                        Open organiser ticket page
                      </a>
                    )}
                  </section>
                )}
              </Result>
            ) : (
              <EmptyState
                icon="ticket"
                title="No tickets saved in this browser"
              >
                <Link href="/">Discover events</Link>
              </EmptyState>
            );
          }}
        </Result>
      </Member>
    </div>
  );
}
export function FeaturedOrganisers() {
  return (
    <Result<
      List<EventRow & { organisation_id?: string }>
    > path="/events?limit=12">
      {(r) => {
        const unique = new Map(
          r.items
            .filter((e) => e.organisation_id)
            .map((e) => [e.organisation_id, e]),
        );
        return unique.size ? (
          <section className="web-panel">
            <h2>Event organisers</h2>
            {Array.from(unique.values())
              .slice(0, 4)
              .map((e) => (
                <Link
                  className="web-row"
                  key={e.organisation_id}
                  href={"/organiser-profile/" + e.organisation_id}
                >
                  <Artwork
                    className="avatar-art"
                    src={e.organizer_avatar_url}
                    initial={e.organizer_name?.[0] || "E"}
                  />
                  <span>
                    <strong>{e.organizer_name || "Organiser"}</strong>
                    <small>{e.location}</small>
                  </span>
                </Link>
              ))}
          </section>
        ) : null;
      }}
    </Result>
  );
}
