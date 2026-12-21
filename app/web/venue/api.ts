import { api, accessToken } from "../api";
import type {
  EventSeatingMode,
  EventTicketingConfig,
  SavedVenueTemplate,
  TicketHold,
  TicketOrder,
  TicketPass,
  TicketTier,
  VenueDashboardStats,
  VenueLayout,
  VenueLayoutItem,
  VenueTemplateCategory,
  VenueTemplateId,
} from "./types";

const DRAFT_PREFIX = "@eventis_web_venue_draft_v2:";

export function saveVenueDraftLocally(key: string, layout: VenueLayout): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      DRAFT_PREFIX + key,
      JSON.stringify({ savedAt: new Date().toISOString(), layout }),
    );
  } catch {}
}

export function loadVenueDraftLocally(
  key: string,
): { savedAt: string; layout: VenueLayout } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as { savedAt: string; layout: VenueLayout };
  } catch {
    return null;
  }
}

export function clearVenueDraftLocally(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DRAFT_PREFIX + key);
  } catch {}
}

function serializeItemsForBackend(items: VenueLayoutItem[]) {
  return items.map((item) => ({
    ...(item.id && /^[0-9a-f-]{36}$/i.test(item.id) ? { id: item.id } : {}),
    client_key: item.client_key ?? item.id,
    object_code: item.object_code,
    section_name: item.section_name,
    kind: item.kind,
    shape: item.shape,
    label: item.label,
    x: Number(item.x),
    y: Number(item.y),
    width: Number(item.width),
    height: Number(item.height),
    rotation: Number(item.rotation || 0),
    elevation: item.elevation,
    bookable: item.bookable,
    book_mode: item.book_mode,
    seats: Math.max(0, Math.trunc(item.seats)),
    min_seats: Math.max(1, Math.trunc(item.min_seats || 1)),
    price_minor: String(item.price_minor || "0"),
    currency: item.currency || "RWF",
    tier_id: item.tier_id && /^[0-9a-f-]{36}$/i.test(item.tier_id) ? item.tier_id : null,
    perk: item.perk,
    description: item.description,
    is_blocked: item.is_blocked,
    is_locked: item.is_locked,
    layer_index: Math.trunc(item.layer_index || 0),
    group_id: item.group_id,
    meta: item.meta ?? {},
  }));
}

// ---------- Ticketing Config ----------

export async function fetchEventTicketing(eventId: string): Promise<EventTicketingConfig | null> {
  try {
    const res = await api<{ ticketing: EventTicketingConfig }>(
      `/events/${encodeURIComponent(eventId)}/ticketing`,
    );
    return res.ticketing;
  } catch {
    return null;
  }
}

export async function saveEventTicketing(
  eventId: string,
  input: {
    mode: "in_app" | "external";
    seating_mode: EventSeatingMode;
    rsvp_enabled: boolean;
    currency: string;
    tiers: Array<Omit<TicketTier, "id"> & { id?: string }>;
  },
): Promise<EventTicketingConfig> {
  const res = await api<{ ticketing: EventTicketingConfig }>(
    `/events/${encodeURIComponent(eventId)}/ticketing`,
    "PUT",
    {
      mode: input.mode,
      seating_mode: input.seating_mode,
      rsvp_enabled: input.rsvp_enabled,
      currency: input.currency,
      tiers: input.tiers.map((t) => ({
        ...(t.id && /^[0-9a-f-]{36}$/i.test(t.id) ? { id: t.id } : {}),
        name: t.name,
        category: t.category,
        description: t.description,
        price_minor: String(t.price_minor || "0"),
        currency: t.currency || input.currency || "RWF",
        capacity: t.capacity,
        per_order_max: t.per_order_max || 10,
        is_active: t.is_active,
        sales_start_at: t.sales_start_at || null,
        sales_end_at: t.sales_end_at || null,
      })),
    },
  );
  return res.ticketing;
}

// ---------- Venue Layout ----------

