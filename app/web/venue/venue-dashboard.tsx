"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchVenueDashboard,
  fetchVenueLayout,
  formatRwf,
  refundVenueOrder,
  toggleVenueItemBlock,
} from "./api";
import { useVenueRealtime } from "./realtime";
import { VenueStatusLegend } from "./status-legend";
import {
  AVAILABILITY_META,
  TICKET_CATEGORY_OPTIONS,
  type VenueDashboardStats,
  type VenueLayout,
  type VenueLayoutItem,
} from "./types";

export function OrganiserVenueDashboard({ eventId }: { eventId: string }) {
  const [stats, setStats] = useState<VenueDashboardStats | null>(null);
  const [layout, setLayout] = useState<VenueLayout | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [d, l] = await Promise.all([
        fetchVenueDashboard(eventId, {
          category: categoryFilter || undefined,
          section: sectionFilter || undefined,
          booking_status: bookingStatusFilter || undefined,
          payment_status: paymentStatusFilter || undefined,
        }),
        fetchVenueLayout(eventId),
      ]);
      setStats(d);
      setLayout(l);
    } catch (e) {
      setNotice((e as Error).message || "Failed to load live venue dashboard.");
    } finally {
      setLoading(false);
    }
  }, [eventId, categoryFilter, sectionFilter, bookingStatusFilter, paymentStatusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const { connected } = useVenueRealtime(eventId, () => {
    void load();
  });

  const selectedItem: VenueLayoutItem | null = useMemo(
    () => layout?.items.find((i) => i.id === selectedItemId) ?? null,
    [layout, selectedItemId],
  );

  const selectedItemBookings = useMemo(
    () => (selectedItemId ? (stats?.bookings ?? []).filter((b) => b.table_id === selectedItemId) : []),
    [stats, selectedItemId],
  );

  const sections = useMemo(
    () => Array.from(new Set((stats?.sales_by_section ?? []).map((s) => s.section_name))),
    [stats],
  );

  const handleToggleBlock = async (item: VenueLayoutItem) => {
    try {
      await toggleVenueItemBlock(eventId, item.id, {
        is_blocked: !item.is_blocked,
        reason: item.is_blocked ? "Unblocked by organizer" : "Blocked by organizer",
      });
      setNotice(`${item.label} ${item.is_blocked ? "unblocked" : "blocked"}.`);
      void load();
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const handleRefund = async (orderId: string, orderCode: string) => {
    const reason = window.prompt(`Refund order ${orderCode}? Enter refund reason:`, "Organizer approved refund");
    if (!reason) return;
    try {
      await refundVenueOrder(eventId, orderId, reason);
      setNotice(`Order ${orderCode} refunded and seats restored.`);
      void load();
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  if (loading && !stats) {
    return <p style={{ color: "#94a3b8" }}>Loading live venue dashboard…</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>Live Venue & Booking Dashboard</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#94a3b8" }}>
            <span style={{ color: connected ? "#22c55e" : "#94a3b8" }}>
              {connected ? "● Live Socket.IO connected" : "Auto-refreshing every 15s"}
            </span>{" "}
            · Click any booked table on the map to inspect customer details & payment status.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href={`/business/venue-builder/${eventId}`} className="web-button">
            Edit 2D/3D Layout
          </Link>
          <Link href={`/event/${eventId}`} className="web-cta">
            View Event Page →
          </Link>
        </div>
      </div>

      {notice && (
        <div role="status" style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(10, 132, 255,0.14)", color: "#64B5FF", fontSize: 13 }}>
          {notice}
        </div>
      )}

      {/* KPI Summary Grid */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
          {[
            ["Total Capacity", String(stats.total_capacity), "#f8fafc"],
            ["Available Seats", String(stats.available_seats), "#22c55e"],
            ["Sold Seats", `${stats.sold_seats} (${stats.sold_tables}/${stats.total_tables} tbl)`, "#0A84FF"],
            ["Pending Payments", String(stats.pending_payments_count), "#fb923c"],
            ["Cancelled", String(stats.cancelled_bookings_count), "#94a3b8"],
            ["Refunded", String(stats.refunded_bookings_count), "#a855f7"],
            ["Checked-In", String(stats.checked_in_count), "#38bdf8"],
            ["Paid Revenue", formatRwf(stats.total_revenue_minor, stats.currency), "#4ade80"],
          ].map(([label, val, color]) => (
            <div
              key={label}
              style={{
                padding: 12,
                borderRadius: 12,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.09)",
              }}
            >
              <div style={{ fontSize: 11.5, color: "#94a3b8" }}>{label}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color, marginTop: 4 }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Organizer Map + Click-to-Inspect Booking Panel */}
      {layout && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(260px, 1fr)", gap: 14, alignItems: "start" }}>
          <div style={{ padding: 12, borderRadius: 14, background: "#0b0f1a", border: "1px solid rgba(255,255,255,0.1)" }}>
            <div style={{ marginBottom: 8 }}>
              <VenueStatusLegend compact />
            </div>
            <svg viewBox="0 0 100 100" style={{ width: "100%", aspectRatio: String(layout.aspect_ratio || 1.25), display: "block" }}>
              {layout.items.map((it) => {
                const isSel = selectedItemId === it.id;
                const meta = AVAILABILITY_META[isSel ? "selected" : it.availability_status];
                const color = it.bookable ? meta.color : "#475569";
                return (
                  <g
                    key={it.id}
                    transform={`translate(${it.x}, ${it.y}) rotate(${it.rotation})`}
                    style={{ cursor: it.bookable ? "pointer" : "default" }}
                    onClick={() => it.bookable && setSelectedItemId(it.id)}
                  >
                    {it.shape === "round" || it.kind === "round_table" ? (
                      <ellipse cx={0} cy={0} rx={it.width / 2} ry={it.height / 2} fill={`${color}34`} stroke={color} strokeWidth={isSel ? 0.9 : 0.45} />
                    ) : (
                      <rect x={-it.width / 2} y={-it.height / 2} width={it.width} height={it.height} rx={1} fill={`${color}34`} stroke={color} strokeWidth={isSel ? 0.9 : 0.45} />
                    )}
                    <text x={0} y={0} textAnchor="middle" fill="#f8fafc" fontSize={1.65} fontWeight={700}>
                      {it.object_code || it.label}
                    </text>
                    {it.bookable && (
                      <text x={0} y={2.2} textAnchor="middle" fill="#cbd5e1" fontSize={1.2}>
                        {it.sold_seats}/{it.seats} sold
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Organizer Booking Inspector (Authorized Organizer View ONLY) */}
          <aside style={{ padding: 14, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>Booking Inspector</h3>
            {selectedItem ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <strong>{selectedItem.label}</strong>
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>
                      {selectedItem.section_name || "General"} · {selectedItem.sold_seats}/{selectedItem.seats} sold
                    </div>
                  </div>
                  <button
                    type="button"
                    className="web-button"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() => void handleToggleBlock(selectedItem)}
                  >
                    {selectedItem.is_blocked ? "Unblock" : "Block"}
                  </button>
                </div>

                {selectedItemBookings.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: "#94a3b8" }}>No bookings yet for this table/section.</p>
                ) : (
                  selectedItemBookings.map((b) => (
                    <div
                      key={b.order_id}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        fontSize: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <strong>{b.customer_name}</strong>
                        <span style={{ color: "#0A84FF", fontWeight: 700 }}>{b.order_code}</span>
                      </div>
                      <div style={{ color: "#94a3b8" }}>
                        {b.customer_email || "No email"} · {b.customer_phone || "No phone"}
                      </div>
                      <div>
                        {b.tier_name} · {b.quantity} seat(s) · <strong>{formatRwf(b.total_price_minor, b.currency)}</strong>
                      </div>
                      <div style={{ color: "#cbd5e1" }}>
                        Status: <strong>{b.status.toUpperCase()}</strong> · Checked-in: {b.checked_in_count}/{b.quantity}
                      </div>
                      {b.status === "confirmed" && (
                        <button
                          type="button"
                          className="web-button"
                          style={{ alignSelf: "flex-start", padding: "4px 8px", fontSize: 11.5, color: "#c084fc", marginTop: 4 }}
                          onClick={() => void handleRefund(b.order_id, b.order_code)}
                        >
                          Refund & Restore Seats
                        </button>
                      )}
                    </div>
                  ))
                )}
              </>
            ) : (
              <p style={{ fontSize: 12.5, color: "#94a3b8" }}>
                Click any bookable table, booth, or section on the live map to view customer info, payment status, or block/refund.
              </p>
            )}
          </aside>
        </div>
      )}

      {/* Revenue by Category & Sales by Section */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
          <div style={cardBox}>
            <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Revenue by Ticket Category</h3>
            {stats.revenue_by_category.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "#94a3b8" }}>No paid category sales yet.</p>
            ) : (
              stats.revenue_by_category.map((c, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 13 }}>
                  <span>
                    <strong>{c.tier_name}</strong> <small style={{ color: "#94a3b8" }}>({c.category})</small>
                  </span>
                  <span>
                    {c.tickets_sold} sold · <strong style={{ color: "#4ade80" }}>{formatRwf(c.revenue_minor, stats.currency)}</strong>
                  </span>
                </div>
              ))
            )}
          </div>

          <div style={cardBox}>
            <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Sales by Venue Section</h3>
            {stats.sales_by_section.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "#94a3b8" }}>No venue sections configured.</p>
            ) : (
              stats.sales_by_section.map((s) => (
                <div key={s.section_name} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 13 }}>
                  <span>
                    <strong>{s.section_name}</strong> ({s.sold_seats}/{s.total_seats})
                  </span>
                  <strong style={{ color: "#0A84FF" }}>{formatRwf(s.revenue_minor, stats.currency)}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Filterable Bookings Table */}
      {stats && (
        <div style={cardBox}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>All Venue Bookings ({stats.bookings.length})</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <select style={filterSel} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All Categories</option>
                {TICKET_CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <select style={filterSel} value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
                <option value="">All Sections</option>
                {sections.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select style={filterSel} value={bookingStatusFilter} onChange={(e) => setBookingStatusFilter(e.target.value)}>
                <option value="">All Booking Status</option>
                <option value="confirmed">Confirmed</option>
                <option value="pending_payment">Pending Payment</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
                <option value="expired">Expired</option>
              </select>
              <select style={filterSel} value={paymentStatusFilter} onChange={(e) => setPaymentStatusFilter(e.target.value)}>
                <option value="">All Payment Status</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#94a3b8", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  <th style={{ padding: "8px 6px" }}>Ref</th>
                  <th style={{ padding: "8px 6px" }}>Customer</th>
                  <th style={{ padding: "8px 6px" }}>Section / Table / Seat</th>
                  <th style={{ padding: "8px 6px" }}>Category</th>
                  <th style={{ padding: "8px 6px" }}>Amount</th>
                  <th style={{ padding: "8px 6px" }}>Status</th>
                  <th style={{ padding: "8px 6px" }}>Check-In</th>
                  <th style={{ padding: "8px 6px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.bookings.map((b) => (
                  <tr key={b.order_id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                    <td style={{ padding: "8px 6px", fontFamily: "monospace", color: "#0A84FF" }}>{b.order_code}</td>
                    <td style={{ padding: "8px 6px" }}>
                      <div><strong>{b.customer_name}</strong></div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>{b.customer_email || b.customer_phone || "—"}</div>
                    </td>
                    <td style={{ padding: "8px 6px" }}>
                      {[b.section_name, b.table_label, b.seat_labels.join(", ")].filter(Boolean).join(" · ") || "General"}
                    </td>
                    <td style={{ padding: "8px 6px" }}>{b.tier_name}</td>
                    <td style={{ padding: "8px 6px" }}>{formatRwf(b.total_price_minor, b.currency)}</td>
                    <td style={{ padding: "8px 6px", fontWeight: 700 }}>{b.status.toUpperCase()}</td>
                    <td style={{ padding: "8px 6px" }}>{b.checked_in_count}/{b.quantity}</td>
                    <td style={{ padding: "8px 6px" }}>
                      {b.status === "confirmed" && (
                        <button
                          type="button"
                          className="web-button"
                          style={{ padding: "4px 8px", fontSize: 11, color: "#c084fc" }}
                          onClick={() => void handleRefund(b.order_id, b.order_code)}
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const cardBox: React.CSSProperties = {
  padding: 14,
  borderRadius: 14,
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.09)",
};

const filterSel: React.CSSProperties = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.14)",
  color: "#f8fafc",
  borderRadius: 8,
  padding: "5px 8px",
  fontSize: 12,
};
