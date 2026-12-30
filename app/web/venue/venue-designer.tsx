"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearVenueDraftLocally,
  createVenueTemplate,
  fetchEventTicketing,
  fetchVenueLayout,
  formatRwf,
  listVenueTemplates,
  loadVenueDraftLocally,
  saveVenueDraftLocally,
  saveVenueLayout,
  updateVenueTemplate,
} from "./api";
import {
  alignItems,
  autoNumberBookables,
  BUILTIN_VENUE_PRESETS,
  clampCoord,
  computeChairPositions,
  computeDistanceMeters,
  createEmptyLayout,
  detectOverlaps,
  makeItemFromTool,
  snapValue,
  summarizeItems,
  VENUE_PALETTE_TOOLS,
} from "./geometry";
import { VenueStatusLegend } from "./status-legend";
import {
  AVAILABILITY_META,
  TICKET_CATEGORY_OPTIONS,
  type PromoPricingRule,
  type SavedVenueTemplate,
  type TicketTier,
  type VenueDimensions,
  type VenueLayout,
  type VenueLayoutItem,
  type VenueTemplateCategory,
} from "./types";
import { Venue3DViewer } from "./venue-3d-viewer";

const DEFAULT_DIMS: VenueDimensions = {
  width_meters: 30,
  depth_meters: 24,
  ceiling_meters: 6,
  grid_step: 2,
};

function getDims(layout: VenueLayout): VenueDimensions {
  const raw = layout.layout_meta?.dimensions as Partial<VenueDimensions> | undefined;
  return {
    width_meters: Number(raw?.width_meters || DEFAULT_DIMS.width_meters),
    depth_meters: Number(raw?.depth_meters || DEFAULT_DIMS.depth_meters),
    ceiling_meters: Number(raw?.ceiling_meters || DEFAULT_DIMS.ceiling_meters),
    grid_step: Number(raw?.grid_step || DEFAULT_DIMS.grid_step),
  };
}

function getPromos(layout: VenueLayout): PromoPricingRule[] {
  const raw = layout.layout_meta?.promo_pricing_rules;
  return Array.isArray(raw) ? (raw as PromoPricingRule[]) : [];
}

