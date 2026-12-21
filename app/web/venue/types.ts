export type VenueTemplateId =
  | "club_vip"
  | "concert_stage"
  | "gala_banquet"
  | "conference"
  | "restaurant"
  | "lounge"
  | "hotel_ballroom"
  | "wedding_hall"
  | "festival"
  | "arena"
  | "stadium"
  | "blank";

export type VenueTemplateCategory =
  | "general"
  | "restaurant"
  | "lounge"
  | "hotel"
  | "wedding"
  | "conference"
  | "concert"
  | "festival"
  | "arena"
  | "stadium";

export type VenueItemKind =
  | "round_table"
  | "square_table"
  | "rect_table"
  | "chair"
  | "seat_row"
  | "vip_booth"
  | "vvip_section"
  | "conference_table"
  | "standing_zone"
  | "stage"
  | "platform"
  | "dance_floor"
  | "dj_booth"
  | "entrance"
  | "emergency_exit"
  | "toilet"
  | "bar"
  | "kitchen"
  | "registration"
  | "sound_booth"
  | "lighting_rig"
  | "camera_position"
  | "exhibition_booth"
  | "wall"
  | "decoration"
  | "custom_object";

export type VenueItemShape = "round" | "square" | "rectangle" | "polygon" | "custom";
export type VenueBookMode = "table" | "seat" | "variable";
export type VenueElevation = 0 | 1 | 2 | 3;

export type VenueAvailabilityStatus =
  | "available"
  | "selected"
  | "temporarily_reserved"
  | "payment_pending"
  | "sold"
  | "cancelled"
  | "refunded"
  | "blocked";

export type EventSeatingMode = "standard" | "reserved" | "mixed";

export type TicketTierCategory =
  | "early_bird"
  | "regular"
  | "vip"
  | "vvip"
  | "student"
  | "corporate"
  | "group"
  | "custom";

export interface VenueSeatNode {
  id: string;
  venue_item_id: string;
  seat_code: string;
  seat_number: number;
  label: string;
  row_label: string | null;
  section_name: string | null;
  x: number;
  y: number;
  tier_id: string | null;
  price_minor: string | null;
  status: "available" | "blocked" | "sold";
  availability_status: VenueAvailabilityStatus;
}

export interface VenueLayoutItem {
  id: string;
  client_key: string | null;
  object_code: string | null;
  section_name: string | null;
  kind: VenueItemKind;
  shape: VenueItemShape;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  elevation: VenueElevation;
  bookable: boolean;
  book_mode: VenueBookMode;
  seats: number;
  min_seats: number;
  sold_seats: number;
  held_seats: number;
  pending_payment_seats: number;
  available_seats: number;
  is_sold_out: boolean;
  is_blocked: boolean;
  is_locked: boolean;
  layer_index: number;
  group_id: string | null;
  availability_status: VenueAvailabilityStatus;
  price_minor: string;
  currency: string;
  tier_id: string | null;
  perk: string | null;
  description: string | null;
  meta: Record<string, unknown>;
  seat_nodes?: VenueSeatNode[];
}

export interface VenueDimensions {
  width_meters: number;
  depth_meters: number;
  ceiling_meters: number;
  grid_step: number;
}

export interface PromoPricingRule {
  id: string;
  name: string;
  category: TicketTierCategory;
  discount_type: "fixed_price" | "percent_off";
  value: number;
  starts_at: string;
  ends_at: string;
  target_item_ids: string[];
  target_sections: string[];
  active: boolean;
}

export interface VenueLayout {
  id: string;
  event_id: string;
  name: string;
  template_id: VenueTemplateId;
  aspect_ratio: number;
  version: number;
  layout_meta: Record<string, unknown>;
  items: VenueLayoutItem[];
  summary: {
    total_bookable: number;
    available_tables: number;
    total_seats: number;
    available_seats: number;
    sold_seats: number;
    held_seats: number;
    blocked_seats: number;
    lowest_price_minor: string | null;
  };
  updated_at?: string;
}

export interface SavedVenueTemplate {
  id: string;
  owner_id: string;
  organisation_id: string | null;
  name: string;
  category: VenueTemplateCategory;
  description: string | null;
  template_id: VenueTemplateId;
  aspect_ratio: number;
  total_capacity: number;
  layout_meta: Record<string, unknown>;
  items: VenueLayoutItem[];
  created_at: string;
  updated_at: string;
}

export interface TicketTier {
  id: string;
  event_id?: string;
  name: string;
  category: TicketTierCategory;
  description: string | null;
  price_minor: string;
  currency: string;
  capacity: number | null;
  sold_count?: number;
  held_count?: number;
  available_count?: number | null;
  per_order_max: number;
  position?: number;
  is_active: boolean;
  sales_start_at: string | null;
  sales_end_at: string | null;
}

export interface EventTicketingConfig {
  id: string;
  event_id: string;
  mode: "in_app" | "external";
  seating_mode: EventSeatingMode;
  rsvp_enabled: boolean;
  currency: string;
  tiers: TicketTier[];
  updated_at?: string;
}

