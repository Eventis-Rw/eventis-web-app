"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { EventRow, List } from "../events";
import {
  deleteVenueTemplate,
  duplicateVenueTemplate,
  importTemplateToEvent,
  listVenueTemplates,
  updateVenueTemplate,
} from "./api";
import { Venue3DViewer } from "./venue-3d-viewer";
import type { SavedVenueTemplate, VenueDimensions, VenueTemplateCategory } from "./types";

const CATEGORIES: Array<{ value: VenueTemplateCategory | ""; label: string }> = [
  { value: "", label: "All categories" },
  { value: "restaurant", label: "Restaurant" },
  { value: "lounge", label: "Lounge / Club" },
  { value: "hotel", label: "Hotel" },
  { value: "wedding", label: "Wedding Hall" },
  { value: "conference", label: "Conference" },
  { value: "concert", label: "Concert" },
  { value: "festival", label: "Festival" },
  { value: "arena", label: "Arena" },
  { value: "stadium", label: "Stadium" },
  { value: "general", label: "General" },
];

export function MyVenueDesigns() {
  const [templates, setTemplates] = useState<SavedVenueTemplate[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [category, setCategory] = useState<VenueTemplateCategory | "">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [previewTpl, setPreviewTpl] = useState<SavedVenueTemplate | null>(null);
  const [importTargetEventId, setImportTargetEventId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tpls, evRes] = await Promise.all([
        listVenueTemplates({ category, search }),
        api<List<EventRow>>("/events/me/events?limit=50&page=1").catch(() => ({
          items: [],
          page: 1,
          limit: 50,
          total: 0,
        })),
      ]);
      setTemplates(tpls);
      setEvents(evRes.items);
      if (!importTargetEventId && evRes.items[0]) {
        setImportTargetEventId(evRes.items[0].id);
      }
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [category, search, importTargetEventId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDuplicate = async (tpl: SavedVenueTemplate) => {
    try {
      const copy = await duplicateVenueTemplate(tpl.id, `${tpl.name} (Copy)`);
      setTemplates((prev) => [copy, ...prev]);
      setNotice(`Duplicated "${tpl.name}" as "${copy.name}".`);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const handleRename = async (tpl: SavedVenueTemplate) => {
    const next = window.prompt("Rename venue design:", tpl.name);
    if (!next || !next.trim() || next.trim() === tpl.name) return;
    try {
      const updated = await updateVenueTemplate(tpl.id, { name: next.trim() });
      setTemplates((prev) => prev.map((x) => (x.id === tpl.id ? updated : x)));
      setNotice(`Renamed to "${updated.name}".`);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const handleDelete = async (tpl: SavedVenueTemplate) => {
    if (!window.confirm(`Delete reusable template "${tpl.name}"? Existing event layouts will not be affected.`)) return;
    try {
      await deleteVenueTemplate(tpl.id);
      setTemplates((prev) => prev.filter((x) => x.id !== tpl.id));
      setNotice(`Deleted "${tpl.name}".`);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const handleImportToEvent = async (tpl: SavedVenueTemplate) => {
    if (!importTargetEventId) {
      setNotice("Create an event first before importing a template.");
      return;
    }
    try {
      await importTemplateToEvent(importTargetEventId, tpl.id);
      setNotice(`Imported "${tpl.name}" into selected event (original template stays untouched).`);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0 }}>My Venue Designs</h2>
          <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: 13 }}>
            Save, organize, duplicate, preview in 2D/3D, and reuse floor plans across events without mixing event-specific pricing or bookings.
          </p>
        </div>
        <Link href="/business/venue-builder" className="web-cta">
          + New 2D / 3D Venue Design
        </Link>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <input
          type="search"
          placeholder="Search saved venue designs…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: "1 1 220px",
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: 10,
            padding: "8px 12px",
            color: "#f8fafc",
          }}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as VenueTemplateCategory | "")}
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: 10,
            padding: "8px 12px",
            color: "#f8fafc",
          }}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value || "all"} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {events.length > 0 && (
          <select
            aria-label="Target event for template import"
            value={importTargetEventId}
            onChange={(e) => setImportTargetEventId(e.target.value)}
            style={{
              background: "rgba(10, 132, 255,0.1)",
              border: "1px solid rgba(10, 132, 255,0.35)",
              borderRadius: 10,
              padding: "8px 12px",
              color: "#64B5FF",
              maxWidth: 260,
            }}
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                Import target: {ev.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {notice && (
        <div role="status" style={{ padding: "8px 12px", borderRadius: 10, background: "rgba(10, 132, 255,0.14)", color: "#64B5FF", fontSize: 13 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <p style={{ color: "#94a3b8" }}>Loading venue designs…</p>
      ) : templates.length === 0 ? (
        <div
          style={{
            padding: 32,
            textAlign: "center",
            borderRadius: 16,
            border: "1px dashed rgba(255,255,255,0.18)",
            background: "rgba(255,255,255,0.02)",
          }}
        >
          <h3 style={{ marginTop: 0 }}>No saved venue designs yet</h3>
          <p style={{ color: "#94a3b8", fontSize: 13 }}>
            Design a restaurant, lounge, wedding hall, conference room, concert arena, or stadium once — then reuse it on any future event.
          </p>
          <Link href="/business/venue-builder" className="web-cta">
            Launch 2D / 3D Studio
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 14 }}>
          {templates.map((tpl) => (
            <article
              key={tpl.id}
              style={{
                borderRadius: 16,
                background: "rgba(18, 22, 32, 0.94)",
                border: "1px solid rgba(255,255,255,0.1)",
                padding: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {/* Mini 2D Floorplan Preview */}
              <svg
                viewBox="0 0 100 100"
                style={{
                  width: "100%",
                  height: 140,
                  background: "#0c101a",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                {tpl.items.map((it, idx) =>
                  it.shape === "round" || it.kind === "round_table" ? (
                    <ellipse
                      key={idx}
                      cx={it.x}
                      cy={it.y}
                      rx={it.width / 2}
                      ry={it.height / 2}
                      fill={it.bookable ? "#22c55e44" : "#0A84FF44"}
                      stroke={it.bookable ? "#22c55e" : "#0A84FF"}
                      strokeWidth={0.6}
                    />
                  ) : (
                    <rect
                      key={idx}
                      x={it.x - it.width / 2}
                      y={it.y - it.height / 2}
                      width={it.width}
                      height={it.height}
                      rx={1}
                      fill={it.bookable ? "#22c55e44" : "#0A84FF44"}
                      stroke={it.bookable ? "#22c55e" : "#0A84FF"}
                      strokeWidth={0.6}
                    />
                  ),
                )}
              </svg>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 15 }}>{tpl.name}</strong>
                  <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "rgba(10, 132, 255,0.16)", color: "#64B5FF" }}>
                    {tpl.category}
                  </span>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: "#94a3b8" }}>
                  {tpl.total_capacity} seats · {tpl.items.length} objects
                  {tpl.description ? ` · ${tpl.description}` : ""}
                </p>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <Link href={`/business/venue-builder/template-${tpl.id}`} className="web-cta" style={{ padding: "6px 10px", fontSize: 12 }}>
                  Edit
                </Link>
                <button type="button" className="web-button" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => setPreviewTpl(tpl)}>
                  3D Preview
                </button>
                <button type="button" className="web-button" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void handleDuplicate(tpl)}>
                  Duplicate
                </button>
                <button type="button" className="web-button" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void handleRename(tpl)}>
                  Rename
                </button>
                {events.length > 0 && (
                  <button type="button" className="web-button" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void handleImportToEvent(tpl)}>
                    Import to Event
                  </button>
                )}
                <button
                  type="button"
                  className="web-button"
                  style={{ padding: "6px 10px", fontSize: 12, color: "#f87171" }}
                  onClick={() => void handleDelete(tpl)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {previewTpl && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(0,0,0,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div style={{ width: "100%", maxWidth: 920, borderRadius: 18, background: "#121622", border: "1px solid rgba(255,255,255,0.14)", padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong>3D Preview — {previewTpl.name}</strong>
              <button type="button" className="web-button" onClick={() => setPreviewTpl(null)}>
                Close
              </button>
            </div>
            <Venue3DViewer
              items={previewTpl.items}
              dims={
                (previewTpl.layout_meta?.dimensions as VenueDimensions) || {
                  width_meters: 30,
                  depth_meters: 24,
                  ceiling_meters: 6,
                  grid_step: 2,
                }
              }
              height={480}
            />
          </div>
        </div>
      )}
    </div>
  );
}
