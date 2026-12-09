export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type Tokens = { accessToken: string; refreshToken: string };
export const profileUpdated = "eventis-profile-updated";
export const sessionChanged = "eventis-session-changed";
const access = "@eventis_jwt",
  refresh = "@eventis_refresh_token";

export function storeTokens(tokens: Tokens | null) {
  if (tokens) {
    localStorage.setItem(access, tokens.accessToken);
    localStorage.setItem(refresh, tokens.refreshToken);
  } else {
    localStorage.removeItem(access);
    localStorage.removeItem(refresh);
  }
  window.dispatchEvent(new Event(sessionChanged));
}
export const accessToken = () => localStorage.getItem(access);
let renewal: { token: string; result: Promise<void> } | undefined;

async function renew(token: string) {
  if (renewal?.token === token) return renewal.result;
  const result = (async () => {
    const res = await fetch("/api/v1/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: token }),
    });
    if (localStorage.getItem(refresh) !== token)
      throw new Error("Your session changed.");
    if (!res.ok) {
      if (res.status === 401) storeTokens(null);
      throw new RequestError(
        res.status,
        res.status === 401
          ? "Please sign in again."
          : "Could not refresh your session.",
      );
    }
    storeTokens(await res.json());
  })();
  renewal = { token, result };
  try {
    await result;
  } finally {
    if (renewal?.result === result) renewal = undefined;
  }
}

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const form = body instanceof FormData;
  const makeRequest = () => {
    const token = accessToken();
    const headers = new Headers();
    if (token) headers.set("Authorization", "Bearer " + token);
    if (body !== undefined && !form)
      headers.set("Content-Type", "application/json");
    return fetch("/api/v1" + path, {
      method,
      headers,
      cache: "no-store",
      body: form ? body : JSON.stringify(body),
    });
  };
  let res = await makeRequest();
  const token = localStorage.getItem(refresh);
  if (
    res.status === 401 &&
    token &&
    !path.startsWith("/auth/email/") &&
    path !== "/auth/logout"
  ) {
    await renew(token);
    res = await makeRequest();
  }
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    const fields = Object.entries(error.fields ?? {})
      .map(([name, reasons]) => name + ": " + String(reasons))
      .join(". ");
    throw new RequestError(
      res.status,
      fields || error.message || "The request failed. Please try again.",
    );
  }
  return res.status === 204
    ? (undefined as T)
    : res.text().then((s) => (s ? JSON.parse(s) : undefined));
}
export async function logout() {
  const refreshToken = localStorage.getItem(refresh);
  try {
    if (refreshToken) await api("/auth/logout", "POST", { refreshToken });
  } finally {
    storeTokens(null);
  }
}
export async function upload(file: File, purpose: string) {
  const data = new FormData();
  data.set("file", file);
  data.set("purpose", purpose);
  return api<{ id: string; key: string; url: string | null }>(
    "/uploads",
    "POST",
    data,
  );
}