export interface TicketHold {
  id: string;
  event_id: string;
  tier_id: string | null;
  table_id: string | null;
  seat_ids: string[];
  quantity: number;
  expires_at: string;
  order_id: string | null;
  released_at: string | null;
  created_at: string;
}

export interface TicketOrder {
  id: string;
  order_code: string;
  event_id: string;
  user_id: string;
  tier_id: string | null;
  tier_name: string;
  table_id: string | null;
  section_name: string | null;
  table_label: string | null;
  seat_ids: string[];
  seat_labels: string[];
  quantity: number;
  unit_price_minor: string;
  total_price_minor: string;
  currency: string;
  payment_method: "mtn_momo" | "airtel_money" | "free";
  payment_intent_id: string | null;
  delivery_email: string | null;
  attendee_phone: string | null;
  guest_names: string[];
  status: string;
  expires_at: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  refund_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface TicketPass {
  id: string;
  order_id: string;
  order_code?: string;
  event_id: string;
  user_id: string;
  tier_id: string | null;
  tier_name: string;
  table_id: string | null;
  section_name: string | null;
  table_label: string | null;
  table_number: string | null;
  seat_id: string | null;
  seat_label: string | null;
  ticket_code: string;
  qr_payload: string;
  attendee_name: string;
  attendee_email: string | null;
  unit_price_minor: string;
  currency: string;
  status: "issued" | "checked_in" | "cancelled";
  payment_status?: string;
  payment_method?: string;
  assigned_gate_label?: string | null;
  checked_in_at: string | null;
  created_at: string;
  event?: {
    event_id: string;
    title: string;
    start_date: string;
    time: string;
    end_date: string | null;
    end_time: string | null;
    location: string;
    cover_image: string | null;
  };
}

export interface VenueDashboardStats {
  currency: string;
  total_capacity: number;
  available_seats: number;
  sold_seats: number;
  held_seats: number;
  pending_payment_seats: number;
  blocked_seats: number;
  total_tables: number;
  sold_tables: number;
  pending_payments_count: number;
  cancelled_bookings_count: number;
  refunded_bookings_count: number;
  checked_in_count: number;
  total_revenue_minor: string;
  revenue_by_category: Array<{
    category: string;
    tier_name: string;
    tickets_sold: number;
    revenue_minor: string;
  }>;
  sales_by_section: Array<{
    section_name: string;
    total_seats: number;
    sold_seats: number;
    available_seats: number;
    revenue_minor: string;
  }>;
  bookings: Array<{
    order_id: string;
    order_code: string;
    customer_name: string;
    customer_email: string | null;
    customer_phone: string | null;
    tier_name: string;
    ticket_category: string;
    table_id: string | null;
    section_name: string | null;
    table_label: string | null;
    seat_labels: string[];
    quantity: number;
    total_price_minor: string;
    currency: string;
    payment_method: string;
    status: string;
    checked_in_count: number;
    paid_at: string | null;
    refunded_at: string | null;
    created_at: string;
  }>;
}

export const AVAILABILITY_META: Record<
  VenueAvailabilityStatus,
  { label: string; short: string; color: string; bg: string; symbol: string }
> = {
  available: {
    label: "Available",
    short: "Open",
    color: "#22C55E",
    bg: "rgba(34, 197, 94, 0.16)",
    symbol: "●",
  },
  selected: {
    label: "Selected",
    short: "Yours",
    color: "#F5B82E",
    bg: "rgba(245, 184, 46, 0.24)",
    symbol: "★",
  },
  temporarily_reserved: {
    label: "Temporarily Reserved",
    short: "Held",
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.18)",
    symbol: "◷",
  },
  payment_pending: {
    label: "Payment Pending",
    short: "Pending",
    color: "#FB923C",
    bg: "rgba(251, 146, 60, 0.18)",
    symbol: "⧗",
  },
  sold: {
    label: "Sold & Paid",
    short: "Sold",
    color: "#EF4444",
    bg: "rgba(239, 68, 68, 0.18)",
    symbol: "✕",
  },
  cancelled: {
    label: "Cancelled",
    short: "Void",
    color: "#94A3B8",
    bg: "rgba(148, 163, 184, 0.18)",
    symbol: "⊘",
  },
  refunded: {
    label: "Refunded",
    short: "Refund",
    color: "#A855F7",
    bg: "rgba(168, 85, 247, 0.18)",
    symbol: "↺",
  },
  blocked: {
    label: "Blocked",
    short: "Locked",
    color: "#64748B",
    bg: "rgba(100, 116, 139, 0.26)",
    symbol: "■",
  },
};

export const TICKET_CATEGORY_OPTIONS: Array<{
  value: TicketTierCategory;
  label: string;
  color: string;
}> = [
  { value: "early_bird", label: "Early Bird", color: "#38BDF8" },
  { value: "regular", label: "Regular", color: "#22C55E" },
  { value: "vip", label: "VIP", color: "#F5B82E" },
  { value: "vvip", label: "VVIP", color: "#F97316" },
  { value: "student", label: "Student", color: "#A855F7" },
  { value: "corporate", label: "Corporate", color: "#0EA5E9" },
  { value: "group", label: "Group", color: "#EC4899" },
  { value: "custom", label: "Custom", color: "#94A3B8" },
];
