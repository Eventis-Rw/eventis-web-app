"use client";

import jsQR from "jsqr";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  getScannerMe,
  getScannerToken,
  logoutScanner,
  ScannerApiError,
  verifyTicketScan,
  type ScannerGate,
  type ScannerStaffProfile,
  type ScannerVerifyResponse,
} from "../scanner-api";

function formatClock(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ScannerDashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<ScannerStaffProfile | null>(null);
  const [gatesByEvent, setGatesByEvent] = useState<Record<string, ScannerGate[]>>({});
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [selectedGateId, setSelectedGateId] = useState<string>("");
  const [scanMode, setScanMode] = useState<"check_in" | "check_out">("check_in");

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  // Manual code & Verification state
  const [manualCode, setManualCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [lastResult, setLastResult] = useState<ScannerVerifyResponse | null>(null);
  const [shiftCheckedIn, setShiftCheckedIn] = useState(0);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  // Load authenticated TICKET_SCANNER profile & assigned events ONLY
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!getScannerToken()) {
        router.replace("/scanner/login");
        return;
      }
      try {
        const me = await getScannerMe();
        if (!active) return;
        setStaff(me.staff);
        setGatesByEvent(me.gates_by_event ?? {});
        const firstEvent = me.staff.assigned_events[0];
        if (firstEvent) {
          setSelectedEventId(firstEvent.event_id);
          if (firstEvent.gate_id) setSelectedGateId(firstEvent.gate_id);
        }
      } catch {
        if (active) router.replace("/scanner/login");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      stopCamera();
    };
  }, [router, stopCamera]);

  const selectedAssignment = useMemo(
    () => staff?.assigned_events.find((e) => e.event_id === selectedEventId) ?? null,
    [staff, selectedEventId],
  );

  const eventGates = useMemo(
    () => (selectedEventId ? gatesByEvent[selectedEventId] ?? [] : []),
    [gatesByEvent, selectedEventId],
  );

  const activeGate = useMemo(
    () => eventGates.find((g) => g.id === selectedGateId) ?? null,
    [eventGates, selectedGateId],
  );

  const handleVerify = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned || !selectedEventId) return;

      const now = Date.now();
      if (
        lastScanRef.current.code === cleaned &&
        now - lastScanRef.current.at < 2_500
      ) {
        return;
      }
      lastScanRef.current = { code: cleaned, at: now };

      setVerifying(true);
      try {
        const res = await verifyTicketScan({
          eventId: selectedEventId,
          rawQrOrCode: cleaned,
          gateId: selectedGateId || null,
          mode: scanMode,
        });
        setLastResult(res);
        if (res.outcome === "checked_in" && !res.is_reentry) {
          setShiftCheckedIn((c) => c + 1);
        }
      } catch (err) {
        if (err instanceof ScannerApiError && err.status === 401) {
          await logoutScanner();
          router.replace("/scanner/login");
          return;
        }
        setLastResult({
          outcome: "not_found",
          verified: false,
          payment_verified: false,
          check_in_recorded: false,
          is_reentry: false,
          reason:
            err instanceof Error ? err.message : "Could not verify ticket.",
          event_title: selectedAssignment?.event_title ?? null,
          ticket: null,
          gate_name: activeGate?.name ?? null,
          previous_gate_name: null,
          previous_check_in_at: null,
          suggested_gates: [],
          ticket_code: cleaned,
        });
      } finally {
        setVerifying(false);
      }
    },
    [selectedEventId, selectedGateId, scanMode, router, selectedAssignment, activeGate],
  );

  const startCamera = useCallback(
    async (facing: "environment" | "user" = facingMode) => {
      stopCamera();
      setCameraError(null);

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera access is not supported in this browser. Use manual ticket code entry below.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);

        requestAnimationFrame(() => {
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          void video.play().catch(() => {});

          const scanFrame = () => {
            if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
            const v = videoRef.current;
            const c = canvasRef.current;
            if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
              c.width = v.videoWidth;
              c.height = v.videoHeight;
              const ctx = c.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, c.width, c.height);
                const imgData = ctx.getImageData(0, 0, c.width, c.height);
                const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                  inversionAttempts: "dontInvert",
                });
                if (decoded?.data) {
                  void handleVerify(decoded.data);
                }
              }
            }
            rafRef.current = requestAnimationFrame(scanFrame);
          };
          rafRef.current = requestAnimationFrame(scanFrame);
        });
      } catch (err) {
        setCameraError(
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access in your browser settings or use manual code entry."
            : "Could not start camera. Make sure you are on HTTPS or use manual code entry below.",
        );
      }
    },
    [facingMode, stopCamera, handleVerify],
  );

  const handleLogout = async () => {
    stopCamera();
    await logoutScanner();
    router.replace("/scanner/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080A] text-white flex items-center justify-center">
        <p className="text-sm text-white/60">Loading Eventis Ticket Scanner…</p>
      </div>
    );
  }

  if (!staff) return null;

  return (
    <div className="min-h-screen bg-[#08080A] text-white flex flex-col">
      {/* Top Scanner Bar */}
      <header className="border-b border-white/10 bg-[#111115] px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Image src="/media/eventis.png" alt="Eventis" width={30} height={30} />
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight truncate">
              Eventis Ticket Scanner
            </div>
            <div className="text-xs text-white/55 truncate">
              {staff.name} · {staff.email}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
            {shiftCheckedIn} Verified This Shift
          </span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="px-3.5 py-1.5 rounded-lg bg-red-500/15 border border-red-400/30 text-red-300 text-xs font-bold hover:bg-red-500/25 transition cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {staff.assigned_events.length === 0 ? (
          <div className="rounded-2xl bg-[#131317] border border-white/10 p-8 text-center">
            <h2 className="text-lg font-bold mb-2">No Events Assigned Yet</h2>
            <p className="text-sm text-white/60">
              Ask your event organizer to assign you to an event in Eventis Settings → Ticket Scanning Staff.
            </p>
          </div>
        ) : (
          <>
            {/* Event & Optional Gate Selection */}
            <section className="rounded-2xl bg-[#131317] border border-white/10 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="assigned-event"
                  className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                >
                  Assigned Event
                </label>
                <select
                  id="assigned-event"
                  value={selectedEventId}
                  onChange={(e) => {
                    setSelectedEventId(e.target.value);
                    setSelectedGateId("");
                    setLastResult(null);
                  }}
                  className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
                >
                  {staff.assigned_events.map((ev) => (
                    <option key={ev.event_id} value={ev.event_id}>
                      {ev.event_title} ({ev.event_start_date})
                    </option>
                  ))}
                </select>
              </div>

              {eventGates.length > 0 ? (
                <div>
                  <label
                    htmlFor="assigned-gate"
                    className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                  >
                    Entrance / Gate
                  </label>
                  <select
                    id="assigned-gate"
                    value={selectedGateId}
                    disabled={Boolean(selectedAssignment?.gate_id)}
                    onChange={(e) => {
                      setSelectedGateId(e.target.value);
                      setScanMode("check_in");
                    }}
                    className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3 text-sm text-white focus:outline-none focus:border-[#F5B82E] disabled:opacity-60"
                  >
                    <option value="">All Entrances</option>
                    {eventGates.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.code}){g.zone_label ? ` — ${g.zone_label}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col justify-center">
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/50">
                    Venue
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5 truncate">
                    {selectedAssignment?.event_location} · {selectedAssignment?.event_time}
                  </div>
                </div>
              )}
            </section>

            {/* Verification Result Banner */}
            {lastResult ? (
              <VerificationResultCard
                result={lastResult}
                onDismiss={() => setLastResult(null)}
              />
            ) : null}

            {/* Camera QR Scanner + Manual Code Entry */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Camera Panel */}
              <section className="rounded-2xl bg-[#131317] border border-white/10 p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white/80">
                    QR Camera Scanner
                  </h2>
                  {activeGate?.allow_reentry ? (
                    <div className="flex items-center gap-1 bg-[#1B1B22] p-1 rounded-lg text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setScanMode("check_in")}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          scanMode === "check_in"
                            ? "bg-emerald-400 text-[#081C15]"
                            : "text-white/60"
                        }`}
                      >
                        Entry
                      </button>
                      <button
                        type="button"
                        onClick={() => setScanMode("check_out")}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          scanMode === "check_out"
                            ? "bg-sky-400 text-[#0B1626]"
                            : "text-white/60"
                        }`}
                      >
                        Exit
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraActive ? (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-48 h-48 border-2 border-[#F5B82E] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]" />
                    </div>
                  ) : (
                    <div className="p-6 text-center space-y-3">
                      <p className="text-sm text-white/65">
                        Point your desktop or mobile camera at the attendee&apos;s Eventis QR ticket.
                      </p>
                      <button
                        type="button"
                        onClick={() => void startCamera(facingMode)}
                        className="px-5 py-2.5 rounded-xl bg-[#F5B82E] text-[#141108] font-bold text-sm hover:brightness-105 transition cursor-pointer"
                      >
                        Enable Camera Scanner
                      </button>
                    </div>
                  )}
                </div>

                {cameraError ? (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3 py-2">
                    {cameraError}
                  </p>
                ) : null}

                {cameraActive ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = facingMode === "environment" ? "user" : "environment";
                        setFacingMode(next);
                        void startCamera(next);
                      }}
                      className="flex-1 h-10 rounded-xl bg-[#1B1B22] border border-white/12 text-xs font-bold text-white hover:bg-white/10 transition cursor-pointer"
                    >
                      Switch Camera
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="flex-1 h-10 rounded-xl bg-red-500/15 border border-red-400/30 text-xs font-bold text-red-300 hover:bg-red-500/25 transition cursor-pointer"
                    >
                      Stop Camera
                    </button>
                  </div>
                ) : null}
              </section>

              {/* Manual Ticket Verification Panel */}
              <section className="rounded-2xl bg-[#131317] border border-white/10 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white/80">
                    Manual Ticket Code Verification
                  </h2>
                  <p className="text-xs text-white/55 leading-relaxed">
                    Enter the unique ticket code (e.g. <code className="text-[#F5B82E]">EVT-8K2M-Q9P1</code>) printed on the attendee&apos;s digital or PDF pass. Payment status is verified directly with Eventis servers.
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code = manualCode;
                      setManualCode("");
                      void handleVerify(code);
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                      placeholder="EVT-XXXX-XXXX"
                      className="w-full h-12 rounded-xl bg-[#1B1B22] border border-white/15 px-4 text-base font-mono font-bold tracking-wider text-[#F5B82E] placeholder:text-white/30 focus:outline-none focus:border-[#F5B82E]"
                    />
                    <button
                      type="submit"
                      disabled={verifying || !manualCode.trim()}
                      className="w-full h-11 rounded-xl bg-[#F5B82E] text-[#141108] font-bold text-sm hover:brightness-105 transition disabled:opacity-50 cursor-pointer"
                    >
                      {verifying ? "Verifying Ticket…" : "Verify & Check In Ticket"}
                    </button>
                  </form>
                </div>

                <div className="rounded-xl bg-[#1A1A20] border border-white/8 p-3.5 text-xs text-white/55 space-y-1">
                  <div className="font-bold text-white/80">Security Notice</div>
                  <p>
                    Only paid, valid, and unused tickets for the selected event are admitted. Pending, failed, refunded, cancelled, and duplicate tickets are automatically rejected.
                  </p>
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function VerificationResultCard({
  result,
  onDismiss,
}: {
  result: ScannerVerifyResponse;
  onDismiss: () => void;
}) {
  const isSuccess = result.outcome === "checked_in" || result.outcome === "checked_out";
  const isWarning =
    result.outcome === "wrong_gate" ||
    result.outcome === "pending_payment" ||
    result.outcome === "gate_paused" ||
    result.outcome === "not_checked_in";

  const tone = isSuccess
    ? {
        box: "bg-emerald-950/90 border-emerald-400",
        badge: "bg-emerald-400 text-[#081C15]",
        title:
          result.outcome === "checked_out"
            ? "CHECKED OUT FOR RE-ENTRY"
            : result.is_reentry
              ? "RE-ENTRY VERIFIED"
              : "TICKET VERIFIED — ADMIT GUEST",
      }
    : isWarning
      ? {
          box: "bg-amber-950/90 border-amber-400",
          badge: "bg-amber-400 text-[#141108]",
          title:
            result.outcome === "wrong_gate"
              ? "WRONG ENTRANCE — REDIRECT"
              : result.outcome === "pending_payment"
                ? "REJECTED — PAYMENT PENDING"
                : "ENTRANCE PAUSED",
        }
      : {
          box: "bg-red-950/90 border-red-400",
          badge: "bg-red-400 text-[#220606]",
          title:
            result.outcome === "already_checked_in"
              ? "REJECTED — ALREADY CHECKED IN"
              : result.outcome === "refunded"
                ? "REJECTED — TICKET REFUNDED"
                : result.outcome === "cancelled"
                  ? "REJECTED — TICKET CANCELLED"
                  : result.outcome === "failed_payment"
                    ? "REJECTED — PAYMENT FAILED"
                    : result.outcome === "wrong_event"
                      ? "REJECTED — WRONG EVENT"
                      : "REJECTED — INVALID TICKET",
        };

  return (
    <section className={`rounded-2xl border-2 p-5 ${tone.box}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <span
            className={`inline-block px-2.5 py-1 rounded-md text-xs font-extrabold tracking-wide ${tone.badge}`}
          >
            {tone.title}
          </span>
          {result.ticket?.attendee_name ? (
            <h3 className="text-xl font-extrabold text-white">
              {result.ticket.attendee_name}
            </h3>
          ) : null}
          <p className="text-sm text-white/90">{result.reason}</p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-1 rounded-lg bg-black/30 text-xs font-bold text-white/80 hover:bg-black/50 cursor-pointer"
        >
          Clear
        </button>
      </div>

      <div className="mt-4 pt-3 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {result.event_title ? (
          <div>
            <div className="text-white/55 uppercase font-semibold">Event</div>
            <div className="font-bold text-white mt-0.5">{result.event_title}</div>
          </div>
        ) : null}
        {result.ticket ? (
          <>
            <div>
              <div className="text-white/55 uppercase font-semibold">Ticket</div>
              <div className="font-bold text-white mt-0.5">
                {result.ticket.tier_name}
              </div>
            </div>
            {(result.ticket.section_name ||
              result.ticket.table_number ||
              result.ticket.table_label ||
              result.ticket.seat_label) ? (
              <div>
                <div className="text-white/55 uppercase font-semibold">
                  Assigned Seating
                </div>
                <div className="font-bold text-[#F5B82E] mt-0.5">
                  {[
                    result.ticket.section_name
                      ? `Sec ${result.ticket.section_name}`
                      : null,
                    result.ticket.table_number || result.ticket.table_label
                      ? `Table ${result.ticket.table_number || result.ticket.table_label}`
                      : null,
                    result.ticket.seat_label
                      ? `Seat ${result.ticket.seat_label}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            ) : null}
            <div>
              <div className="text-white/55 uppercase font-semibold">Code</div>
              <div className="font-mono font-bold text-white mt-0.5">
                {result.ticket.ticket_code}
              </div>
            </div>
          </>
        ) : null}
        <div>
          <div className="text-white/55 uppercase font-semibold">Payment</div>
          <div className="font-bold text-white mt-0.5">
            {result.payment_verified ? "Confirmed ✓" : "Not Paid / Invalid"}
          </div>
        </div>
      </div>

      {result.outcome === "already_checked_in" && result.previous_check_in_at ? (
        <div className="mt-3 rounded-xl bg-black/30 px-3.5 py-2 text-xs text-red-100 font-semibold">
          Previously checked in on {formatClock(result.previous_check_in_at)}
          {result.previous_gate_name ? ` at ${result.previous_gate_name}` : ""}
        </div>
      ) : null}

      {result.outcome === "wrong_gate" && result.suggested_gates.length > 0 ? (
        <div className="mt-3 rounded-xl bg-black/30 px-3.5 py-2 text-xs text-amber-100 font-semibold">
          Direct guest to:{" "}
          {result.suggested_gates
            .map((g) => (g.zone_label ? `${g.zone_label} (${g.name})` : g.name))
            .join(", ")}
        </div>
      ) : null}
    </section>
  );
}
