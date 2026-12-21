import type {
  VenueBookMode,
  VenueDimensions,
  VenueElevation,
  VenueItemKind,
  VenueItemShape,
  VenueLayout,
  VenueLayoutItem,
  VenueTemplateCategory,
  VenueTemplateId,
} from "./types";

export interface PaletteToolDef {
  kind: VenueItemKind;
  label: string;
  group: "Seating & Tables" | "Stage & Spaces" | "Facilities" | "Production & Decor";
  shape: VenueItemShape;
  width: number;
  height: number;
  elevation: VenueElevation;
  bookable: boolean;
  book_mode: VenueBookMode;
  seats: number;
  price_minor: string;
  section_name: string | null;
  code_prefix: string;
}

export const VENUE_PALETTE_TOOLS: PaletteToolDef[] = [
  // Seating & Tables
  { kind: "round_table", label: "Round Table", group: "Seating & Tables", shape: "round", width: 10, height: 10, elevation: 0, bookable: true, book_mode: "table", seats: 6, price_minor: "120000", section_name: "Main Hall", code_prefix: "RT" },
  { kind: "square_table", label: "Square Table", group: "Seating & Tables", shape: "square", width: 9, height: 9, elevation: 0, bookable: true, book_mode: "table", seats: 4, price_minor: "80000", section_name: "Main Hall", code_prefix: "ST" },
  { kind: "rect_table", label: "Rect Table", group: "Seating & Tables", shape: "rectangle", width: 14, height: 7, elevation: 0, bookable: true, book_mode: "table", seats: 8, price_minor: "160000", section_name: "Banquet", code_prefix: "BT" },
  { kind: "chair", label: "Single Chair", group: "Seating & Tables", shape: "round", width: 3.8, height: 3.8, elevation: 0, bookable: true, book_mode: "seat", seats: 1, price_minor: "15000", section_name: "General", code_prefix: "C" },
  { kind: "seat_row", label: "Seating Row", group: "Seating & Tables", shape: "rectangle", width: 32, height: 4.5, elevation: 0, bookable: true, book_mode: "seat", seats: 10, price_minor: "20000", section_name: "Theater", code_prefix: "R" },
  { kind: "vip_booth", label: "VIP Booth", group: "Seating & Tables", shape: "rectangle", width: 15, height: 11, elevation: 1, bookable: true, book_mode: "table", seats: 6, price_minor: "300000", section_name: "VIP Deck", code_prefix: "VIP" },
  { kind: "vvip_section", label: "VVIP Lounge", group: "Seating & Tables", shape: "rectangle", width: 18, height: 12, elevation: 1, bookable: true, book_mode: "variable", seats: 10, price_minor: "60000", section_name: "VVIP Deck", code_prefix: "VVIP" },
  { kind: "conference_table", label: "Conference", group: "Seating & Tables", shape: "rectangle", width: 22, height: 9, elevation: 0, bookable: true, book_mode: "seat", seats: 12, price_minor: "25000", section_name: "Boardroom", code_prefix: "CONF" },
  { kind: "standing_zone", label: "Standing GA", group: "Seating & Tables", shape: "rectangle", width: 28, height: 16, elevation: 0, bookable: true, book_mode: "seat", seats: 100, price_minor: "10000", section_name: "General Admission", code_prefix: "GA" },
  { kind: "exhibition_booth", label: "Expo Booth", group: "Seating & Tables", shape: "square", width: 10, height: 10, elevation: 0, bookable: true, book_mode: "table", seats: 2, price_minor: "150000", section_name: "Expo Floor", code_prefix: "EX" },
  // Stage & Spaces
  { kind: "stage", label: "Main Stage", group: "Stage & Spaces", shape: "rectangle", width: 42, height: 14, elevation: 2, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "STG" },
  { kind: "platform", label: "Platform", group: "Stage & Spaces", shape: "rectangle", width: 22, height: 10, elevation: 1, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "PLT" },
  { kind: "dance_floor", label: "Dance Floor", group: "Stage & Spaces", shape: "rectangle", width: 26, height: 20, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "DF" },
  { kind: "dj_booth", label: "DJ Booth", group: "Stage & Spaces", shape: "rectangle", width: 12, height: 7, elevation: 2, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "DJ" },
  // Facilities
  { kind: "entrance", label: "Entrance", group: "Facilities", shape: "rectangle", width: 12, height: 4, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "ENT" },
  { kind: "emergency_exit", label: "Emergency Exit", group: "Facilities", shape: "rectangle", width: 10, height: 4, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "EXIT" },
  { kind: "bar", label: "Bar", group: "Facilities", shape: "rectangle", width: 18, height: 6, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "BAR" },
  { kind: "kitchen", label: "Kitchen", group: "Facilities", shape: "rectangle", width: 16, height: 10, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "KTC" },
  { kind: "toilet", label: "Restrooms", group: "Facilities", shape: "rectangle", width: 12, height: 8, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "WC" },
  { kind: "registration", label: "Registration", group: "Facilities", shape: "rectangle", width: 16, height: 6, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "REG" },
  // Production & Decor
  { kind: "sound_booth", label: "Sound / FOH", group: "Production & Decor", shape: "rectangle", width: 10, height: 7, elevation: 1, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "FOH" },
  { kind: "lighting_rig", label: "Lighting Rig", group: "Production & Decor", shape: "rectangle", width: 14, height: 4, elevation: 3, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "LGT" },
  { kind: "camera_position", label: "Camera", group: "Production & Decor", shape: "round", width: 5, height: 5, elevation: 1, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "CAM" },
  { kind: "wall", label: "Wall / Divider", group: "Production & Decor", shape: "rectangle", width: 24, height: 2, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "W" },
  { kind: "decoration", label: "Decor / Plant", group: "Production & Decor", shape: "round", width: 5, height: 5, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "DEC" },
  { kind: "custom_object", label: "Custom Object", group: "Production & Decor", shape: "custom", width: 10, height: 10, elevation: 0, bookable: false, book_mode: "table", seats: 0, price_minor: "0", section_name: null, code_prefix: "OBJ" },
];

