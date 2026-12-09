"use client";
import Link from "next/link";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { api } from "./api";
import { ActionForm, Member, Result, useToken } from "./ui";
import type { EventRow, List } from "./events";

export function OrganiserProfile({ id }: { id: string }) {
  const token = useToken();
  return (
    <div className="web-sequence">
      <PageIntro title="Organiser profile" art="stage" />
      <Result<{
        name: string;
        description: string;
        location: string;
        activities: string;
      }>
        path={"/organisations/" + id}
      >
        {(o) => (
          <section className="web-panel">
            <div className="org-identity">
              <span className="identity-monogram">{o.name[0]}</span>
              <div>
                <h2>{o.name}</h2>
                <p className="event-meta">
                  <Icon name="pin" size={15} />
                  {o.location}
                </p>
              </div>
            </div>
            <p>{o.description}</p>
            <p>{o.activities}</p>
            {token && (
              <ActionForm
                label="Save organiser"
                success="Organiser saved."
                submit={() => api("/organisations/" + id + "/save", "POST")}
              />
            )}
          </section>
        )}
      </Result>
    </div>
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
