"use client";

import { AVAILABILITY_META, type VenueAvailabilityStatus } from "./types";

const DEFAULT_STATUSES: VenueAvailabilityStatus[] = [
  "available",
  "selected",
  "temporarily_reserved",
  "payment_pending",
  "sold",
  "cancelled",
  "refunded",
  "blocked",
];

export function VenueStatusLegend({
  statuses = DEFAULT_STATUSES,
  compact = false,
}: {
  statuses?: VenueAvailabilityStatus[];
  compact?: boolean;
}) {
  return (
    <div
      role="list"
      aria-label="Seat and table availability legend"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: compact ? 6 : 8,
        alignItems: "center",
      }}
    >
      {statuses.map((st) => {
        const meta = AVAILABILITY_META[st];
        return (
          <span
            key={st}
            role="listitem"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: compact ? "3px 8px" : "4px 10px",
              borderRadius: 999,
              background: meta.bg,
              border: `1px solid ${meta.color}55`,
              color: "#f8fafc",
              fontSize: compact ? 11 : 12,
              fontWeight: 600,
            }}
          >
            <span aria-hidden="true" style={{ color: meta.color, fontSize: 12 }}>
              {meta.symbol}
            </span>
            <span>{compact ? meta.short : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}
