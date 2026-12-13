"use client";

import { useEffect, useState } from "react";

type ResolvedCoords = {
  lat: number;
  lng: number;
};

const ZOOM = 16;
const TILE_SIZE = 256;
const INVALID_LOCATION =
  /^(tbd|tba|online|virtual|zoom|remote|n\/a|none|unknown|anywhere|to be (announced|confirmed))$/i;

const coordCache = new Map<string, ResolvedCoords | null>();

function latLngToTilePoint(lat: number, lng: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function buildMapsUrl(
  location?: string | null,
  city?: string | null,
  lat?: number | null,
  lng?: number | null,
) {
  if (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  const query = [location, city].filter(Boolean).join(", ").trim();
  if (!query || INVALID_LOCATION.test(query)) return null;
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(query)
  );
}

export function EventLocationMapCard({
  location,
  city,
  latitude,
  longitude,
}: {
  location?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const query = [location, city].filter(Boolean).join(", ").trim();
  const hasExplicitCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0);

  const [geocoded, setGeocoded] = useState<{
    query: string;
    coords: ResolvedCoords | null;
  } | null>(() =>
    query && coordCache.has(query)
      ? { query, coords: coordCache.get(query) ?? null }
      : null,
  );
  const [tileErrorCount, setTileErrorCount] = useState(0);

  const resolved: ResolvedCoords | null = hasExplicitCoords
    ? { lat: latitude!, lng: longitude! }
    : !query || query.length < 3 || INVALID_LOCATION.test(query)
      ? null
      : geocoded?.query === query
        ? geocoded.coords
        : coordCache.has(query)
          ? (coordCache.get(query) ?? null)
          : null;

  useEffect(() => {
    if (
      hasExplicitCoords ||
      !query ||
      query.length < 3 ||
      INVALID_LOCATION.test(query) ||
      coordCache.has(query)
    ) {
      return;
    }
    const controller = new AbortController();
    const url =
      "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?" +
      new URLSearchParams({
        SingleLine: query,
        f: "json",
        maxLocations: "1",
        outFields: "Match_addr",
      }).toString();

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const candidate = data?.candidates?.[0];
        const lat = candidate?.location?.y;
        const lng = candidate?.location?.x;
        const score = Number(candidate?.score ?? 0);
        if (
          typeof lat === "number" &&
          typeof lng === "number" &&
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          score >= 70
        ) {
          const coords = { lat, lng };
          coordCache.set(query, coords);
          setGeocoded({ query, coords });
        } else {
          coordCache.set(query, null);
          setGeocoded({ query, coords: null });
        }
      })
      .catch(() => {
        // Hide map completely on geocode failure — never show an error box
        setGeocoded({ query, coords: null });
      });

    return () => controller.abort();
  }, [query, hasExplicitCoords]);

  // Hide the map completely if location is invalid, unresolved, or tiles failed
  if (!resolved || tileErrorCount >= 4) return null;

  const { x, y } = latLngToTilePoint(resolved.lat, resolved.lng, ZOOM);
  const centerTileX = Math.floor(x);
  const centerTileY = Math.floor(y);
  const fracX = (x - centerTileX) * TILE_SIZE;
  const fracY = (y - centerTileY) * TILE_SIZE;

  const cols = [-2, -1, 0, 1, 2];
  const rows = [-1, 0, 1];
  const gridWidth = cols.length * TILE_SIZE;
  const gridHeight = rows.length * TILE_SIZE;
  const shiftX = Math.round(2 * TILE_SIZE + fracX - gridWidth / 2);
  const shiftY = Math.round(1 * TILE_SIZE + fracY - gridHeight / 2);
  const mapUrl = buildMapsUrl(location, city, resolved.lat, resolved.lng);

  return (
    <a
      className="event-arcgis-map"
      href={mapUrl || "#"}
      target="_blank"
      rel="noreferrer"
      aria-label={"Open " + (location || "event location") + " on map"}
    >
      <div
        className="event-arcgis-tiles"
        style={{
          width: gridWidth,
          height: gridHeight,
          transform: `translate(calc(-50% - ${shiftX}px), calc(-50% - ${shiftY}px))`,
        }}
      >
        {rows.map((dy) =>
          cols.map((dx) => {
            const tx = centerTileX + dx;
            const ty = centerTileY + dy;
            const src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${ZOOM}/${ty}/${tx}`;
            return (
              <img
                key={`${tx}-${ty}`}
                src={src}
                alt=""
                width={TILE_SIZE}
                height={TILE_SIZE}
                draggable={false}
                onError={() => setTileErrorCount((c) => c + 1)}
              />
            );
          }),
        )}
      </div>
      <div className="event-arcgis-pin" aria-hidden="true">
        <span className="event-arcgis-pin-pulse" />
        <span className="event-arcgis-pin-dot" />
      </div>
      {location && (
        <div className="event-arcgis-caption">
          <strong>{location}</strong>
          {city && <span>{city}</span>}
        </div>
      )}
    </a>
  );
}
