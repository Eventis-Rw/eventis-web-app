"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { accessToken } from "../api";

export interface VenueRealtimeEvent {
  event_id: string;
  reason: string;
  venue_item_id: string | null;
  seat_ids: string[];
  tier_id: string | null;
  version: number | null;
  status: string | null;
  timestamp: string;
}

function getSocketOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_EVENTIS_API_URL || "http://139.84.244.29:3000"
  ).replace(/\/$/, "");
}

/**
 * Subscribes to live availability updates for an event via Socket.IO `/venue`
 * namespace with automatic polling fallback when browser Mixed Content or
 * offline proxies block direct WebSocket connections.
 */
export function useVenueRealtime(
  eventId: string | null | undefined,
  onUpdate: (ev?: VenueRealtimeEvent) => void,
  pollIntervalMs = 15000,
): { connected: boolean } {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    let alive = true;
    let socket: Socket | null = null;

    const origin = getSocketOrigin();
    // Avoid browser mixed-content errors when an HTTPS page tries to open ws:// to an HTTP origin.
    const mixedContentBlocked =
      typeof window !== "undefined" &&
      window.location.protocol === "https:" &&
      origin.startsWith("http://");

    if (!mixedContentBlocked) {
      try {
        socket = io(`${origin}/venue`, {
          path: "/socket.io",
          transports: ["websocket", "polling"],
          auth: { token: accessToken() ?? undefined },
          reconnectionAttempts: 5,
          reconnectionDelay: 2500,
        });

        socket.on("connect", () => {
          if (!alive) return;
          setConnected(true);
          socket?.emit("venue:subscribe", { eventId });
        });

        socket.on("disconnect", () => {
          if (alive) setConnected(false);
        });

        socket.on("venue:availability:updated", (payload: VenueRealtimeEvent) => {
          if (alive) onUpdate(payload);
        });
      } catch {
        setConnected(false);
      }
    }

    const timer = window.setInterval(() => {
      if (alive) onUpdate();
    }, pollIntervalMs);

    return () => {
      alive = false;
      window.clearInterval(timer);
      if (socket) {
        socket.emit("venue:unsubscribe", { eventId });
        socket.disconnect();
      }
    };
  }, [eventId, pollIntervalMs, onUpdate]);

  return { connected };
}
