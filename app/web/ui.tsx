"use client";
import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { usePathname } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { accessToken, api, RequestError, sessionChanged } from "./api";

function subscribe(cb: () => void) {
  window.addEventListener(sessionChanged, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(sessionChanged, cb);
    window.removeEventListener("storage", cb);
  };
}
export function useToken() {
  return useSyncExternalStore(subscribe, accessToken, () => null);
}
export function Member({ children }: { children: ReactNode }) {
  const token = useToken();
  const path = usePathname();
  return token ? (
    children
  ) : (
    <section className="web-panel web-member-gate">
      <span className="web-gate-mark" aria-hidden="true">
        <Icon name={path.startsWith("/love") ? "heart" : "lock"} size={27} />
      </span>
      <h2>Sign in to continue</h2>
      <p className="web-muted">
        Sign in to access your Eventis account and join the community.
      </p>
      <Link
        className="web-cta"
        href={"/auth/login?next=" + encodeURIComponent(path)}
      >
        Log in
      </Link>{" "}
      <Link href={"/auth/register?next=" + encodeURIComponent(path)}>
        Create an account
      </Link>
    </section>
  );
}
export function useData<T>(path: string | null, version = 0) {
  const token = useToken();
  const [state, set] = useState<{
    path: string;
    token: string | null;
    version: number;
    value?: T;
    error?: RequestError;
  }>();
  useEffect(() => {
    if (!path) return;
    let current = true;
    api<T>(path).then(
      (value) => {
        if (current) set({ path, token, version, value });
      },
      (error) => {
        if (current) set({ path, token, version, error });
      },
    );
    return () => {
      current = false;
    };
  }, [path, token, version]);
  return state?.path === path &&
    state?.token === token &&
    (!state.error || state.version === version)
    ? state
    : undefined;
}
export function Result<T>({
  path,
  children,
  version = 0,
  unavailable,
}: {
  path: string;
  children: (value: T) => ReactNode;
  version?: number;
  unavailable?: string;
}) {
  const [retry, setRetry] = useState(0);
  const result = useData<T>(path, version + retry);
  if (!result)
    return (
      <div className="web-loading" role="status">
        <span aria-hidden="true" />
        <p>Loading…</p>
      </div>
    );
  if (result.error)
    return (
      <p role="alert">
        {result.error.status === 404 && unavailable
          ? unavailable
          : result.error.message}{" "}
        <button onClick={() => setRetry(retry + 1)}>Try again</button>
      </p>
    );
  return children(result.value as T);
}
export function ActionForm({
  children,
  submit,
  label,
  success,
  reset = false,
  icon,
}: {
  children?: ReactNode;
  submit: (f: FormData) => Promise<unknown>;
  label: string;
  success?: string;
  reset?: boolean;
  icon?: IconName;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return (
    <form
      className="web-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget;
        setBusy(true);
        setMessage("");
        try {
          await submit(new FormData(form));
          if (reset) form.reset();
          setMessage(success || "");
        } catch (error) {
          setMessage(
            error instanceof Error ? error.message : "Please try again.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button className="web-cta" disabled={busy}>
        {icon && <Icon name={icon} size={16} />} {busy ? "Please wait…" : label}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
export function Field({
  name,
  label,
  type = "text",
  required = true,
  defaultValue,
  accept,
  multiple,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  accept?: string;
  multiple?: boolean;
}) {
  return (
    <label>
      {label}
      {type === "textarea" ? (
        <textarea {...{ name, required, defaultValue }} rows={3} />
      ) : (
        <input {...{ name, type, required, defaultValue, accept, multiple }} />
      )}
    </label>
  );
}
const sectionIcons: Record<string, IconName> = {
  Overview: "grid",
  "My events": "calendar",
  "My stories": "camera",
  Create: "plus",
  Organisation: "briefcase",
  Subscriptions: "ticket",
  Payments: "wallet",
  Insights: "chart",
  Verification: "lock",
  Profile: "user",
  "Saved events": "bookmark",
  Tickets: "ticket",
  Preferences: "settings",
  Security: "lock",
  Help: "chat",
};
export function Links({
  items,
  side = false,
  active,
}: {
  items: [string, string][];
  side?: boolean;
  active?: string;
}) {
  const path = usePathname();
  return (
    <nav
      className={"web-subnav" + (side ? " section-menu" : "")}
      aria-label="Section navigation"
    >
      {items.map(([label, url]) => (
        <Link
          key={url}
          href={url}
          aria-current={(active || path) === url ? "page" : undefined}
        >
          {side && sectionIcons[label] && (
            <Icon name={sectionIcons[label]} size={17} />
          )}
          {label}
        </Link>
      ))}
    </nav>
  );
}