export function makeItemFromTool(
  tool: PaletteToolDef,
  existingItems: VenueLayoutItem[],
  coords?: { x: number; y: number },
): VenueLayoutItem {
  const count = existingItems.filter((i) => i.kind === tool.kind).length + 1;
  const id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const x = coords?.x ?? Math.min(86, Math.max(14, 24 + ((count * 13) % 56)));
  const y = coords?.y ?? Math.min(84, Math.max(18, 28 + ((count * 11) % 48)));
  return {
    id,
    client_key: id,
    object_code: `${tool.code_prefix}-${count}`,
    section_name: tool.section_name,
    kind: tool.kind,
    shape: tool.shape,
    label: `${tool.label} ${count}`,
    x,
    y,
    width: tool.width,
    height: tool.height,
    rotation: 0,
    elevation: tool.elevation,
    bookable: tool.bookable,
    book_mode: tool.book_mode,
    seats: tool.seats,
    min_seats: 1,
    sold_seats: 0,
    held_seats: 0,
    pending_payment_seats: 0,
    available_seats: tool.bookable ? tool.seats : 0,
    is_sold_out: false,
    is_blocked: false,
    is_locked: false,
    layer_index: tool.elevation,
    group_id: null,
    availability_status: "available",
    price_minor: tool.price_minor,
    currency: "RWF",
    tier_id: null,
    perk: null,
    description: null,
    meta: {},
  };
}

export function snapValue(value: number, gridStep: number, enabled: boolean): number {
  if (!enabled || gridStep <= 0) return Number(value.toFixed(2));
  return Number((Math.round(value / gridStep) * gridStep).toFixed(2));
}

export function clampCoord(v: number, min = 2, max = 98): number {
  return Math.max(min, Math.min(max, v));
}

export function computeChairPositions(item: VenueLayoutItem): Array<{ x: number; y: number; seatNumber: number }> {
  if (!item.bookable || item.seats <= 0 || item.kind === "standing_zone") return [];
  const count = Math.min(item.seats, 36);
  const rad = (item.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rot = (dx: number, dy: number) => ({
    x: item.x + dx * cos - dy * sin,
    y: item.y + dx * sin + dy * cos,
  });

  if (item.kind === "chair") {
    return [{ x: item.x, y: item.y, seatNumber: 1 }];
  }

  const pts: Array<{ x: number; y: number; seatNumber: number }> = [];
  if (item.kind === "seat_row") {
    const startX = -item.width / 2 + 1.2;
    const span = Math.max(0, item.width - 2.4);
    for (let i = 0; i < count; i++) {
      const dx = count === 1 ? 0 : startX + (span * i) / (count - 1);
      const p = rot(dx, 0);
      pts.push({ ...p, seatNumber: i + 1 });
    }
    return pts;
  }

  if (item.shape === "round" || item.kind === "round_table") {
    const rx = item.width / 2 + 1.6;
    const ry = item.height / 2 + 1.6;
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count - Math.PI / 2;
      const p = rot(Math.cos(a) * rx, Math.sin(a) * ry);
      pts.push({ ...p, seatNumber: i + 1 });
    }
    return pts;
  }

  const top = Math.ceil(count / 2);
  const bot = count - top;
  const dy = item.height / 2 + 1.5;
  for (let i = 0; i < top; i++) {
    const dx = top === 1 ? 0 : -item.width / 2 + ((i + 0.5) * item.width) / top;
    pts.push({ ...rot(dx, -dy), seatNumber: i + 1 });
  }
  for (let i = 0; i < bot; i++) {
    const dx = bot === 1 ? 0 : -item.width / 2 + ((i + 0.5) * item.width) / bot;
    pts.push({ ...rot(dx, dy), seatNumber: top + i + 1 });
  }
  return pts;
}

