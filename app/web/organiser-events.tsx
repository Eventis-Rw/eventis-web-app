"use client";
import Link from "next/link";
import { useState } from "react";
import { Result } from "./ui";
import { Artwork, EmptyState } from "./presentation";
import { Icon } from "./icons";
import type { EventRow, List } from "./events";
import { getEventTiming } from "../lib/event-timing";

export function OrganiserEvents() {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [page, setPage] = useState(1);
  return (
    <div>
      <div className="section-toolbar">
        <label className="inline-search">
          <Icon name="search" size={17} />
          <span className="sr-only">Search your events</span>
          <input
            type="search"
            placeholder="Search your events"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <Link href="/business/create-event" className="web-cta">
          <Icon name="plus" size={16} />
          New event
        </Link>
      </div>
      <Result<List<EventRow>>
        path={
          "/events/me/events?limit=100&page=" +
          page +
          "&search=" +
          encodeURIComponent(query)
        }
      >
        {(r) => {
          const rows = r.items.map((event) => ({
            event,
            timing: getEventTiming({
              date: event.start_date,
              time: event.time,
              endDate: event.end_date,
              endTime: event.end_time,
            }),
          }));
          const bucket = (row: (typeof rows)[number]) =>
            row.event.status === "paused"
              ? "paused"
              : row.timing.kind === "ended"
                ? "past"
                : "active";
          const visible = rows.filter(
            (row) => filter === "all" || bucket(row) === filter,
          );
          return (
            <>
              <div
                className="segmented event-status-tabs"
                aria-label="Event status"
              >
                {["all", "active", "paused", "past"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {f[0].toUpperCase() + f.slice(1)}{" "}
                    <span>
                      {
                        rows.filter((row) => f === "all" || bucket(row) === f)
                          .length
                      }
                    </span>
                  </button>
                ))}
              </div>
              <div className="managed-event-grid">
                {visible.map(({ event: e, timing }) => (
                  <article className="managed-event" key={e.id}>
                    <Link href={"/event/" + e.id} className="managed-cover">
                      <Artwork src={e.cover_image} />
                      <span className="status-chip">
                        {e.status === "paused" ? "Paused" : timing.label}
                      </span>
                    </Link>
                    <div className="managed-copy">
                      <div className="post-kicker">
                        <span>{e.category}</span>
                        <span>
                          {e.is_paid
                            ? e.price_minor
                              ? e.currency +
                                " " +
                                Number(e.price_minor).toLocaleString()
                              : "Paid entry"
                            : "Free entry"}
                        </span>
                      </div>
                      <h3>
                        <Link href={"/event/" + e.id}>{e.title}</Link>
                      </h3>
                      <p className="event-meta">
                        <Icon name="pin" size={13} />
                        {e.location}
                      </p>
                      <div className="event-stat-row">
                        {[
                          ["Views", e.views_count],
                          ["Likes", e.interactions?.likeCount],
                          ["Comments", e.interactions?.commentCount],
                          ["Saved", e.saves_count],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <strong>{value ?? "—"}</strong>
                            <small>{label}</small>
                          </div>
                        ))}
                      </div>
                      <div className="managed-actions">
                        <Link
                          className="web-cta"
                          href={"/business/event/" + e.id}
                        >
                          Edit event
                        </Link>
                        <Link
                          className="web-button"
                          href={"/business/venue-builder/" + e.id}
                        >
                          2D/3D Venue
                        </Link>
                        <Link
                          className="web-button"
                          href={"/business/venue-dashboard/" + e.id}
                        >
                          Live Dashboard
                        </Link>
                        <Link className="web-button" href={"/event/" + e.id}>
                          View event <Icon name="arrow" size={14} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {!visible.length && (
                <EmptyState icon="calendar" title="No events match this view" />
              )}
              <div className="web-actions">
                {page > 1 && (
                  <button onClick={() => setPage(page - 1)}>Previous</button>
                )}
                {page * r.limit < r.total && (
                  <button onClick={() => setPage(page + 1)}>More events</button>
                )}
              </div>
            </>
          );
        }}
      </Result>
    </div>
  );
}