export function VenueDesignerStudio({
  eventId,
  templateId,
}: {
  eventId?: string;
  templateId?: string;
}) {
  const draftKey = eventId ? `event:${eventId}` : templateId ? `tpl:${templateId}` : "standalone";
  const [layout, setLayout] = useState<VenueLayout>(() =>
    createEmptyLayout(eventId || "draft", BUILTIN_VENUE_PRESETS[0]),
  );
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<SavedVenueTemplate[]>([]);
  const [viewMode, setViewMode] = useState<"2d" | "split" | "3d">("2d");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<VenueLayoutItem[]>([]);
  const [history, setHistory] = useState<VenueLayoutItem[][]>([]);
  const [future, setFuture] = useState<VenueLayoutItem[][]>([]);
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState<Array<{ x: number; y: number }>>([]);
  const [rightTab, setRightTab] = useState<"inspector" | "promos" | "room">("inspector");
  const [paletteGroup, setPaletteGroup] = useState<string>("Seating & Tables");
  const [statusMsg, setStatusMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftRecovery, setDraftRecovery] = useState<{ savedAt: string; layout: VenueLayout } | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState<VenueTemplateCategory>("general");
  const [tplDesc, setTplDesc] = useState("");

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    mode: "move" | "resize";
    itemId: string;
    startClientX: number;
    startClientY: number;
    origItems: Map<string, { x: number; y: number; width: number; height: number }>;
  } | null>(null);

  const dims = useMemo(() => getDims(layout), [layout]);
  const promos = useMemo(() => getPromos(layout), [layout]);
  const overlaps = useMemo(() => detectOverlaps(layout.items), [layout.items]);
  const summary = useMemo(() => summarizeItems(layout.items), [layout.items]);
  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const primaryItem = useMemo(
    () => (selectedArray.length === 1 ? layout.items.find((i) => i.id === selectedArray[0]) ?? null : null),
    [layout.items, selectedArray],
  );

  // Initial load from backend + check local draft recovery
  useEffect(() => {
    let alive = true;
    (async () => {
      const [templates, existingLayout, cfg] = await Promise.all([
        listVenueTemplates().catch(() => []),
        eventId ? fetchVenueLayout(eventId) : Promise.resolve(null),
        eventId ? fetchEventTicketing(eventId) : Promise.resolve(null),
      ]);
      if (!alive) return;
      setSavedTemplates(templates);
      if (cfg?.tiers) setTiers(cfg.tiers);

      if (templateId) {
        const found = templates.find((t) => t.id === templateId);
        if (found) {
          setLayout({
            id: found.id,
            event_id: "",
            name: found.name,
            template_id: found.template_id,
            aspect_ratio: found.aspect_ratio,
            version: 1,
            layout_meta: found.layout_meta,
            items: found.items,
            summary: summarizeItems(found.items),
          });
          setTplName(found.name);
          setTplCategory(found.category);
          setTplDesc(found.description || "");
        }
      } else if (existingLayout) {
        setLayout(existingLayout);
      }

      const localDraft = loadVenueDraftLocally(draftKey);
      if (localDraft && localDraft.layout.items.length > 0) {
        setDraftRecovery(localDraft);
      }
    })();
    return () => {
      alive = false;
    };
  }, [eventId, templateId, draftKey]);

  // Autosave to localStorage every 3s on edits
  useEffect(() => {
    const t = window.setTimeout(() => {
      saveVenueDraftLocally(draftKey, layout);
    }, 2500);
    return () => window.clearTimeout(t);
  }, [draftKey, layout]);

  const commitItems = useCallback((nextItems: VenueLayoutItem[]) => {
    setLayout((prev) => {
      setHistory((h) => [...h.slice(-29), prev.items]);
      setFuture([]);
      return { ...prev, items: nextItems, summary: summarizeItems(nextItems) };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const previous = h[h.length - 1];
      setLayout((cur) => {
        setFuture((f) => [cur.items, ...f.slice(0, 29)]);
        return { ...cur, items: previous, summary: summarizeItems(previous) };
      });
      return h.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const next = f[0];
      setLayout((cur) => {
        setHistory((h) => [...h.slice(-29), cur.items]);
        return { ...cur, items: next, summary: summarizeItems(next) };
      });
      return f.slice(1);
    });
  }, []);

  const updateItem = useCallback(
    (itemId: string, patch: Partial<VenueLayoutItem>) => {
      commitItems(layout.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
    },
    [commitItems, layout.items],
  );

  const addToolItem = useCallback(
    (toolKind: string, coords?: { x: number; y: number }) => {
      const tool = VENUE_PALETTE_TOOLS.find((t) => t.kind === toolKind);
      if (!tool) return;
      const created = makeItemFromTool(tool, layout.items, coords);
      commitItems([...layout.items, created]);
      setSelectedIds(new Set([created.id]));
    },
    [commitItems, layout.items],
  );

  const duplicateSelected = useCallback(() => {
    const targets = layout.items.filter((i) => selectedIds.has(i.id));
    if (!targets.length) return;
    const copies = targets.map((t, idx) => {
      const nid = `local-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
      return {
        ...t,
        id: nid,
        client_key: nid,
        label: `${t.label} Copy`,
        object_code: t.object_code ? `${t.object_code}B` : null,
        x: clampCoord(t.x + 4),
        y: clampCoord(t.y + 4),
        sold_seats: 0,
        held_seats: 0,
        is_locked: false,
      };
    });
    commitItems([...layout.items, ...copies]);
    setSelectedIds(new Set(copies.map((c) => c.id)));
  }, [commitItems, layout.items, selectedIds]);

  const deleteSelected = useCallback(() => {
    if (!selectedIds.size) return;
    const blocked = layout.items.find((i) => selectedIds.has(i.id) && (i.is_locked || i.sold_seats > 0));
    if (blocked) {
      setStatusMsg(
        blocked.sold_seats > 0
          ? `Cannot delete "${blocked.label}" — it already has booked seats.`
          : `"${blocked.label}" is locked. Unlock it first to delete.`,
      );
      return;
    }
    commitItems(layout.items.filter((i) => !selectedIds.has(i.id)));
    setSelectedIds(new Set());
  }, [commitItems, layout.items, selectedIds]);

  const copySelected = useCallback(() => {
    const targets = layout.items.filter((i) => selectedIds.has(i.id));
    if (targets.length) {
      setClipboard(targets);
      setStatusMsg(`Copied ${targets.length} object(s)`);
    }
  }, [layout.items, selectedIds]);

  const pasteClipboard = useCallback(() => {
    if (!clipboard.length) return;
    const copies = clipboard.map((t, idx) => {
      const nid = `local-${Date.now().toString(36)}-p${idx}`;
      return {
        ...t,
        id: nid,
        client_key: nid,
        x: clampCoord(t.x + 5),
        y: clampCoord(t.y + 5),
        sold_seats: 0,
        held_seats: 0,
      };
    });
    commitItems([...layout.items, ...copies]);
    setSelectedIds(new Set(copies.map((c) => c.id)));
  }, [clipboard, commitItems, layout.items]);

  const groupSelected = useCallback(() => {
    if (selectedIds.size < 2) return;
    const gid = `grp-${Date.now().toString(36)}`;
    commitItems(layout.items.map((i) => (selectedIds.has(i.id) ? { ...i, group_id: gid } : i)));
    setStatusMsg(`Grouped ${selectedIds.size} objects`);
  }, [commitItems, layout.items, selectedIds]);

  const ungroupSelected = useCallback(() => {
    commitItems(layout.items.map((i) => (selectedIds.has(i.id) ? { ...i, group_id: null } : i)));
    setStatusMsg("Ungrouped selection");
  }, [commitItems, layout.items, selectedIds]);

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+C/V, Delete)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        copySelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteClipboard();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, copySelected, pasteClipboard, duplicateSelected, deleteSelected]);

  // Pointer drag/resize on SVG canvas
  const svgPointFromEvent = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 50, y: 50 };
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;

    setLayout((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        const orig = drag.origItems.get(it.id);
        if (!orig || it.is_locked) return it;
        if (drag.mode === "move") {
          return {
            ...it,
            x: clampCoord(snapValue(orig.x + dxPct, dims.grid_step, snapToGrid)),
            y: clampCoord(snapValue(orig.y + dyPct, dims.grid_step, snapToGrid)),
          };
        }
        return {
          ...it,
          width: Math.max(3, Math.min(80, snapValue(orig.width + dxPct * 1.5, 1, snapToGrid))),
          height: Math.max(3, Math.min(80, snapValue(orig.height + dyPct * 1.5, 1, snapToGrid))),
        };
      }),
    }));
  };

  const onCanvasPointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
    }
  };

  const handleSaveToBackend = async () => {
    setSaving(true);
    setStatusMsg("");
    try {
      if (eventId) {
        const saved = await saveVenueLayout(eventId, layout);
        setLayout(saved);
        clearVenueDraftLocally(draftKey);
        setStatusMsg(`Saved v${saved.version} to event (${saved.summary.total_seats} seats)`);
      } else if (templateId) {
        await updateVenueTemplate(templateId, {
          name: layout.name,
          category: tplCategory,
          description: tplDesc || null,
          layout_meta: layout.layout_meta,
          items: layout.items,
        });
        clearVenueDraftLocally(draftKey);
        setStatusMsg("Template updated cleanly.");
      } else {
        setTplName(layout.name);
        setTemplateModalOpen(true);
      }
    } catch (e) {
      setStatusMsg((e as Error).message || "Failed to save venue layout");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!tplName.trim()) return;
    setSaving(true);
    try {
      const created = await createVenueTemplate({
        name: tplName.trim(),
        category: tplCategory,
        description: tplDesc.trim() || null,
        template_id: layout.template_id,
        aspect_ratio: layout.aspect_ratio,
        layout_meta: layout.layout_meta,
        items: layout.items,
      });
      setSavedTemplates((prev) => [created, ...prev]);
      setTemplateModalOpen(false);
      setStatusMsg(`Saved reusable template "${created.name}"`);
    } catch (e) {
      setStatusMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const updateRoomDims = (patch: Partial<VenueDimensions>) => {
    const next = { ...dims, ...patch };
    setLayout((prev) => ({
      ...prev,
      aspect_ratio: Number(Math.max(0.5, Math.min(2.5, next.width_meters / Math.max(4, next.depth_meters))).toFixed(2)),
      layout_meta: { ...prev.layout_meta, dimensions: next },
    }));
  };

  const savePromos = (nextPromos: PromoPricingRule[]) => {
    setLayout((prev) => ({
      ...prev,
      layout_meta: { ...prev.layout_meta, promo_pricing_rules: nextPromos },
    }));
  };

  const sortedItems = useMemo(
    () => [...layout.items].sort((a, b) => a.layer_index - b.layer_index || a.elevation - b.elevation),
    [layout.items],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Top Studio Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          borderRadius: 16,
          background: "rgba(20, 23, 32, 0.92)",
          border: "1px solid rgba(255,255,255,0.1)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <input
            value={layout.name}
            onChange={(e) => setLayout((p) => ({ ...p, name: e.target.value }))}
            aria-label="Venue design name"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.14)",
              color: "#fff",
              borderRadius: 10,
              padding: "6px 12px",
              fontSize: 15,
              fontWeight: 700,
              minWidth: 210,
            }}
          />
          <span style={{ fontSize: 12, color: "#94a3b8" }}>
            {summary.total_bookable} bookable · <strong style={{ color: "#0A84FF" }}>{summary.total_seats} seats</strong>
            {overlaps.size > 0 && (
              <span style={{ marginLeft: 8, color: "#f87171", fontWeight: 700 }}>
                ⚠ {overlaps.size} overlapping
              </span>
            )}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "inline-flex", borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)", overflow: "hidden" }}>
            {(["2d", "split", "3d"] as const).map((m) => (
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
                {m === "2d" ? "2D Studio" : m === "split" ? "2D + 3D" : "3D Preview"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setTplName(layout.name);
              setTemplateModalOpen(true);
            }}
            className="web-button"
            style={{ padding: "7px 12px", fontSize: 12 }}
          >
            Save as Template
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToBackend()}
            className="web-cta"
            style={{ padding: "7px 14px", fontSize: 12 }}
          >
            {saving ? "Saving…" : eventId ? "Save Venue Layout" : templateId ? "Save Template" : "Save Design"}
          </button>
          {eventId && (
            <Link href={`/business/venue-dashboard/${eventId}`} className="web-button" style={{ padding: "7px 12px", fontSize: 12 }}>
              Live Dashboard →
            </Link>
          )}
        </div>
      </div>

      {/* Draft Recovery Banner */}
      {draftRecovery && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 12,
            background: "rgba(56, 189, 248, 0.14)",
            border: "1px solid rgba(56, 189, 248, 0.4)",
            fontSize: 13,
          }}
        >
          <span>
            Autosaved draft found from {new Date(draftRecovery.savedAt).toLocaleTimeString()}.
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="web-cta"
              style={{ padding: "5px 10px", fontSize: 12 }}
              onClick={() => {
                setLayout(draftRecovery.layout);
                setDraftRecovery(null);
              }}
            >
              Restore Draft
            </button>
            <button
              type="button"
              className="web-button"
              style={{ padding: "5px 10px", fontSize: 12 }}
              onClick={() => {
                clearVenueDraftLocally(draftKey);
                setDraftRecovery(null);
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div role="status" style={{ padding: "8px 14px", borderRadius: 10, background: "rgba(10, 132, 255,0.14)", border: "1px solid rgba(10, 132, 255,0.35)", color: "#64B5FF", fontSize: 13 }}>
          {statusMsg}
        </div>
      )}

      {/* CAD Action Toolbar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          alignItems: "center",
          padding: "8px 12px",
          borderRadius: 12,
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <button type="button" className="web-button" style={btnSm} disabled={!history.length} onClick={undo}>↶ Undo</button>
        <button type="button" className="web-button" style={btnSm} disabled={!future.length} onClick={redo}>↷ Redo</button>
        <button type="button" className="web-button" style={btnSm} disabled={!selectedIds.size} onClick={copySelected}>Copy</button>
        <button type="button" className="web-button" style={btnSm} disabled={!clipboard.length} onClick={pasteClipboard}>Paste</button>
        <button type="button" className="web-button" style={btnSm} disabled={!selectedIds.size} onClick={duplicateSelected}>Duplicate</button>
        <button type="button" className="web-button" style={btnSm} disabled={!selectedIds.size} onClick={deleteSelected}>Delete</button>
        <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)" }} />
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 2} onClick={groupSelected}>Group</button>
        <button type="button" className="web-button" style={btnSm} disabled={!selectedIds.size} onClick={ungroupSelected}>Ungroup</button>
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 2} onClick={() => commitItems(alignItems(layout.items, selectedIds, "left"))}>Align L</button>
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 2} onClick={() => commitItems(alignItems(layout.items, selectedIds, "centerX"))}>Align C</button>
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 2} onClick={() => commitItems(alignItems(layout.items, selectedIds, "top"))}>Align T</button>
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 3} onClick={() => commitItems(alignItems(layout.items, selectedIds, "distributeH"))}>Dist H</button>
        <button type="button" className="web-button" style={btnSm} disabled={selectedIds.size < 3} onClick={() => commitItems(alignItems(layout.items, selectedIds, "distributeV"))}>Dist V</button>
        <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)" }} />
        <button type="button" className="web-button" style={btnSm} onClick={() => commitItems(autoNumberBookables(layout.items))}># Auto-Number</button>
        <button
          type="button"
          className="web-button"
          style={{ ...btnSm, borderColor: showGrid ? "#0A84FF" : undefined }}
          onClick={() => setShowGrid((g) => !g)}
        >
          Grid {showGrid ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          className="web-button"
          style={{ ...btnSm, borderColor: snapToGrid ? "#0A84FF" : undefined }}
          onClick={() => setSnapToGrid((s) => !s)}
        >
          Snap {snapToGrid ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          className="web-button"
          style={{ ...btnSm, borderColor: measureMode ? "#38bdf8" : undefined }}
          onClick={() => {
            setMeasureMode((m) => !m);
            setMeasurePts([]);
          }}
        >
          📏 Ruler {measureMode ? "ON" : "OFF"}
        </button>
        <button type="button" className="web-button" style={btnSm} onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}>−</button>
        <span style={{ fontSize: 11, color: "#94a3b8" }}>{Math.round(zoom * 100)}%</span>
        <button type="button" className="web-button" style={btnSm} onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}>+</button>
        <button type="button" className="web-button" style={btnSm} onClick={() => setZoom(1)}>Reset</button>
      </div>

      {/* Main 3-Column Pro Workspace */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "230px minmax(0, 1fr) 290px",
          gap: 12,
          alignItems: "start",
        }}
      >
        {/* LEFT: Object Library & Presets */}
        <aside
          style={{
            padding: 12,
            borderRadius: 14,
            background: "rgba(18, 21, 29, 0.92)",
            border: "1px solid rgba(255,255,255,0.09)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <strong style={{ fontSize: 13 }}>Add Venue Objects</strong>
          <select
            value={paletteGroup}
            onChange={(e) => setPaletteGroup(e.target.value)}
            style={inputStyle}
          >
            <option>Seating & Tables</option>
            <option>Stage & Spaces</option>
            <option>Facilities</option>
            <option>Production & Decor</option>
          </select>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {VENUE_PALETTE_TOOLS.filter((t) => t.group === paletteGroup).map((tool) => (
              <button
                key={tool.kind}
                type="button"
                onClick={() => addToolItem(tool.kind)}
                style={{
                  padding: "8px 6px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#f8fafc",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                + {tool.label}
              </button>
            ))}
          </div>

          <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
          <strong style={{ fontSize: 13 }}>Starter Venue Presets</strong>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {BUILTIN_VENUE_PRESETS.map((p) => (
              <button
                key={p.template_id}
                type="button"
                onClick={() => {
                  const fresh = createEmptyLayout(eventId || "draft", p);
                  commitItems(fresh.items);
                  setLayout((cur) => ({
                    ...cur,
                    name: cur.name || p.name,
                    template_id: p.template_id,
                    aspect_ratio: fresh.aspect_ratio,
                    layout_meta: { ...cur.layout_meta, dimensions: p.dimensions },
                  }));
                  setSelectedIds(new Set());
                  setStatusMsg(`Loaded "${p.name}" preset`);
                }}
                style={{
                  padding: "7px 9px",
                  borderRadius: 9,
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "rgba(255,255,255,0.03)",
                  color: "#e2e8f0",
                  fontSize: 11.5,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700 }}>{p.name}</div>
                <div style={{ fontSize: 10.5, color: "#94a3b8" }}>{p.subtitle}</div>
              </button>
            ))}
          </div>

          {savedTemplates.length > 0 && (
            <>
              <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
              <strong style={{ fontSize: 13 }}>My Saved Templates</strong>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {savedTemplates.slice(0, 6).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const cloned = tpl.items.map((it, idx) => ({
                        ...it,
                        id: `tpl-${Date.now().toString(36)}-${idx}`,
                        sold_seats: 0,
                        held_seats: 0,
                      }));
                      commitItems(cloned);
                      setStatusMsg(`Imported copy of "${tpl.name}" (original unchanged)`);
                    }}
                    style={{
                      padding: "7px 9px",
                      borderRadius: 9,
                      border: "1px solid rgba(10, 132, 255,0.22)",
                      background: "rgba(10, 132, 255,0.08)",
                      color: "#64B5FF",
                      fontSize: 11.5,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{tpl.name}</div>
                    <div style={{ fontSize: 10.5, color: "#cbd5e1" }}>
                      {tpl.category} · {tpl.total_capacity} seats
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>

        {/* CENTER: 2D Interactive CAD Canvas & Live 3D View */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {(viewMode === "2d" || viewMode === "split") && (
            <div
              style={{
                borderRadius: 16,
                overflow: "auto",
                background: "#0b0e16",
                border: "1px solid rgba(255,255,255,0.12)",
                padding: 12,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, fontSize: 12, color: "#94a3b8" }}>
                <span>
                  Room: {dims.width_meters}m × {dims.depth_meters}m · Hold Shift+Click to multi-select
                </span>
                {measureMode && measurePts.length === 2 && (
                  <strong style={{ color: "#38bdf8" }}>
                    Distance: {computeDistanceMeters(measurePts[0], measurePts[1], dims)} m
                  </strong>
                )}
              </div>
              <div style={{ width: `${Math.round(100 * zoom)}%`, minWidth: "100%" }}>
                <svg
                  ref={svgRef}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="xMidYMid meet"
                  onPointerMove={onCanvasPointerMove}
                  onPointerUp={onCanvasPointerUp}
                  onPointerLeave={onCanvasPointerUp}
                  onClick={(e) => {
                    if (measureMode) {
                      const pt = svgPointFromEvent(e.clientX, e.clientY);
                      setMeasurePts((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
                      return;
                    }
                    if (e.target === svgRef.current) setSelectedIds(new Set());
                  }}
                  style={{
                    width: "100%",
                    aspectRatio: String(layout.aspect_ratio || 1.25),
                    background: "#0f1420",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.1)",
                    touchAction: "none",
                    userSelect: "none",
                    display: "block",
                  }}
                >
                  {showGrid && (
                    <g opacity={0.22}>
                      {Array.from({ length: 24 }, (_, idx) => {
                        const pos = (idx + 1) * 4;
                        return (
                          <g key={pos}>
                            <line x1={pos} y1={0} x2={pos} y2={100} stroke="#475569" strokeWidth={0.18} />
                            <line x1={0} y1={pos} x2={100} y2={pos} stroke="#475569" strokeWidth={0.18} />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {sortedItems.map((it) => {
                    const isSel = selectedIds.has(it.id);
                    const isOverlap = overlaps.has(it.id);
                    const statusColor = it.bookable
                      ? AVAILABILITY_META[isSel ? "selected" : it.availability_status].color
                      : it.kind === "stage" || it.kind === "dj_booth"
                        ? "#d97706"
                        : it.kind === "dance_floor"
                          ? "#6366f1"
                          : it.kind === "entrance"
                            ? "#10b981"
                            : it.kind === "emergency_exit"
                              ? "#ef4444"
                              : "#64748b";
                    const chairs = computeChairPositions(it);

                    return (
                      <g key={it.id}>
                        {/* Auto-arranged chairs around table/row */}
                        {chairs.map((ch) => (
                          <circle
                            key={ch.seatNumber}
                            cx={ch.x}
                            cy={ch.y}
                            r={0.95}
                            fill={statusColor}
                            opacity={0.78}
                            pointerEvents="none"
                          />
                        ))}

                        <g
                          transform={`translate(${it.x}, ${it.y}) rotate(${it.rotation})`}
                          style={{ cursor: it.is_locked ? "not-allowed" : "grab" }}
                          onPointerDown={(e) => {
                            if (measureMode) return;
                            e.stopPropagation();
                            const nextSel = new Set(e.shiftKey ? selectedIds : []);
                            nextSel.add(it.id);
                            if (it.group_id) {
                              layout.items
                                .filter((m) => m.group_id === it.group_id)
                                .forEach((m) => nextSel.add(m.id));
                            }
                            setSelectedIds(nextSel);
                            if (it.is_locked) return;
                            const orig = new Map<string, { x: number; y: number; width: number; height: number }>();
                            layout.items.forEach((m) => {
                              if (nextSel.has(m.id)) {
                                orig.set(m.id, { x: m.x, y: m.y, width: m.width, height: m.height });
                              }
                            });
                            dragRef.current = {
                              mode: "move",
                              itemId: it.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origItems: orig,
                            };
                          }}
                        >
                          {it.shape === "round" || it.kind === "round_table" ? (
                            <ellipse
                              cx={0}
                              cy={0}
                              rx={it.width / 2}
                              ry={it.height / 2}
                              fill={`${statusColor}2e`}
                              stroke={isOverlap ? "#ef4444" : isSel ? "#0A84FF" : statusColor}
                              strokeWidth={isSel || isOverlap ? 0.75 : 0.4}
                            />
                          ) : (
                            <rect
                              x={-it.width / 2}
                              y={-it.height / 2}
                              width={it.width}
                              height={it.height}
                              rx={1.2}
                              fill={`${statusColor}2e`}
                              stroke={isOverlap ? "#ef4444" : isSel ? "#0A84FF" : statusColor}
                              strokeWidth={isSel || isOverlap ? 0.75 : 0.4}
                            />
                          )}
                          <text
                            x={0}
                            y={-0.3}
                            textAnchor="middle"
                            fill="#f8fafc"
                            fontSize={Math.min(2.4, Math.max(1.4, it.width * 0.14))}
                            fontWeight={700}
                            pointerEvents="none"
                          >
                            {it.object_code || it.label}
                          </text>
                          {it.bookable && (
                            <text
                              x={0}
                              y={2.1}
                              textAnchor="middle"
                              fill="#cbd5e1"
                              fontSize={1.35}
                              pointerEvents="none"
                            >
                              {it.seats}s · {it.book_mode.toUpperCase()}
                            </text>
                          )}
                          {it.is_locked && (
                            <text x={it.width / 2 - 1.5} y={-it.height / 2 + 2.2} fontSize={1.8} fill="#0A84FF">
                              🔒
                            </text>
                          )}

                          {/* Bottom-right resize handle */}
                          {isSel && !it.is_locked && (
                            <rect
                              x={it.width / 2 - 1.1}
                              y={it.height / 2 - 1.1}
                              width={2.2}
                              height={2.2}
                              rx={0.5}
                              fill="#0A84FF"
                              style={{ cursor: "nwse-resize" }}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                const orig = new Map([[it.id, { x: it.x, y: it.y, width: it.width, height: it.height }]]);
                                dragRef.current = {
                                  mode: "resize",
                                  itemId: it.id,
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origItems: orig,
                                };
                              }}
                            />
                          )}
                        </g>
                      </g>
                    );
                  })}

                  {/* Ruler Measurement Line */}
                  {measureMode && measurePts.length > 0 && (
                    <g>
                      {measurePts.map((pt, i) => (
                        <circle key={i} cx={pt.x} cy={pt.y} r={1} fill="#38bdf8" />
                      ))}
                      {measurePts.length === 2 && (
                        <>
                          <line
                            x1={measurePts[0].x}
                            y1={measurePts[0].y}
                            x2={measurePts[1].x}
                            y2={measurePts[1].y}
                            stroke="#38bdf8"
                            strokeWidth={0.45}
                            strokeDasharray="1.2 1.2"
                          />
                          <text
                            x={(measurePts[0].x + measurePts[1].x) / 2}
                            y={(measurePts[0].y + measurePts[1].y) / 2 - 1.2}
                            fill="#38bdf8"
                            fontSize={2.2}
                            fontWeight={700}
                            textAnchor="middle"
                          >
                            {computeDistanceMeters(measurePts[0], measurePts[1], dims)} m
                          </text>
                        </>
                      )}
                    </g>
                  )}
                </svg>
              </div>
              <div style={{ marginTop: 10 }}>
                <VenueStatusLegend compact />
              </div>
            </div>
          )}

          {(viewMode === "3d" || viewMode === "split") && (
            <Venue3DViewer
              items={layout.items}
              dims={dims}
              selectedIds={selectedArray}
              height={viewMode === "split" ? 380 : 540}
              onSelectItem={(id) => setSelectedIds(new Set([id]))}
            />
          )}
        </div>

        {/* RIGHT: Properties Inspector / Promo Pricing / Room Settings */}
        <aside
          style={{
            padding: 12,
            borderRadius: 14,
            background: "rgba(18, 21, 29, 0.92)",
            border: "1px solid rgba(255,255,255,0.09)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
            {(
              [
                ["inspector", "Object"],
                ["promos", "Promos"],
                ["room", "Room"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRightTab(key)}
                style={{
                  padding: "6px 4px",
                  borderRadius: 8,
                  border: 0,
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 700,
                  background: rightTab === key ? "#0A84FF" : "rgba(255,255,255,0.06)",
                  color: rightTab === key ? "#111" : "#cbd5e1",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {rightTab === "inspector" && (
            primaryItem ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
                <label style={lblStyle}>
                  Object Name
                  <input
                    style={inputStyle}
                    value={primaryItem.label}
                    onChange={(e) => updateItem(primaryItem.id, { label: e.target.value })}
                  />
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <label style={lblStyle}>
                    ID / Code
                    <input
                      style={inputStyle}
                      value={primaryItem.object_code || ""}
                      onChange={(e) => updateItem(primaryItem.id, { object_code: e.target.value || null })}
                    />
                  </label>
                  <label style={lblStyle}>
                    Section
                    <input
                      style={inputStyle}
                      value={primaryItem.section_name || ""}
                      onChange={(e) => updateItem(primaryItem.id, { section_name: e.target.value || null })}
                    />
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                  <label style={lblStyle}>
                    Width
                    <input
                      type="number"
                      style={inputStyle}
                      value={primaryItem.width}
                      onChange={(e) => updateItem(primaryItem.id, { width: Math.max(2, Number(e.target.value) || 4) })}
                    />
                  </label>
                  <label style={lblStyle}>
                    Height
                    <input
                      type="number"
                      style={inputStyle}
                      value={primaryItem.height}
                      onChange={(e) => updateItem(primaryItem.id, { height: Math.max(2, Number(e.target.value) || 4) })}
                    />
                  </label>
                  <label style={lblStyle}>
                    Rotate °
                    <input
                      type="number"
                      style={inputStyle}
                      value={primaryItem.rotation}
                      onChange={(e) => updateItem(primaryItem.id, { rotation: Number(e.target.value) || 0 })}
                    />
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <label style={lblStyle}>
                    Shape
                    <select
                      style={inputStyle}
                      value={primaryItem.shape}
                      onChange={(e) => updateItem(primaryItem.id, { shape: e.target.value as VenueLayoutItem["shape"] })}
                    >
                      <option value="round">Round</option>
                      <option value="square">Square</option>
                      <option value="rectangle">Rectangle</option>
                      <option value="polygon">Polygon</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>
                  <label style={lblStyle}>
                    3D Level
                    <select
                      style={inputStyle}
                      value={primaryItem.elevation}
                      onChange={(e) => updateItem(primaryItem.id, { elevation: Number(e.target.value) as VenueLayoutItem["elevation"] })}
                    >
                      <option value={0}>Floor (0)</option>
                      <option value={1}>Raised VIP (1)</option>
                      <option value={2}>Main Stage (2)</option>
                      <option value={3}>Balcony (3)</option>
                    </select>
                  </label>
                </div>

                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={primaryItem.bookable}
                    onChange={(e) => updateItem(primaryItem.id, { bookable: e.target.checked, seats: e.target.checked ? Math.max(1, primaryItem.seats || 4) : 0 })}
                  />
                  Bookable (sellable inventory)
                </label>

                {primaryItem.bookable && (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <label style={lblStyle}>
                        Booking Method
                        <select
                          style={inputStyle}
                          value={primaryItem.book_mode}
                          onChange={(e) => updateItem(primaryItem.id, { book_mode: e.target.value as VenueLayoutItem["book_mode"] })}
                        >
                          <option value="table">Whole Table</option>
                          <option value="seat">Individual Seat</option>
                          <option value="variable">Variable Occupancy</option>
                        </select>
                      </label>
                      <label style={lblStyle}>
                        Seats / Capacity
                        <input
                          type="number"
                          min={1}
                          style={inputStyle}
                          value={primaryItem.seats}
                          onChange={(e) => updateItem(primaryItem.id, { seats: Math.max(1, Number(e.target.value) || 1) })}
                        />
                      </label>
                    </div>

                    {primaryItem.book_mode === "variable" && (
                      <label style={lblStyle}>
                        Min Guests Required
                        <input
                          type="number"
                          min={1}
                          max={primaryItem.seats}
                          style={inputStyle}
                          value={primaryItem.min_seats}
                          onChange={(e) => updateItem(primaryItem.id, { min_seats: Math.max(1, Number(e.target.value) || 1) })}
                        />
                      </label>
                    )}

                    <label style={lblStyle}>
                      Price ({primaryItem.currency}) {primaryItem.book_mode === "table" ? "per Table" : "per Seat"}
                      <input
                        type="number"
                        min={0}
                        style={inputStyle}
                        value={primaryItem.price_minor}
                        onChange={(e) => updateItem(primaryItem.id, { price_minor: String(Math.max(0, Math.trunc(Number(e.target.value) || 0))) })}
                      />
                    </label>

                    {tiers.length > 0 && (
                      <label style={lblStyle}>
                        Linked Ticket Category
                        <select
                          style={inputStyle}
                          value={primaryItem.tier_id || ""}
                          onChange={(e) => {
                            const tid = e.target.value || null;
                            const matched = tiers.find((t) => t.id === tid);
                            updateItem(primaryItem.id, {
                              tier_id: tid,
                              ...(matched ? { price_minor: matched.price_minor } : {}),
                            });
                          }}
                        >
                          <option value="">Custom item price</option>
                          {tiers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({formatRwf(t.price_minor, t.currency)})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <label style={lblStyle}>
                      Perk / Inclusions
                      <input
                        style={inputStyle}
                        placeholder="e.g. Bottle service + VIP lane"
                        value={primaryItem.perk || ""}
                        onChange={(e) => updateItem(primaryItem.id, { perk: e.target.value || null })}
                      />
                    </label>
                  </>
                )}

                <label style={lblStyle}>
                  Description
                  <textarea
                    rows={2}
                    style={inputStyle}
                    value={primaryItem.description || ""}
                    onChange={(e) => updateItem(primaryItem.id, { description: e.target.value || null })}
                  />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={primaryItem.is_locked}
                      onChange={(e) => updateItem(primaryItem.id, { is_locked: e.target.checked })}
                    />
                    Lock position
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={primaryItem.is_blocked}
                      onChange={(e) =>
                        updateItem(primaryItem.id, {
                          is_blocked: e.target.checked,
                          availability_status: e.target.checked ? "blocked" : "available",
                        })
                      }
                    />
                    Block sales
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <button
                    type="button"
                    className="web-button"
                    style={btnSm}
                    onClick={() => updateItem(primaryItem.id, { layer_index: primaryItem.layer_index + 1 })}
                  >
                    Bring Forward
                  </button>
                  <button
                    type="button"
                    className="web-button"
                    style={btnSm}
                    onClick={() => updateItem(primaryItem.id, { layer_index: primaryItem.layer_index - 1 })}
                  >
                    Send Back
                  </button>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 12, color: "#94a3b8" }}>
                {selectedArray.length > 1
                  ? `${selectedArray.length} objects selected. Use Align, Distribute, Group, Duplicate, or Delete in the toolbar.`
                  : "Click any object in 2D or 3D to configure its name, chairs, pricing, ticket category, and availability."}
              </p>
            )
          )}

          {rightTab === "promos" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
              <p style={{ color: "#94a3b8", margin: 0 }}>
                Assign Early Bird or promotional pricing to selected sections/tables without duplicating your physical floor plan.
              </p>
              <button
                type="button"
                className="web-cta"
                style={{ padding: "7px 10px", fontSize: 12 }}
                onClick={() => {
                  const rule: PromoPricingRule = {
                    id: `promo-${Date.now().toString(36)}`,
                    name: "Early Bird Special",
                    category: "early_bird",
                    discount_type: "percent_off",
                    value: 20,
                    starts_at: new Date().toISOString().slice(0, 10),
                    ends_at: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                    target_item_ids: selectedArray,
                    target_sections: [],
                    active: true,
                  };
                  savePromos([rule, ...promos]);
                }}
              >
                + Add Promo Rule {selectedArray.length ? `(${selectedArray.length} selected)` : ""}
              </button>
              {promos.map((pr) => (
                <div
                  key={pr.id}
                  style={{
                    padding: 8,
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <input
                    style={inputStyle}
                    value={pr.name}
                    onChange={(e) => savePromos(promos.map((x) => (x.id === pr.id ? { ...x, name: e.target.value } : x)))}
                  />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <select
                      style={inputStyle}
                      value={pr.category}
                      onChange={(e) =>
                        savePromos(promos.map((x) => (x.id === pr.id ? { ...x, category: e.target.value as PromoPricingRule["category"] } : x)))
                      }
                    >
                      {TICKET_CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      style={inputStyle}
                      value={pr.value}
                      onChange={(e) => savePromos(promos.map((x) => (x.id === pr.id ? { ...x, value: Number(e.target.value) || 0 } : x)))}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: "#94a3b8" }}>
                      {pr.discount_type === "percent_off" ? `${pr.value}% off` : formatRwf(pr.value)} · {pr.target_item_ids.length || "All"} items
                    </span>
                    <button
                      type="button"
                      className="web-button"
                      style={btnSm}
                      onClick={() => savePromos(promos.filter((x) => x.id !== pr.id))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {rightTab === "room" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
              <label style={lblStyle}>
                Room Width (meters)
                <input
                  type="number"
                  min={8}
                  max={250}
                  style={inputStyle}
                  value={dims.width_meters}
                  onChange={(e) => updateRoomDims({ width_meters: Math.max(8, Number(e.target.value) || 20) })}
                />
              </label>
              <label style={lblStyle}>
                Room Depth (meters)
                <input
                  type="number"
                  min={8}
                  max={250}
                  style={inputStyle}
                  value={dims.depth_meters}
                  onChange={(e) => updateRoomDims({ depth_meters: Math.max(8, Number(e.target.value) || 20) })}
                />
              </label>
              <label style={lblStyle}>
                Ceiling Height (meters)
                <input
                  type="number"
                  min={3}
                  max={40}
                  style={inputStyle}
                  value={dims.ceiling_meters}
                  onChange={(e) => updateRoomDims({ ceiling_meters: Math.max(3, Number(e.target.value) || 6) })}
                />
              </label>
              <label style={lblStyle}>
                Grid Snap Step (%)
                <input
                  type="number"
                  min={1}
                  max={10}
                  style={inputStyle}
                  value={dims.grid_step}
                  onChange={(e) => updateRoomDims({ grid_step: Math.max(1, Number(e.target.value) || 2) })}
                />
              </label>
              <div style={{ padding: 10, borderRadius: 10, background: "rgba(255,255,255,0.04)", fontSize: 11.5, color: "#cbd5e1" }}>
                <div>Total Objects: <strong>{layout.items.length}</strong></div>
                <div>Bookable Tables/Zones: <strong>{summary.total_bookable}</strong></div>
                <div>Total Capacity: <strong>{summary.total_seats} seats</strong></div>
                <div>Floor Area: <strong>{dims.width_meters * dims.depth_meters} m²</strong></div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Save Reusable Template Modal */}
      {templateModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(0,0,0,0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 440,
              borderRadius: 18,
              background: "#141824",
              border: "1px solid rgba(255,255,255,0.14)",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h3 style={{ margin: 0 }}>Save to My Venue Designs</h3>
            <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>
              Reusable templates stay separate from event bookings and payments, so you can import them into any future event.
            </p>
            <label style={lblStyle}>
              Template Name
              <input style={inputStyle} value={tplName} onChange={(e) => setTplName(e.target.value)} />
            </label>
            <label style={lblStyle}>
              Venue Category
              <select
                style={inputStyle}
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value as VenueTemplateCategory)}
              >
                <option value="general">General</option>
                <option value="restaurant">Restaurant</option>
                <option value="lounge">Lounge / Club</option>
                <option value="hotel">Hotel Ballroom</option>
                <option value="wedding">Wedding Hall</option>
                <option value="conference">Conference Room</option>
                <option value="concert">Concert Venue</option>
                <option value="festival">Festival Grounds</option>
                <option value="arena">Arena</option>
                <option value="stadium">Stadium</option>
              </select>
            </label>
            <label style={lblStyle}>
              Description (optional)
              <textarea rows={2} style={inputStyle} value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="web-button" onClick={() => setTemplateModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="web-cta" disabled={saving || !tplName.trim()} onClick={() => void handleSaveAsTemplate()}>
                {saving ? "Saving…" : "Save Template"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const btnSm: React.CSSProperties = {
  padding: "5px 9px",
  fontSize: 11.5,
  borderRadius: 8,
};

const lblStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  fontSize: 11.5,
  color: "#cbd5e1",
  fontWeight: 600,
};

const inputStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.14)",
  color: "#f8fafc",
  borderRadius: 8,
  padding: "6px 8px",
  fontSize: 12.5,
  width: "100%",
};