export function detectOverlaps(items: VenueLayoutItem[]): Set<string> {
  const overlapping = new Set<string>();
  const active = items.filter((i) => i.kind !== "dance_floor" && i.kind !== "lighting_rig" && i.kind !== "standing_zone");
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (a.elevation !== b.elevation) continue;
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      if (dx < (a.width + b.width) * 0.44 && dy < (a.height + b.height) * 0.44) {
        overlapping.add(a.id);
        overlapping.add(b.id);
      }
    }
  }
  return overlapping;
}

export function alignItems(
  items: VenueLayoutItem[],
  selectedIds: Set<string>,
  mode: "left" | "centerX" | "right" | "top" | "centerY" | "bottom" | "distributeH" | "distributeV",
): VenueLayoutItem[] {
  const targets = items.filter((i) => selectedIds.has(i.id) && !i.is_locked);
  if (targets.length < 2) return items;

  const updates = new Map<string, Partial<VenueLayoutItem>>();
  if (mode === "left") {
    const min = Math.min(...targets.map((t) => t.x - t.width / 2));
    targets.forEach((t) => updates.set(t.id, { x: Number((min + t.width / 2).toFixed(2)) }));
  } else if (mode === "right") {
    const max = Math.max(...targets.map((t) => t.x + t.width / 2));
    targets.forEach((t) => updates.set(t.id, { x: Number((max - t.width / 2).toFixed(2)) }));
  } else if (mode === "centerX") {
    const avg = targets.reduce((s, t) => s + t.x, 0) / targets.length;
    targets.forEach((t) => updates.set(t.id, { x: Number(avg.toFixed(2)) }));
  } else if (mode === "top") {
    const min = Math.min(...targets.map((t) => t.y - t.height / 2));
    targets.forEach((t) => updates.set(t.id, { y: Number((min + t.height / 2).toFixed(2)) }));
  } else if (mode === "bottom") {
    const max = Math.max(...targets.map((t) => t.y + t.height / 2));
    targets.forEach((t) => updates.set(t.id, { y: Number((max - t.height / 2).toFixed(2)) }));
  } else if (mode === "centerY") {
    const avg = targets.reduce((s, t) => s + t.y, 0) / targets.length;
    targets.forEach((t) => updates.set(t.id, { y: Number(avg.toFixed(2)) }));
  } else if (mode === "distributeH" && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.x - b.x);
    const first = sorted[0].x;
    const last = sorted[sorted.length - 1].x;
    const step = (last - first) / (sorted.length - 1);
    sorted.forEach((t, idx) => updates.set(t.id, { x: Number((first + step * idx).toFixed(2)) }));
  } else if (mode === "distributeV" && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.y - b.y);
    const first = sorted[0].y;
    const last = sorted[sorted.length - 1].y;
    const step = (last - first) / (sorted.length - 1);
    sorted.forEach((t, idx) => updates.set(t.id, { y: Number((first + step * idx).toFixed(2)) }));
  }

  return items.map((i) => (updates.has(i.id) ? { ...i, ...updates.get(i.id)! } : i));
}

