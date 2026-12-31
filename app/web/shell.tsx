"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CallsProvider } from "./calls";
import { Icon, type IconName } from "./icons";
import { logout, profileUpdated } from "./api";
import { useData, useToken } from "./ui";
import { Artwork } from "./presentation";
import { EvieLauncher } from "../components/evie-chat";

type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  member?: boolean;
  badge?: "notifications";
};

const primaryLinks: NavItem[] = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Explore", href: "/search", icon: "search" },
  {
    label: "Notifications",
    href: "/notifications",
    icon: "bell",
    badge: "notifications",
    member: true,
  },
  { label: "Chat", href: "/chat", icon: "chat", member: true },
  { label: "Live", href: "/live", icon: "broadcast" },
  { label: "FindLove", href: "/love", icon: "heart" },
  { label: "Saved", href: "/saved-events", icon: "bookmark", member: true },
  { label: "Tickets", href: "/tickets", icon: "ticket", member: true },
  { label: "Organiser", href: "/organiser", icon: "briefcase" },
  { label: "Profile", href: "/profile", icon: "user", member: true },
  { label: "Settings", href: "/settings", icon: "settings", member: true },
  { label: "Help", href: "/help", icon: "globe" },
  { label: "About", href: "/about", icon: "sparkles" },
];

/** Browsing pages only: chats, checkouts and forms keep their own corner free. */
const EVIE_PAGES = [
  "/",
  "/search",
  "/tickets",
  "/profile",
  "/settings",
  "/help",
  "/love",
  "/love/connections",
  "/love/me",
];

function Brand({
  onClick,
  compact = false,
}: {
  onClick?: () => void;
  compact?: boolean;
}) {
  return (
    <Link
      onClick={onClick}
      href="/"
      className={"x-brand-lockup" + (compact ? " is-compact" : "")}
      aria-label="Eventis home"
    >
      <Image
        src="/media/eventis.png"
        alt=""
        width={32}
        height={32}
        priority
      />
      <span className="x-brand-wordmark">Eventis</span>
    </Link>
  );
}

