"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "../presentation";
import {
  cancelTicketPass,
  formatRwf,
  getPassPdfDownloadUrl,
  getTicketPassById,
  listMyTicketPasses,
} from "./api";
import type { TicketPass } from "./types";

export function MyDigitalTickets({ passId }: { passId?: string }) {
  const [passes, setPasses] = useState<TicketPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (passId) {
        const single = await getTicketPassById(passId);
        setPasses([single]);
      } else {
        const list = await listMyTicketPasses();
        setPasses(list);
      }
    } catch (e) {
      setNotice((e as Error).message || "Could not load your tickets.");
    } finally {
      setLoading(false);
    }
  }, [passId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async (pass: TicketPass) => {
    if (!window.confirm(`Cancel ticket ${pass.ticket_code}? Its seat will be released back to the venue.`)) return;
    try {
      await cancelTicketPass(pass.id);
      setNotice(`Ticket ${pass.ticket_code} cancelled.`);
      void load();
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  if (loading) return <p style={{ color: "#94a3b8" }}>Loading your digital tickets…</p>;

  if (!passes.length) {
    return (
      <EmptyState icon="ticket" title="No digital tickets yet">
        <Link href="/">Discover upcoming events</Link>
      </EmptyState>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {notice && (
        <div role="status" style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(10, 132, 255,0.14)", color: "#64B5FF", fontSize: 13 }}>
          {notice}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 14 }}>
        {passes.map((pass) => (
          <article
            key={pass.id}
            style={{
              borderRadius: 16,
              padding: 16,
              background: "linear-gradient(155deg, rgba(10, 132, 255,0.12), rgba(16,19,29,0.96))",
              border: "1px solid rgba(10, 132, 255,0.3)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
              <strong style={{ color: "#0A84FF" }}>{pass.tier_name}</strong>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: 999,
                  fontWeight: 700,
                  background:
                    pass.status === "checked_in"
                      ? "rgba(56,189,248,0.2)"
                      : pass.status === "cancelled"
                        ? "rgba(239,68,68,0.2)"
                        : "rgba(34,197,94,0.2)",
                  color:
                    pass.status === "checked_in"
                      ? "#38bdf8"
                      : pass.status === "cancelled"
                        ? "#f87171"
                        : "#4ade80",
                }}
              >
                {pass.status.replace("_", " ").toUpperCase()}
              </span>
            </div>

            <h3 style={{ margin: 0, fontSize: 17 }}>
              <Link href={`/event/${pass.event_id}`}>{pass.event?.title || "Eventis Event"}</Link>
            </h3>
            {pass.event && (
              <div style={{ fontSize: 12.5, color: "#94a3b8" }}>
                {pass.event.start_date} · {pass.event.time} · {pass.event.location}
              </div>
            )}

            <div style={{ fontSize: 13, color: "#e2e8f0" }}>
              Attendee: <strong>{pass.attendee_name}</strong> · {formatRwf(pass.unit_price_minor, pass.currency)}
            </div>

            {/* Assigned Venue Section, Table & Seat */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12 }}>
              {pass.section_name && <span style={chip}>Section: {pass.section_name}</span>}
              {(pass.table_number || pass.table_label) && (
                <span style={chip}>Table: {pass.table_number || pass.table_label}</span>
              )}
              {pass.seat_label && <span style={chip}>Seat: {pass.seat_label}</span>}
              {pass.assigned_gate_label && <span style={chip}>Gate: {pass.assigned_gate_label}</span>}
            </div>

            <div
              style={{
                padding: "8px 10px",
                borderRadius: 10,
                background: "rgba(0,0,0,0.4)",
                fontFamily: "monospace",
                fontSize: 14,
                letterSpacing: 1.2,
                textAlign: "center",
                color: "#f8fafc",
              }}
            >
              {pass.ticket_code}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
              <a
                href={getPassPdfDownloadUrl(pass.id)}
                target="_blank"
                rel="noreferrer"
                className="web-cta"
                style={{ padding: "7px 12px", fontSize: 12 }}
              >
                Download QR PDF
              </a>
              {pass.status === "issued" && (
                <button
                  type="button"
                  className="web-button"
                  style={{ padding: "7px 12px", fontSize: 12, color: "#f87171" }}
                  onClick={() => void handleCancel(pass)}
                >
                  Cancel Ticket
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

const chip: React.CSSProperties = {
  padding: "3px 8px",
  borderRadius: 999,
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.14)",
  color: "#f8fafc",
  fontWeight: 600,
};