export function autoNumberBookables(items: VenueLayoutItem[]): VenueLayoutItem[] {
  const counters: Record<string, number> = {};
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const codeMap = new Map<string, { code: string; label: string }>();
  for (const item of sorted) {
    if (!item.bookable) continue;
    const prefix =
      item.kind === "vip_booth"
        ? "VIP"
        : item.kind === "vvip_section"
          ? "VVIP"
          : item.kind === "seat_row"
            ? "ROW"
            : item.kind === "standing_zone"
              ? "GA"
              : "T";
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    const n = counters[prefix];
    codeMap.set(item.id, {
      code: `${prefix}-${n}`,
      label:
        prefix === "ROW"
          ? `Row ${String.fromCharCode(64 + ((n - 1) % 26) + 1)}`
          : prefix === "VIP"
            ? `VIP Booth ${n}`
            : prefix === "VVIP"
              ? `VVIP Lounge ${n}`
              : prefix === "GA"
                ? `Standing Zone ${n}`
                : `Table ${n}`,
    });
  }
  return items.map((i) => {
    const next = codeMap.get(i.id);
    return next ? { ...i, object_code: next.code, label: next.label } : i;
  });
}

export function computeDistanceMeters(
  a: { x: number; y: number },
  b: { x: number; y: number },
  dims: VenueDimensions,
): number {
  const dx = ((b.x - a.x) / 100) * dims.width_meters;
  const dy = ((b.y - a.y) / 100) * dims.depth_meters;
  return Number(Math.hypot(dx, dy).toFixed(2));
}

export function summarizeItems(items: VenueLayoutItem[]): VenueLayout["summary"] {
  let total_bookable = 0;
  let available_tables = 0;
  let total_seats = 0;
  let available_seats = 0;
  let sold_seats = 0;
  let held_seats = 0;
  let blocked_seats = 0;
  let lowest: bigint | null = null;

  for (const it of items) {
    if (!it.bookable) continue;
    total_bookable += 1;
    total_seats += it.seats;
    if (it.is_blocked) {
      blocked_seats += it.seats;
      continue;
    }
    const avail =
      it.book_mode === "table" || it.book_mode === "variable"
        ? it.sold_seats > 0 || it.held_seats > 0
          ? 0
          : it.seats
        : Math.max(0, it.seats - it.sold_seats - it.held_seats);
    sold_seats += Math.min(it.seats, it.sold_seats);
    held_seats += Math.min(Math.max(0, it.seats - it.sold_seats), it.held_seats);
    available_seats += avail;
    if (avail > 0) available_tables += 1;
    try {
      const p = BigInt(it.price_minor || "0");
      if (p > BigInt(0) && (lowest === null || p < lowest)) lowest = p;
    } catch {}
  }

  return {
    total_bookable,
    available_tables,
    total_seats,
    available_seats,
    sold_seats,
    held_seats,
    blocked_seats,
    lowest_price_minor: lowest !== null ? lowest.toString(10) : null,
  };
}

export interface VenuePresetSpec {
  template_id: VenueTemplateId;
  category: VenueTemplateCategory;
  name: string;
  subtitle: string;
  dimensions: VenueDimensions;
  buildItems: () => VenueLayoutItem[];
}

function item(
  id: string,
  kind: VenueItemKind,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: Partial<VenueLayoutItem> = {},
): VenueLayoutItem {
  const bookable = opts.bookable ?? ["round_table", "square_table", "rect_table", "chair", "seat_row", "vip_booth", "vvip_section", "conference_table", "standing_zone", "exhibition_booth"].includes(kind);
  const seats = opts.seats ?? (bookable ? 6 : 0);
  return {
    id,
    client_key: id,
    object_code: opts.object_code ?? id.toUpperCase(),
    section_name: opts.section_name ?? (bookable ? "Main Hall" : null),
    kind,
    shape: opts.shape ?? (kind === "round_table" || kind === "chair" ? "round" : kind === "square_table" ? "square" : "rectangle"),
    label,
    x,
    y,
    width: w,
    height: h,
    rotation: opts.rotation ?? 0,
    elevation: opts.elevation ?? (kind === "stage" || kind === "dj_booth" ? 2 : kind === "vip_booth" || kind === "vvip_section" ? 1 : 0),
    bookable,
    book_mode: opts.book_mode ?? (kind === "seat_row" || kind === "standing_zone" || kind === "chair" ? "seat" : "table"),
    seats,
    min_seats: opts.min_seats ?? 1,
    sold_seats: 0,
    held_seats: 0,
    pending_payment_seats: 0,
    available_seats: bookable ? seats : 0,
    is_sold_out: false,
    is_blocked: false,
    is_locked: false,
    layer_index: opts.layer_index ?? 0,
    group_id: null,
    availability_status: "available",
    price_minor: opts.price_minor ?? (bookable ? "100000" : "0"),
    currency: "RWF",
    tier_id: null,
    perk: opts.perk ?? null,
    description: opts.description ?? null,
    meta: {},
  };
}