export function WebShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const token = useToken();
  const drawer = useRef<HTMLDialogElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const [profileVersion, refreshProfile] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    const changed = () => refreshProfile((n) => n + 1);
    window.addEventListener(profileUpdated, changed);
    return () => window.removeEventListener(profileUpdated, changed);
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  const person = useData<{
    displayName?: string;
    username?: string;
    email?: string;
    avatarUrl?: string;
  }>(token ? "/auth/me" : null, profileVersion)?.value;

  const notificationsData = useData<{
    items?: { id: string; readAt?: string | null }[];
  }>(token ? "/me/notifications" : null, profileVersion)?.value;

  const unreadCount = (notificationsData?.items || []).filter(
    (n) => !n.readAt,
  ).length;

  if (path === "/scanner" || path.startsWith("/scanner/")) {
    return <>{children}</>;
  }

  const isHome = path === "/";
  const isEventDetail = path.startsWith("/event/");
  const isAuthPage = path.startsWith("/auth");
  const love = path === "/love" || path.startsWith("/love/");
  const live = path === "/live" || path.startsWith("/live/");

  async function signOut() {
    try {
      await logout();
    } finally {
      setAccountOpen(false);
      drawer.current?.close();
      router.push("/");
    }
  }

  function current(url: string) {
    if (url === "/organiser" && path.startsWith("/business/")) {
      return !path.startsWith("/business/create");
    }
    if (url === "/business/create") return path.startsWith(url);
    return path === url || (url !== "/" && path.startsWith(url + "/"));
  }

  const visibleNav = primaryLinks.filter((item) => !item.member || token);
  const handle = person?.username
    ? "@" + person.username
    : person?.email
      ? "@" + person.email.split("@")[0]
      : "@member";

  function renderNavItems(closeOnSelect = false) {
    return visibleNav.map(({ label, href, icon, badge }) => {
      const active = current(href);
      const showBadge = badge === "notifications" && unreadCount > 0;
      return (
        <Link
          key={href}
          href={href}
          className={"x-nav-item" + (active ? " is-active" : "")}
          aria-current={active ? "page" : undefined}
          title={label}
          onClick={
            closeOnSelect ? () => drawer.current?.close() : undefined
          }
        >
          <span className="x-nav-pill">
            <span className="x-nav-icon-wrap">
              <Icon
                name={icon}
                size={24}
                strokeWidth={active ? 2.3 : 1.8}
                filled={active && icon === "home"}
              />
              {showBadge && (
                <span
                  className="x-nav-badge"
                  aria-label={`${unreadCount} unread notifications`}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </span>
            <span className="x-nav-label">{label}</span>
          </span>
        </Link>
      );
    });
  }

  return (
    <CallsProvider>
      <div
        className={
          "web-frame" +
          (isHome ? " is-home-shell" : "") +
          (isEventDetail ? " is-focused-stage" : "")
        }
        data-color-scope={love ? "love" : live ? "live" : "eventis"}
      >
        {/* Mobile Slide-Out Navigation Drawer */}
        <dialog
          className="nav-drawer"
          ref={drawer}
          aria-label="Navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) drawer.current?.close();
          }}
        >
          <div className="drawer-inner">
            <div className="drawer-top">
              <Brand onClick={() => drawer.current?.close()} />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => drawer.current?.close()}
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="x-drawer-nav">
              {renderNavItems(true)}
            </nav>
            {token && (
              <footer className="x-drawer-footer">
                <div className="x-drawer-account">
                  <Link
                    href="/profile"
                    className="x-drawer-account-link"
                    onClick={() => drawer.current?.close()}
                  >
                    <Artwork
                      className="avatar-art"
                      src={person?.avatarUrl}
                      initial={person?.displayName?.[0]}
                      icon="user"
                    />
                    <span className="x-account-copy">
                      <strong>{person?.displayName || "My account"}</strong>
                      <small>{handle}</small>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label="Log out"
                    title="Log out"
                    onClick={() => void signOut()}
                  >
                    <Icon name="exit" size={18} />
                  </button>
                </div>
              </footer>
            )}
          </div>
        </dialog>

        {/* Clean Persistent Left Sidebar */}
        <aside className="x-sidebar" aria-label="Primary sidebar">
          <div className="x-sidebar-inner">
            <div className="x-sidebar-top">
              <Brand />
              <nav aria-label="Main navigation" className="x-nav">
                {renderNavItems()}
              </nav>
            </div>

            {token && (
              <div className="x-sidebar-bottom" ref={accountRef}>
                {accountOpen && (
                  <div
                    className="x-floating-menu x-account-menu"
                    role="menu"
                  >
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Icon name="user" size={18} />
                      <span>View profile</span>
                    </Link>
                    <Link
                      href="/business/create"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Icon name="plus" size={18} />
                      <span>Create event</span>
                    </Link>
                    <Link
                      href="/organiser"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Icon name="briefcase" size={18} />
                      <span>Organiser Studio</span>
                    </Link>
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Icon name="settings" size={18} />
                      <span>Settings</span>
                    </Link>
                    <div className="x-menu-sep" />
                    <button
                      type="button"
                      role="menuitem"
                      className="x-menu-danger"
                      onClick={() => void signOut()}
                    >
                      <Icon name="exit" size={18} />
                      <span>Log out {handle}</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="x-account-pill"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <Artwork
                    className="avatar-art x-account-avatar"
                    src={person?.avatarUrl}
                    initial={person?.displayName?.[0]}
                    icon="user"
                  />
                  <span className="x-account-copy">
                    <strong>{person?.displayName || "My account"}</strong>
                    <small>{handle}</small>
                  </span>
                  <span className="x-account-more" aria-hidden="true">
                    <Icon name="more" size={18} />
                  </span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace Column */}
        <div className="web-workspace">
          {/* Mobile-Only Compact Top Bar */}
          <header className="web-topbar x-mobile-topbar">
            <div className="mobile-brand">
              <button
                type="button"
                className="x-mobile-menu-btn"
                aria-label="Open navigation"
                onClick={() => drawer.current?.showModal()}
              >
                {token ? (
                  <Artwork
                    className="avatar-art x-mobile-avatar"
                    src={person?.avatarUrl}
                    initial={person?.displayName?.[0]}
                    icon="user"
                  />
                ) : (
                  <Icon name="menu" size={22} />
                )}
              </button>
              <Brand compact />
            </div>
            <div className="web-top-actions">
              {token ? (
                <Link
                  className="web-icon-link x-mobile-bell"
                  href="/notifications"
                  aria-label="Notifications"
                >
                  <Icon name="bell" size={19} />
                  {unreadCount > 0 && <span className="x-mobile-dot" />}
                </Link>
              ) : (
                <>
                  <Link href="/auth/login" className="x-mobile-login">
                    Log in
                  </Link>
                  <Link className="web-cta x-mobile-signup" href="/auth/register">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </header>

          {/* Desktop Guest Top-Right Auth Pills on Non-Home Pages */}
          {!token && !isHome && !isEventDetail && !isAuthPage && (
            <div className="x-workspace-auth-bar">
              <Link href="/auth/login" className="x-auth-login-pill">
                Log in
              </Link>
              <Link href="/auth/register" className="x-auth-signup-pill">
                Sign up
              </Link>
            </div>
          )}

          <main className="web-main">{children}</main>

          {/* Mobile-Only Bottom Tab Bar (X Mobile Style) */}
          <nav
            className="x-mobile-bottom-nav"
            aria-label="Quick mobile navigation"
          >
            {[
              { label: "Home", href: "/", icon: "home" as IconName },
              { label: "Explore", href: "/search", icon: "search" as IconName },
              {
                label: "Create",
                href: "/business/create",
                icon: "plus" as IconName,
              },
              { label: "Chat", href: "/chat", icon: "chat" as IconName },
              { label: "Live", href: "/live", icon: "broadcast" as IconName },
            ].map(({ label, href, icon }) => {
              const active = current(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={active ? "is-active" : undefined}
                >
                  <Icon
                    name={icon}
                    size={22}
                    strokeWidth={active ? 2.3 : 1.8}
                    filled={active && icon === "home"}
                  />
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
      {/* Outside .web-frame, whose button and input styles would override Evie's. */}
      {EVIE_PAGES.includes(path) && (
        <EvieLauncher platform={love ? "FINDLOVE" : "EVENTIS"} />
      )}
    </CallsProvider>
  );
}