export async function fetchVenueLayout(eventId: string): Promise<VenueLayout | null> {
  try {
    const res = await api<{ venue_layout: VenueLayout | null }>(
      `/events/${encodeURIComponent(eventId)}/venue-layout`,
    );
    return res.venue_layout;
  } catch {
    return null;
  }
}

export async function saveVenueLayout(
  eventId: string,
  layout: VenueLayout,
): Promise<VenueLayout> {
  const res = await api<{ venue_layout: VenueLayout }>(
    `/events/${encodeURIComponent(eventId)}/venue-layout`,
    "PUT",
    {
      name: layout.name,
      template_id: layout.template_id,
      aspect_ratio: layout.aspect_ratio,
      layout_meta: layout.layout_meta ?? {},
      items: serializeItemsForBackend(layout.items),
    },
  );
  return res.venue_layout;
}

export async function deleteVenueLayout(eventId: string): Promise<void> {
  await api<void>(`/events/${encodeURIComponent(eventId)}/venue-layout`, "DELETE");
}

export async function importTemplateToEvent(
  eventId: string,
  templateId: string,
  name?: string,
): Promise<VenueLayout> {
  const res = await api<{ venue_layout: VenueLayout }>(
    `/events/${encodeURIComponent(eventId)}/venue-layout/import-template`,
    "POST",
    { template_id: templateId, ...(name ? { name } : {}) },
  );
  return res.venue_layout;
}

export async function toggleVenueItemBlock(
  eventId: string,
  itemId: string,
  input: { is_blocked: boolean; seat_ids?: string[]; reason?: string },
): Promise<VenueLayoutItem> {
  const res = await api<{ item: VenueLayoutItem }>(
    `/events/${encodeURIComponent(eventId)}/venue-layout/items/${encodeURIComponent(itemId)}/block`,
    "PATCH",
    input,
  );
  return res.item;
}

// ---------- Reusable Templates ("My Venue Designs") ----------

export async function listVenueTemplates(params?: {
  category?: VenueTemplateCategory | "";
  search?: string;
}): Promise<SavedVenueTemplate[]> {
  const q = new URLSearchParams();
  if (params?.category) q.set("category", params.category);
  if (params?.search?.trim()) q.set("search", params.search.trim());
  const qs = q.toString() ? `?${q.toString()}` : "";
  const res = await api<{ templates: SavedVenueTemplate[] }>(`/venues/templates${qs}`);
  return res.templates;
}

export async function createVenueTemplate(input: {
  name: string;
  category: VenueTemplateCategory;
  description?: string | null;
  template_id: VenueTemplateId;
  aspect_ratio: number;
  layout_meta?: Record<string, unknown>;
  items: VenueLayoutItem[];
}): Promise<SavedVenueTemplate> {
  const res = await api<{ template: SavedVenueTemplate }>("/venues/templates", "POST", {
    name: input.name,
    category: input.category,
    description: input.description ?? null,
    template_id: input.template_id,
    aspect_ratio: input.aspect_ratio,
    layout_meta: input.layout_meta ?? {},
    items: serializeItemsForBackend(input.items),
  });
  return res.template;
}

export async function updateVenueTemplate(
  templateId: string,
  patch: {
    name?: string;
    category?: VenueTemplateCategory;
    description?: string | null;
    layout_meta?: Record<string, unknown>;
    items?: VenueLayoutItem[];
  },
): Promise<SavedVenueTemplate> {
  const res = await api<{ template: SavedVenueTemplate }>(
    `/venues/templates/${encodeURIComponent(templateId)}`,
    "PATCH",
    {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.layout_meta !== undefined ? { layout_meta: patch.layout_meta } : {}),
      ...(patch.items !== undefined ? { items: serializeItemsForBackend(patch.items) } : {}),
    },
  );
  return res.template;
}

export async function duplicateVenueTemplate(
  templateId: string,
  name?: string,
): Promise<SavedVenueTemplate> {
  const res = await api<{ template: SavedVenueTemplate }>(
    `/venues/templates/${encodeURIComponent(templateId)}/duplicate`,
    "POST",
    name ? { name } : {},
  );
  return res.template;
}