export const BUILTIN_VENUE_PRESETS: VenuePresetSpec[] = [
  {
    template_id: "club_vip",
    category: "lounge",
    name: "Nightclub & VIP Lounge",
    subtitle: "DJ stage, dance floor, raised VVIP booths, bar & floor tables",
    dimensions: { width_meters: 28, depth_meters: 22, ceiling_meters: 6, grid_step: 2 },
    buildItems: () => [
      item("stage-1", "stage", "Main Stage & DJ", 50, 11, 44, 12, { elevation: 2 }),
      item("df-1", "dance_floor", "Dance Floor", 50, 44, 30, 24),
      item("vvip-1", "vvip_section", "VVIP Deck 1", 16, 30, 18, 13, { section_name: "VVIP Deck", seats: 10, book_mode: "table", price_minor: "500000", perk: "2 Premium Bottles + Priority Entry" }),
      item("vvip-2", "vvip_section", "VVIP Deck 2", 84, 30, 18, 13, { section_name: "VVIP Deck", seats: 10, book_mode: "table", price_minor: "500000", perk: "2 Premium Bottles + Priority Entry" }),
      item("vip-1", "vip_booth", "VIP Booth 1", 16, 54, 16, 11, { section_name: "VIP Terrace", seats: 6, price_minor: "250000" }),
      item("vip-2", "vip_booth", "VIP Booth 2", 84, 54, 16, 11, { section_name: "VIP Terrace", seats: 6, price_minor: "250000" }),
      item("t-1", "round_table", "Table 1", 34, 72, 10, 10, { section_name: "Main Floor", seats: 4, price_minor: "100000" }),
      item("t-2", "round_table", "Table 2", 50, 72, 10, 10, { section_name: "Main Floor", seats: 4, price_minor: "100000" }),
      item("t-3", "round_table", "Table 3", 66, 72, 10, 10, { section_name: "Main Floor", seats: 4, price_minor: "100000" }),
      item("bar-1", "bar", "Signature Bar", 20, 88, 22, 6),
      item("ent-1", "entrance", "Main Entrance", 52, 94, 14, 4),
      item("exit-1", "emergency_exit", "Emergency Exit", 88, 90, 10, 4),
    ],
  },
  {
    template_id: "gala_banquet",
    category: "wedding",
    name: "Wedding & Gala Banquet",
    subtitle: "Head stage, central dance floor & round banquet tables",
    dimensions: { width_meters: 36, depth_meters: 28, ceiling_meters: 7, grid_step: 2 },
    buildItems: () => [
      item("stage-1", "stage", "Head Table & Stage", 50, 10, 48, 11, { elevation: 2 }),
      item("df-1", "dance_floor", "Center Dance Floor", 50, 32, 24, 16),
      ...[22, 50, 78].flatMap((x, xi) =>
        [54, 74].map((y, yi) =>
          item(`bt-${xi * 2 + yi + 1}`, "round_table", `Banquet Table ${xi * 2 + yi + 1}`, x, y, 12, 12, {
            section_name: yi === 0 ? "Gold Banquet" : "Silver Banquet",
            seats: 8,
            book_mode: "seat",
            price_minor: yi === 0 ? "50000" : "35000",
          }),
        ),
      ),
      item("reg-1", "registration", "Welcome Desk", 22, 92, 18, 5),
      item("ent-1", "entrance", "Grand Entrance", 52, 94, 14, 4),
      item("bar-1", "bar", "Cocktail Bar", 82, 92, 18, 5),
    ],
  },
  {
    template_id: "conference",
    category: "conference",
    name: "Conference & Summit Hall",
    subtitle: "Keynote stage, numbered seating rows, VIP front rows & FOH",
    dimensions: { width_meters: 32, depth_meters: 26, ceiling_meters: 6, grid_step: 2 },
    buildItems: () => [
      item("stage-1", "stage", "Keynote Stage", 50, 11, 52, 12, { elevation: 2 }),
      ...["A", "B", "C", "D", "E"].map((letter, idx) =>
        item(`row-${letter}`, "seat_row", `Row ${letter}`, 50, 28 + idx * 10, 56, 5, {
          section_name: idx < 2 ? "VIP Front" : "Delegate Seating",
          seats: 14,
          book_mode: "seat",
          price_minor: idx < 2 ? "45000" : "20000",
        }),
      ),
      item("foh-1", "sound_booth", "AV & Sound Booth", 50, 82, 14, 7, { elevation: 1 }),
      item("reg-1", "registration", "Badge Check-In", 20, 92, 20, 5),
      item("ent-1", "entrance", "Hall Entrance", 50, 95, 14, 4),
      item("wc-1", "toilet", "Restrooms", 84, 92, 14, 6),
    ],
  },
  {
    template_id: "concert_stage",
    category: "concert",
    name: "Concert & Festival Arena",
    subtitle: "Concert stage, Golden Circle, General Admission & VIP decks",
    dimensions: { width_meters: 60, depth_meters: 48, ceiling_meters: 12, grid_step: 2 },
    buildItems: () => [
      item("stage-1", "stage", "Main Concert Stage", 50, 12, 58, 14, { elevation: 2 }),
      item("gc-1", "standing_zone", "Golden Circle Pit", 50, 34, 46, 16, { section_name: "Golden Circle", seats: 250, book_mode: "seat", price_minor: "35000" }),
      item("ga-1", "standing_zone", "General Admission Floor", 50, 60, 60, 22, { section_name: "General Admission", seats: 800, book_mode: "seat", price_minor: "15000" }),
      item("vip-l", "vip_booth", "VIP Deck West", 12, 42, 14, 24, { section_name: "VIP Deck", seats: 12, book_mode: "variable", min_seats: 2, price_minor: "60000" }),
      item("vip-r", "vip_booth", "VIP Deck East", 88, 42, 14, 24, { section_name: "VIP Deck", seats: 12, book_mode: "variable", min_seats: 2, price_minor: "60000" }),
      item("foh-1", "sound_booth", "FOH Sound & Light", 50, 80, 14, 8, { elevation: 1 }),
      item("bar-1", "bar", "Festival Bar West", 16, 86, 18, 6),
      item("bar-2", "bar", "Festival Bar East", 84, 86, 18, 6),
      item("ent-1", "entrance", "Main Gate", 50, 95, 18, 4),
    ],
  },
  {
    template_id: "restaurant",
    category: "restaurant",
    name: "Restaurant & Rooftop Dining",
    subtitle: "Intimate square/round tables, chef kitchen & cocktail bar",
    dimensions: { width_meters: 20, depth_meters: 16, ceiling_meters: 4, grid_step: 2 },
    buildItems: () => [
      item("bar-1", "bar", "Cocktail Bar", 24, 12, 26, 7),
      item("ktc-1", "kitchen", "Open Kitchen", 76, 12, 26, 9),
      item("t-1", "square_table", "Table 1", 22, 38, 10, 10, { section_name: "Window", seats: 2, price_minor: "40000" }),
      item("t-2", "round_table", "Table 2", 48, 38, 11, 11, { section_name: "Center", seats: 4, price_minor: "80000" }),
      item("t-3", "square_table", "Table 3", 76, 38, 10, 10, { section_name: "Terrace", seats: 4, price_minor: "80000" }),
      item("t-4", "rect_table", "Chef's Table", 34, 66, 18, 9, { section_name: "Private", seats: 8, book_mode: "variable", min_seats: 4, price_minor: "25000" }),
      item("t-5", "round_table", "Table 5", 70, 66, 12, 12, { section_name: "Terrace", seats: 6, price_minor: "120000" }),
      item("reg-1", "registration", "Host Stand", 50, 88, 14, 5),
      item("ent-1", "entrance", "Entrance", 50, 95, 12, 4),
    ],
  },
  {
    template_id: "blank",
    category: "general",
    name: "Blank Canvas",
    subtitle: "Start from scratch with an empty floor plan",
    dimensions: { width_meters: 30, depth_meters: 24, ceiling_meters: 6, grid_step: 2 },
    buildItems: () => [
      item("ent-1", "entrance", "Main Entrance", 50, 94, 14, 4),
    ],
  },
];

export function createEmptyLayout(
  eventId: string,
  preset: VenuePresetSpec = BUILTIN_VENUE_PRESETS[0],
): VenueLayout {
  const items = preset.buildItems();
  return {
    id: `draft-${eventId || "new"}`,
    event_id: eventId,
    name: preset.name,
    template_id: preset.template_id,
    aspect_ratio: Number((preset.dimensions.width_meters / preset.dimensions.depth_meters).toFixed(2)),
    version: 1,
    layout_meta: {
      dimensions: preset.dimensions,
      promo_pricing_rules: [],
    },
    items,
    summary: summarizeItems(items),
  };
}
