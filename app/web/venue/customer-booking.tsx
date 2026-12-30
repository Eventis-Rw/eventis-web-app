"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToken } from "../ui";
import type { EventRow } from "../events";
import {
  checkoutBooking,
  createTableHold,
  fetchEventTicketing,
  fetchVenueLayout,
  formatRwf,
  getPassPdfDownloadUrl,
  pollOrderStatus,
  releaseTableHold,
} from "./api";
import { computeChairPositions } from "./geometry";
import { useVenueRealtime } from "./realtime";
import { VenueStatusLegend } from "./status-legend";
import {
  AVAILABILITY_META,
  type EventTicketingConfig,
  type TicketHold,
  type TicketOrder,
  type TicketPass,
  type TicketTier,
  type VenueDimensions,
  type VenueLayout,
  type VenueLayoutItem,
  type VenueSeatNode,
} from "./types";
import { Venue3DViewer } from "./venue-3d-viewer";

export function CustomerVenueBooking({ event }: { event: EventRow }) {
  const token = useToken();
  const router = useRouter();
  const [config, setConfig] = useState<EventTicketingConfig | null>(null);
  const [layout, setLayout] = useState<VenueLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"map" | "list" | "3d">("map");
  const [zoom, setZoom] = useState(1);

  // Selection state
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Checkout state
  const [hold, setHold] = useState<TicketHold | null>(null);
  const [countdownSec, setCountdownSec] = useState(0);
  const [attendeeName, setAttendeeName] = useState("");
  const [deliveryEmail, setDeliveryEmail] = useState("");
  const [attendeePhone, setAttendeePhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"mtn_momo" | "airtel_money" | "free">("mtn_momo");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingOrder, setPendingOrder] = useState<TicketOrder | null>(null);
  const [confirmedPasses, setConfirmedPasses] = useState<TicketPass[]>([]);
  const [statusMessage, setStatusMessage] = useState("");

  const idempotencyRef = useRef<string>("");

  const loadData = useCallback(async () => {
    const [cfg, vl] = await Promise.all([
      fetchEventTicketing(event.id),
      fetchVenueLayout(event.id),
    ]);
    setConfig(cfg);
    setLayout(vl);
    if (!vl && cfg?.tiers?.[0] && !selectedTierId) {
      setSelectedTierId(cfg.tiers[0].id);
    }
    setLoading(false);
  }, [event.id, selectedTierId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = useVenueRealtime(event.id, () => {
    void loadData();
  });

  // Hold expiry timer
  useEffect(() => {
    if (!hold) {
      setCountdownSec(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(hold.expires_at).getTime() - Date.now()) / 1000));
      setCountdownSec(rem);
      if (rem === 0) {
        setHold(null);
        setStatusMessage("Your 10-minute reservation expired. Please reselect seats.");
        void loadData();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [hold, loadData]);

  // Poll pending mobile money payment
  useEffect(() => {
    if (!pendingOrder || pendingOrder.status !== "pending_payment") return;
    const timer = window.setInterval(async () => {
      try {
        const res = await pollOrderStatus(pendingOrder.id);
        setStatusMessage(res.message);
        if (res.order.status === "confirmed") {
          setPendingOrder(res.order);
          setConfirmedPasses(res.passes);
          setHold(null);
          void loadData();
        } else if (["failed", "expired", "cancelled"].includes(res.order.status)) {
          setPendingOrder(null);
          setHold(null);
          setErrorMsg(res.message || "Payment did not complete. Seats were released.");
          void loadData();
        }
      } catch {}
    }, 3500);
    return () => window.clearInterval(timer);
  }, [pendingOrder, loadData]);

  const selectedItem = useMemo(
    () => layout?.items.find((i) => i.id === selectedItemId) ?? null,
    [layout, selectedItemId],
  );

  const selectedTier = useMemo(
    () => config?.tiers.find((t) => t.id === selectedTierId) ?? null,
    [config, selectedTierId],
  );

  const dims: VenueDimensions = useMemo(() => {
    const raw = layout?.layout_meta?.dimensions as Partial<VenueDimensions> | undefined;
    return {
      width_meters: Number(raw?.width_meters || 30),
      depth_meters: Number(raw?.depth_meters || 24),
      ceiling_meters: Number(raw?.ceiling_meters || 6),
      grid_step: Number(raw?.grid_step || 2),
    };
  }, [layout]);

  const bookableItems = useMemo(
    () => (layout?.items ?? []).filter((i) => i.bookable),
    [layout],
  );

  const computedTotalMinor = useMemo(() => {
    if (selectedItem) {
      const unit = BigInt(selectedItem.price_minor || "0");
      if (selectedItem.book_mode === "table") return unit;
      const qty = selectedSeatIds.length > 0 ? selectedSeatIds.length : quantity;
      return unit * BigInt(Math.max(1, qty));
    }
    if (selectedTier) {
      return BigInt(selectedTier.price_minor || "0") * BigInt(Math.max(1, quantity));
    }
    return BigInt(event.is_paid ? event.price_minor || "0" : "0") * BigInt(Math.max(1, quantity));
  }, [selectedItem, selectedSeatIds.length, selectedTier, quantity, event.is_paid, event.price_minor]);

  const isFree = computedTotalMinor === BigInt(0);

  const selectVenueItem = (item: VenueLayoutItem) => {
    if (!item.bookable || item.is_blocked || item.is_sold_out) return;
    setErrorMsg("");
    setSelectedItemId(item.id);
    setSelectedTierId(null);
    setSelectedSeatIds([]);
    setQuantity(item.book_mode === "variable" ? Math.max(1, item.min_seats) : 1);
  };

  const toggleSeatNode = (seat: VenueSeatNode) => {
    if (seat.availability_status !== "available") return;
    setSelectedSeatIds((prev) =>
      prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev, seat.id],
    );
  };

  const handleLockReservation = async () => {
    if (!token) {
      router.push("/auth/login?next=" + encodeURIComponent("/booking/" + event.id));
      return;
    }
    setBusy(true);
    setErrorMsg("");
    try {
      const createdHold = await createTableHold(event.id, {
        ...(selectedItem ? { table_id: selectedItem.id } : {}),
        ...(!selectedItem && selectedTier ? { tier_id: selectedTier.id } : {}),
        ...(selectedSeatIds.length > 0 ? { seat_ids: selectedSeatIds } : {}),
        quantity: selectedSeatIds.length > 0 ? selectedSeatIds.length : quantity,
      });
      setHold(createdHold);
      idempotencyRef.current = `web-${event.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      setStatusMessage("Seats reserved for 10 minutes. Complete payment below to lock in your tickets.");
    } catch (e) {
      setErrorMsg((e as Error).message || "Those seats are no longer available.");
      void loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseHold = async () => {
    if (!hold) return;
    try {
      await releaseTableHold(hold.id);
    } catch {}
    setHold(null);
    setStatusMessage("");
    void loadData();
  };

  const handleCompleteCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      router.push("/auth/login?next=" + encodeURIComponent("/booking/" + event.id));
      return;
    }
    if (!isFree && !attendeePhone.trim()) {
      setErrorMsg("Enter your MTN MoMo or Airtel Money phone number.");
      return;
    }
    setBusy(true);
    setErrorMsg("");
    try {
      const seatLabels =
        selectedItem?.seat_nodes
          ?.filter((s) => selectedSeatIds.includes(s.id))
          .map((s) => s.label) ?? [];

      const res = await checkoutBooking({
        event_id: event.id,
        ...(selectedItem ? { table_id: selectedItem.id, section_name: selectedItem.section_name ?? undefined } : {}),
        ...(selectedTier ? { tier_id: selectedTier.id } : selectedItem?.tier_id ? { tier_id: selectedItem.tier_id } : {}),
        ...(selectedSeatIds.length > 0 ? { seat_ids: selectedSeatIds, seat_labels: seatLabels } : {}),
        ...(hold ? { hold_id: hold.id } : {}),
        quantity: selectedSeatIds.length > 0 ? selectedSeatIds.length : quantity,
        attendee_name: attendeeName.trim() || undefined,
        delivery_email: deliveryEmail.trim() || undefined,
        attendee_phone: attendeePhone.trim() || undefined,
        payment_method: isFree ? "free" : paymentMethod,
        idempotency_key:
          idempotencyRef.current ||
          `web-${event.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setStatusMessage(res.message);
      if (res.order.status === "confirmed") {
        setConfirmedPasses(res.passes);
        setPendingOrder(res.order);
        setHold(null);
        void loadData();
      } else {
        setPendingOrder(res.order);
      }
    } catch (err) {
      setErrorMsg((err as Error).message || "Checkout failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p style={{ color: "#94a3b8" }}>Loading live venue map and ticket categories…</p>;
  }

  // Confirmed Digital Tickets View
  if (confirmedPasses.length > 0) {
    return (
      <section className="web-panel" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span style={{ color: "#22c55e", fontWeight: 700, fontSize: 13 }}>✓ BOOKING CONFIRMED</span>
            <h2 style={{ margin: "4px 0 0" }}>Your Digital Tickets ({confirmedPasses.length})</h2>
          </div>
          <Link href="/tickets" className="web-cta">
            View All My Tickets →
          </Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
          {confirmedPasses.map((pass) => (
            <article
              key={pass.id}
              style={{
                padding: 16,
                borderRadius: 16,
                background: "linear-gradient(145deg, rgba(10, 132, 255,0.14), rgba(15,18,28,0.96))",
                border: "1px solid rgba(10, 132, 255,0.35)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <strong style={{ color: "#0A84FF" }}>{pass.tier_name}</strong>
                <span style={{ color: "#22c55e", fontWeight: 700 }}>{(pass.payment_status || "paid").toUpperCase()}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{event.title}</div>
              <div style={{ fontSize: 13, color: "#cbd5e1" }}>Attendee: <strong>{pass.attendee_name}</strong></div>
              {(pass.section_name || pass.table_label || pass.seat_label) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12 }}>
                  {pass.section_name && <span style={seatChip}>Section: {pass.section_name}</span>}
                  {(pass.table_number || pass.table_label) && (
                    <span style={seatChip}>Table: {pass.table_number || pass.table_label}</span>
                  )}
                  {pass.seat_label && <span style={seatChip}>Seat: {pass.seat_label}</span>}
                </div>
              )}
              <div style={{ fontFamily: "monospace", fontSize: 14, letterSpacing: 1, color: "#f8fafc", padding: "6px 10px", background: "rgba(0,0,0,0.35)", borderRadius: 8 }}>
                {pass.ticket_code}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <a href={getPassPdfDownloadUrl(pass.id)} target="_blank" rel="noreferrer" className="web-cta" style={{ padding: "7px 12px", fontSize: 12 }}>
                  Download PDF Pass
                </a>
                <Link href={`/ticket/${pass.id}`} className="web-button" style={{ padding: "7px 12px", fontSize: 12 }}>
                  Open Pass
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(300px, 1fr)", gap: 16, alignItems: "start" }}>
      {/* LEFT: Venue Interactive Map / List / 3D OR Standard Tiers */}
      <section className="web-panel" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>{event.title}</h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "#94a3b8" }}>
              {event.location} · {event.start_date?.slice(0, 10)} {event.time?.slice(0, 5)} ·{" "}
              <span style={{ color: connected ? "#22c55e" : "#94a3b8" }}>
                {connected ? "● Live updates" : "Auto-sync active"}
              </span>
            </p>
          </div>
          {layout && (
            <div style={{ display: "inline-flex", borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)", overflow: "hidden" }}>
              {(
                [
                  ["map", "Interactive Map"],
                  ["list", "List View"],
                  ["3d", "3D View"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  style={{
                    padding: "6px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    border: 0,
                    cursor: "pointer",
                    background: viewMode === m ? "#0A84FF" : "transparent",
                    color: viewMode === m ? "#111" : "#cbd5e1",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Venue Map */}
        {layout && viewMode === "map" && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <VenueStatusLegend
                statuses={["available", "selected", "temporarily_reserved", "payment_pending", "sold", "blocked"]}
                compact
              />
              <div style={{ display: "flex", gap: 4 }}>
                <button type="button" className="web-button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}>−</button>
                <button type="button" className="web-button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}>+</button>
              </div>
            </div>

            <div style={{ overflow: "auto", borderRadius: 14, background: "#0b0f1a", border: "1px solid rgba(255,255,255,0.1)", padding: 10 }}>
              <div style={{ width: `${Math.round(100 * zoom)}%`, minWidth: "100%" }}>
                <svg
                  viewBox="0 0 100 100"
                  style={{ width: "100%", aspectRatio: String(layout.aspect_ratio || 1.25), display: "block" }}
                >
                  {layout.items.map((it) => {
                    const isSel = selectedItemId === it.id;
                    const effStatus = isSel ? "selected" : it.availability_status;
                    const meta = AVAILABILITY_META[effStatus];
                    const color = it.bookable
                      ? meta.color
                      : it.kind === "stage" || it.kind === "dj_booth"
                        ? "#d97706"
                        : "#475569";
                    const chairs = computeChairPositions(it);

                    return (
                      <g key={it.id}>
                        {chairs.map((ch) => (
                          <circle key={ch.seatNumber} cx={ch.x} cy={ch.y} r={0.85} fill={color} opacity={0.75} />
                        ))}
                        <g
                          transform={`translate(${it.x}, ${it.y}) rotate(${it.rotation})`}
                          style={{ cursor: it.bookable && !it.is_sold_out && !it.is_blocked ? "pointer" : "default" }}
                          onClick={() => selectVenueItem(it)}
                        >
                          {it.shape === "round" || it.kind === "round_table" ? (
                            <ellipse
                              cx={0}
                              cy={0}
                              rx={it.width / 2}
                              ry={it.height / 2}
                              fill={`${color}30`}
                              stroke={color}
                              strokeWidth={isSel ? 0.9 : 0.45}
                            />
                          ) : (
                            <rect
                              x={-it.width / 2}
                              y={-it.height / 2}
                              width={it.width}
                              height={it.height}
                              rx={1.2}
                              fill={`${color}30`}
                              stroke={color}
                              strokeWidth={isSel ? 0.9 : 0.45}
                            />
                          )}
                          <text x={0} y={-0.3} textAnchor="middle" fill="#f8fafc" fontSize={1.7} fontWeight={700}>
                            {it.bookable ? `${meta.symbol} ${it.object_code || it.label}` : it.label}
                          </text>
                          {it.bookable && (
                            <text x={0} y={2.1} textAnchor="middle" fill="#cbd5e1" fontSize={1.25}>
                              {it.available_seats}/{it.seats} · {formatRwf(it.price_minor, it.currency)}
                            </text>
                          )}
                        </g>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </>
        )}

        {/* Accessible List-Based Alternative */}
        {layout && viewMode === "list" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <VenueStatusLegend
              statuses={["available", "selected", "temporarily_reserved", "payment_pending", "sold", "blocked"]}
              compact
            />
            {bookableItems.map((it) => {
              const isSel = selectedItemId === it.id;
              const meta = AVAILABILITY_META[isSel ? "selected" : it.availability_status];
              const selectable = !it.is_sold_out && !it.is_blocked;
              return (
                <button
                  key={it.id}
                  type="button"
                  disabled={!selectable}
                  onClick={() => selectVenueItem(it)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: `1px solid ${isSel ? "#0A84FF" : "rgba(255,255,255,0.12)"}`,
                    background: isSel ? "rgba(10, 132, 255,0.12)" : "rgba(255,255,255,0.03)",
                    color: "#f8fafc",
                    textAlign: "left",
                    cursor: selectable ? "pointer" : "not-allowed",
                    opacity: selectable ? 1 : 0.6,
                  }}
                >
                  <div>
                    <strong>{it.label}</strong>
                    {it.section_name && <span style={{ marginLeft: 8, fontSize: 12, color: "#94a3b8" }}>{it.section_name}</span>}
                    <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                      {it.available_seats} of {it.seats} seats available · {it.book_mode === "table" ? "Whole Table" : it.book_mode === "variable" ? `Min ${it.min_seats} guests` : "Per Seat"}
                      {it.perk ? ` · ${it.perk}` : ""}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 700, color: "#0A84FF" }}>{formatRwf(it.price_minor, it.currency)}</div>
                    <span style={{ fontSize: 11, color: meta.color, fontWeight: 700 }}>
                      {meta.symbol} {meta.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* 3D Venue Preview */}
        {layout && viewMode === "3d" && (
          <Venue3DViewer
            items={layout.items}
            dims={dims}
            selectedIds={selectedItemId ? [selectedItemId] : []}
            height={460}
            onSelectItem={(id) => {
              const found = layout.items.find((i) => i.id === id);
              if (found) selectVenueItem(found);
            }}
          />
        )}

        {/* Individual Seat Picker for Seat-Mode Tables/Rows */}
        {selectedItem && selectedItem.book_mode === "seat" && selectedItem.seat_nodes && selectedItem.seat_nodes.length > 0 && (
          <div style={{ padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}>
            <strong style={{ fontSize: 13 }}>Choose Individual Seats in {selectedItem.label}</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {selectedItem.seat_nodes.map((seat) => {
                const picked = selectedSeatIds.includes(seat.id);
                const meta = AVAILABILITY_META[picked ? "selected" : seat.availability_status];
                const canPick = seat.availability_status === "available";
                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={!canPick}
                    onClick={() => toggleSeatNode(seat)}
                    style={{
                      padding: "6px 10px",
                      borderRadius: 8,
                      border: `1px solid ${meta.color}`,
                      background: meta.bg,
                      color: "#f8fafc",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: canPick ? "pointer" : "not-allowed",
                      opacity: canPick || picked ? 1 : 0.45,
                    }}
                  >
                    {meta.symbol} {seat.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Standard / Mixed Ticket Categories */}
        {config && config.tiers.length > 0 && (!layout || config.seating_mode === "mixed" || config.seating_mode === "standard") && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ margin: "6px 0 0", fontSize: 15 }}>
              {layout ? "General Admission & Ticket Categories" : "Select Ticket Category"}
            </h3>
            {config.tiers
              .filter((t) => t.is_active)
              .map((tier: TicketTier) => {
                const isSel = selectedTierId === tier.id && !selectedItemId;
                const soldOut = tier.available_count !== null && tier.available_count !== undefined && tier.available_count <= 0;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      setSelectedTierId(tier.id);
                      setSelectedItemId(null);
                      setSelectedSeatIds([]);
                      setQuantity(1);
                    }}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: `1px solid ${isSel ? "#0A84FF" : "rgba(255,255,255,0.12)"}`,
                      background: isSel ? "rgba(10, 132, 255,0.12)" : "rgba(255,255,255,0.03)",
                      color: "#f8fafc",
                      textAlign: "left",
                      cursor: soldOut ? "not-allowed" : "pointer",
                      opacity: soldOut ? 0.5 : 1,
                    }}
                  >
                    <div>
                      <strong>{tier.name}</strong>
                      <span style={{ marginLeft: 8, fontSize: 11, padding: "2px 7px", borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        {tier.category.replace("_", " ").toUpperCase()}
                      </span>
                      {tier.description && <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{tier.description}</div>}
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong style={{ color: "#0A84FF" }}>{formatRwf(tier.price_minor, tier.currency)}</strong>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {soldOut ? "Sold out" : tier.available_count != null ? `${tier.available_count} left` : "Available"}
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </section>

      {/* RIGHT: Order Summary, Atomic 10-Min Hold & Eventis Checkout */}
      <aside className="web-panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 style={{ margin: 0 }}>Booking Summary</h3>

        {!selectedItem && !selectedTier ? (
          <p style={{ fontSize: 13, color: "#94a3b8" }}>
            Select a table, seat, or ticket category on the left to begin checkout.
          </p>
        ) : (
          <form onSubmit={(e) => void handleCompleteCheckout(e)} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.04)", fontSize: 13 }}>
              <div>
                <strong>{selectedItem ? selectedItem.label : selectedTier?.name}</strong>
              </div>
              {selectedItem?.section_name && <div style={{ color: "#94a3b8" }}>Section: {selectedItem.section_name}</div>}
              {selectedSeatIds.length > 0 && (
                <div style={{ color: "#0A84FF" }}>{selectedSeatIds.length} individual seat(s) selected</div>
              )}
              <div style={{ marginTop: 8, fontSize: 18, fontWeight: 800, color: "#0A84FF" }}>
                Total: {formatRwf(computedTotalMinor.toString(10), selectedItem?.currency || selectedTier?.currency || "RWF")}
              </div>
            </div>

            {selectedSeatIds.length === 0 && (
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                {selectedItem?.book_mode === "table"
                  ? `Guests at Table (up to ${selectedItem.seats})`
                  : selectedItem?.book_mode === "variable"
                    ? `Guest Count (${selectedItem.min_seats}–${selectedItem.seats})`
                    : "Quantity"}
                <input
                  type="number"
                  min={selectedItem?.book_mode === "variable" ? selectedItem.min_seats : 1}
                  max={selectedItem ? selectedItem.seats : selectedTier?.per_order_max || 10}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  style={fieldStyle}
                />
              </label>
            )}

            {/* Atomic 10-minute hold bar */}
            {!isFree && (
              hold ? (
                <div style={{ padding: 10, borderRadius: 10, background: "rgba(56,189,248,0.14)", border: "1px solid rgba(56,189,248,0.4)", fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>
                    ◷ Reserved for <strong>{Math.floor(countdownSec / 60)}:{String(countdownSec % 60).padStart(2, "0")}</strong>
                  </span>
                  <button type="button" className="web-button" style={{ padding: "4px 8px", fontSize: 11 }} onClick={() => void handleReleaseHold()}>
                    Release
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="web-button"
                  disabled={busy}
                  onClick={() => void handleLockReservation()}
                >
                  Lock Seats for 10 Minutes
                </button>
              )
            )}

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              Attendee Full Name
              <input
                style={fieldStyle}
                placeholder="Your full name"
                value={attendeeName}
                onChange={(e) => setAttendeeName(e.target.value)}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              Ticket Delivery Email
              <input
                type="email"
                style={fieldStyle}
                placeholder="you@example.com"
                value={deliveryEmail}
                onChange={(e) => setDeliveryEmail(e.target.value)}
              />
            </label>

            {!isFree && (
              <>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  Payment Method (Eventis Payments)
                  <select
                    style={fieldStyle}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as "mtn_momo" | "airtel_money")}
                  >
                    <option value="mtn_momo">MTN Mobile Money (MoMo)</option>
                    <option value="airtel_money">Airtel Money</option>
                  </select>
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  Mobile Money Phone Number
                  <input
                    required
                    style={fieldStyle}
                    placeholder="078XXXXXXX"
                    value={attendeePhone}
                    onChange={(e) => setAttendeePhone(e.target.value)}
                  />
                </label>
              </>
            )}

            {errorMsg && (
              <div role="alert" style={{ padding: 10, borderRadius: 10, background: "rgba(239,68,68,0.16)", color: "#fca5a5", fontSize: 12.5 }}>
                {errorMsg}
              </div>
            )}
            {statusMessage && (
              <div role="status" style={{ padding: 10, borderRadius: 10, background: "rgba(10, 132, 255,0.14)", color: "#fde68a", fontSize: 12.5 }}>
                {statusMessage}
              </div>
            )}

            {pendingOrder && pendingOrder.status === "pending_payment" ? (
              <div style={{ padding: 12, borderRadius: 12, background: "rgba(251,146,60,0.16)", border: "1px solid rgba(251,146,60,0.4)", fontSize: 13 }}>
                <strong>Waiting for Mobile Money confirmation…</strong>
                <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                  Order {pendingOrder.order_code} · Approve the USSD prompt on your phone. Your digital tickets will issue automatically once payment is verified.
                </div>
              </div>
            ) : (
              <button type="submit" disabled={busy} className="web-cta">
                {busy
                  ? "Processing…"
                  : isFree
                    ? "Confirm Free RSVP"
                    : `Pay ${formatRwf(computedTotalMinor.toString(10))}`}
              </button>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}

const fieldStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.14)",
  color: "#f8fafc",
  borderRadius: 10,
  padding: "8px 10px",
  fontSize: 13,
};

const seatChip: React.CSSProperties = {
  padding: "3px 8px",
  borderRadius: 999,
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.14)",
  color: "#f8fafc",
  fontWeight: 600,
};
