export const SCANNER_AUTH_TOKEN_KEY = "@eventis_web_scanner_auth_token";

export interface ScannerAssignedEvent {
  id: string;
  event_id: string;
  event_title: string;
  event_start_date: string;
  event_time: string;
  event_location: string;
  event_cover_image: string | null;
  gate_id: string | null;
  is_active: boolean;
}

export interface ScannerGate {
  id: string;
  event_id: string;
  name: string;
  code: string;
  zone_label: string | null;
  allow_reentry: boolean;
  status: string;
}

export interface ScannerStaffProfile {
  id: string;
  email: string;
  name: string;
  role: "TICKET_SCANNER";
  status: string;
  assigned_events: ScannerAssignedEvent[];
}

export interface ScannerSessionResponse {
  scanner_auth_token?: string;
  staff: ScannerStaffProfile;
  gates_by_event: Record<string, ScannerGate[]>;
}

export interface ScannerVerifyResponse {
  outcome:
    | "checked_in"
    | "checked_out"
    | "already_checked_in"
    | "not_checked_in"
    | "wrong_gate"
    | "gate_paused"
    | "pending_payment"
    | "failed_payment"
    | "refunded"
    | "cancelled"
    | "wrong_event"
    | "not_found";
  verified: boolean;
  payment_verified: boolean;
  check_in_recorded: boolean;
  is_reentry: boolean;
  reason: string;
  event_title: string | null;
  ticket: {
    ticket_code: string;
    attendee_name: string;
    tier_name: string;
    section_name?: string | null;
    table_label: string | null;
    table_number?: string | null;
    seat_label?: string | null;
    checked_in_at: string | null;
  } | null;
  gate_name: string | null;
  previous_gate_name: string | null;
  previous_check_in_at: string | null;
  suggested_gates: Array<{
    id: string;
    name: string;
    code: string;
    zone_label: string | null;
  }>;
  ticket_code: string | null;
}

export class ScannerApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getScannerToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SCANNER_AUTH_TOKEN_KEY);
}

export function setScannerToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(SCANNER_AUTH_TOKEN_KEY, token);
  else localStorage.removeItem(SCANNER_AUTH_TOKEN_KEY);
}

async function scannerRequest<T>(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; bearerToken?: string | null },
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const token = getScannerToken();
  if (token) headers["X-Scanner-Auth-Token"] = token;
  if (init.bearerToken) headers["Authorization"] = `Bearer ${init.bearerToken}`;

  const res = await fetch(`/api/v1${path}`, {
    method: init.method,
    headers,
    cache: "no-store",
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {}
  }

  if (!res.ok) {
    const msg =
      (typeof json.message === "string" && json.message) ||
      (typeof json.error === "object" &&
        json.error !== null &&
        typeof (json.error as { message?: unknown }).message === "string" &&
        String((json.error as { message: string }).message)) ||
      `Request failed (${res.status})`;
    throw new ScannerApiError(res.status, msg);
  }

  return json as T;
}

export async function loginScanner(
  email: string,
  password: string,
): Promise<ScannerSessionResponse> {
  const res = await scannerRequest<ScannerSessionResponse>("/scanner/auth/login", {
    method: "POST",
    body: { email: email.trim(), password },
  });
  if (res.scanner_auth_token) setScannerToken(res.scanner_auth_token);
  return res;
}

export async function acceptScannerInvite(
  token: string,
  password: string,
): Promise<ScannerSessionResponse> {
  const res = await scannerRequest<ScannerSessionResponse>(
    "/scanner/auth/accept-invite",
    {
      method: "POST",
      body: { token: token.trim(), password },
    },
  );
  if (res.scanner_auth_token) setScannerToken(res.scanner_auth_token);
  return res;
}

export async function exchangeExistingEventisSession(
  eventisJwt: string,
): Promise<ScannerSessionResponse> {
  const res = await scannerRequest<ScannerSessionResponse>(
    "/scanner/auth/exchange",
    {
      method: "POST",
      bearerToken: eventisJwt,
    },
  );
  if (res.scanner_auth_token) setScannerToken(res.scanner_auth_token);
  return res;
}

export async function getScannerMe(): Promise<ScannerSessionResponse> {
  return scannerRequest<ScannerSessionResponse>("/scanner/me", {
    method: "GET",
  });
}

export async function logoutScanner(): Promise<void> {
  try {
    await scannerRequest<void>("/scanner/auth/logout", { method: "POST" });
  } finally {
    setScannerToken(null);
  }
}

export async function verifyTicketScan(input: {
  eventId: string;
  rawQrOrCode: string;
  gateId?: string | null;
  mode?: "check_in" | "check_out";
}): Promise<ScannerVerifyResponse> {
  return scannerRequest<ScannerVerifyResponse>("/scanner/verify", {
    method: "POST",
    body: {
      event_id: input.eventId,
      qr_payload: input.rawQrOrCode.trim(),
      gate_id: input.gateId ?? null,
      mode: input.mode ?? "check_in",
      client_scan_id: `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    },
  });
}