export async function deleteVenueTemplate(templateId: string): Promise<void> {
  await api<void>(`/venues/templates/${encodeURIComponent(templateId)}`, "DELETE");
}

// ---------- Atomic Holds, Checkout & Tickets ----------

export async function createTableHold(
  eventId: string,
  input: { table_id?: string; tier_id?: string; seat_ids?: string[]; quantity: number },
): Promise<TicketHold> {
  const res = await api<{ hold: TicketHold }>(
    `/events/${encodeURIComponent(eventId)}/table-holds`,
    "POST",
    input,
  );
  return res.hold;
}

export async function releaseTableHold(holdId: string): Promise<void> {
  await api<void>(`/table-holds/${encodeURIComponent(holdId)}`, "DELETE");
}

export async function checkoutBooking(input: {
  event_id: string;
  tier_id?: string;
  table_id?: string;
  section_name?: string;
  seat_ids?: string[];
  seat_labels?: string[];
  hold_id?: string;
  quantity: number;
  attendee_name?: string;
  guest_names?: string[];
  delivery_email?: string;
  attendee_phone?: string;
  payment_method?: "mtn_momo" | "airtel_money" | "free";
  idempotency_key: string;
}): Promise<{
  order: TicketOrder;
  passes: TicketPass[];
  payment_intent: {
    id: string;
    reference: string;
    status: string;
    amount_minor: string;
    currency: string;
    expires_at: string;
    failure_reason: string | null;
  } | null;
  message: string;
}> {
  return api("/bookings", "POST", input);
}

export async function pollOrderStatus(orderId: string): Promise<{
  order: TicketOrder;
  passes: TicketPass[];
  payment_intent: { status: string; failure_reason: string | null } | null;
  message: string;
}> {
  return api(`/bookings/orders/${encodeURIComponent(orderId)}/status`);
}

export async function listMyTicketPasses(): Promise<TicketPass[]> {
  const res = await api<{ passes: TicketPass[] }>("/bookings/me");
  return res.passes;
}

export async function getTicketPassById(passId: string): Promise<TicketPass> {
  const res = await api<{ pass: TicketPass }>(`/bookings/${encodeURIComponent(passId)}`);
  return res.pass;
}

export async function cancelTicketPass(passId: string): Promise<TicketPass> {
  const res = await api<{ pass: TicketPass }>(
    `/bookings/${encodeURIComponent(passId)}`,
    "DELETE",
  );
  return res.pass;
}

export function getPassPdfDownloadUrl(passId: string): string {
  const tok = accessToken();
  return `/api/v1/bookings/${encodeURIComponent(passId)}/pdf${tok ? `?token=${encodeURIComponent(tok)}` : ""}`;
}

// ---------- Organizer Dashboard & Refunds ----------

export async function fetchVenueDashboard(
  eventId: string,
  filters?: {
    category?: string;
    section?: string;
    booking_status?: string;
    payment_status?: string;
  },
): Promise<VenueDashboardStats> {
  const q = new URLSearchParams();
  if (filters?.category) q.set("category", filters.category);
  if (filters?.section) q.set("section", filters.section);
  if (filters?.booking_status) q.set("booking_status", filters.booking_status);
  if (filters?.payment_status) q.set("payment_status", filters.payment_status);
  const qs = q.toString() ? `?${q.toString()}` : "";
  const res = await api<{ dashboard: VenueDashboardStats }>(
    `/events/${encodeURIComponent(eventId)}/venue-dashboard${qs}`,
  );
  return res.dashboard;
}

export async function refundVenueOrder(
  eventId: string,
  orderId: string,
  reason: string,
): Promise<TicketOrder> {
  const res = await api<{ order: TicketOrder }>(
    `/events/${encodeURIComponent(eventId)}/bookings/${encodeURIComponent(orderId)}/refund`,
    "POST",
    { reason },
  );
  return res.order;
}

export function formatRwf(amountMinor: string | number | null | undefined, currency = "RWF"): string {
  const n = Number(amountMinor ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "Free";
  return `${currency} ${n.toLocaleString()}`;
}
