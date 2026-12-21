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

const links: {
  label: string;
  href: string;
  icon: IconName;
  member?: boolean;
}[][] = [
  [
    { label: "Home", href: "/", icon: "home" },
    { label: "Search", href: "/search", icon: "search" },
    { label: "Chat", href: "/chat", icon: "chat" },
    { label: "FindLove", href: "/love", icon: "heart" },
    { label: "Live", href: "/live", icon: "live" },
  ],
  [
    { label: "Create", href: "/business/create", icon: "plus" },
    { label: "Organiser portal", href: "/organiser", icon: "briefcase" },
  ],
  [
    {
      label: "Saved events",
      href: "/saved-events",
      icon: "bookmark",
      member: true,
    },
    {
      label: "Notifications",
      href: "/notifications",
      icon: "bell",
      member: true,
    },
    { label: "Profile", href: "/profile", icon: "user", member: true },
  ],
];
function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      onClick={onClick}
      href="/"
      className="brand-lockup"
      aria-label="Eventis home"
    >
      <Image src="/media/eventis.png" alt="" width={34} height={34} />
      Eventis
    </Link>
  );
}
export function WebShell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    token = useToken();
  const drawer = useRef<HTMLDialogElement>(null);
  const [profileVersion, refreshProfile] = useState(0);
  useEffect(() => {
    const changed = () => refreshProfile((n) => n + 1);
    window.addEventListener(profileUpdated, changed);
    return () => window.removeEventListener(profileUpdated, changed);
  }, []);
  const person = useData<{ displayName?: string; avatarUrl?: string }>(
    token ? "/auth/me" : null,
    profileVersion,
  )?.value;
  if (path === "/scanner" || path.startsWith("/scanner/")) {
    return <>{children}</>;
  }
  const love = path === "/love" || path.startsWith("/love/");
  const live = path === "/live" || path.startsWith("/live/");
  async function signOut() {
    try {
      await logout();
    } finally {
      drawer.current?.close();
      router.push("/");
    }
  }
  function current(url: string) {
    if (url === "/organiser" && path.startsWith("/business/"))
      return !path.startsWith("/business/create");
    if (url === "/business/create") return path.startsWith(url);
    return path === url || (url !== "/" && path.startsWith(url + "/"));
  }
  function navigation() {
    return (
      <>
        <nav aria-label="Main navigation" className="side-navigation">
          {links.map((group) => {
            const visible = group.filter((item) => !item.member || token);
            return (
              visible.length > 0 && (
                <div className="side-group" key={group[0].href}>
                  {visible.map(({ label, href, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      aria-current={current(href) ? "page" : undefined}
                      onClick={() => drawer.current?.close()}
                    >
                      <Icon name={icon} />
                      {label}
                    </Link>
                  ))}
                </div>
              )
            );
          })}
        </nav>
        <footer className="side-bottom">
          <div>
            <Link href="/help" onClick={() => drawer.current?.close()}>
              Help & support
            </Link>
            <Link href="/about" onClick={() => drawer.current?.close()}>
              About
            </Link>
          </div>
          {token && (
            <div className="session-account">
              <Link href="/profile" onClick={() => drawer.current?.close()}>
                <Artwork
                  className="avatar-art"
                  src={person?.avatarUrl}
                  initial={person?.displayName?.[0]}
                  icon="user"
                />
                <span>{person?.displayName || "My account"}</span>
              </Link>
              <button
                aria-label="Log out"
                title="Log out"
                onClick={() => void signOut()}
              >
                <Icon name="exit" size={18} />
              </button>
            </div>
          )}
          {!token && (
            <div className="session-account session-guest">
              <Link href="/auth/login" onClick={() => drawer.current?.close()}>
                Log in
              </Link>
              <Link href="/auth/register" onClick={() => drawer.current?.close()}>
                Sign up
              </Link>
            </div>
          )}
        </footer>
      </>
    );
  }
  return (
    <CallsProvider>
      <div
        className="web-frame"
        data-color-scope={love ? "love" : live ? "live" : "eventis"}
      >
        <aside className="web-side">
          <Brand />
          {navigation()}
        </aside>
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
                aria-label="Close navigation"
                onClick={() => drawer.current?.close()}
              >
                <Icon name="close" />
              </button>
            </div>
            {navigation()}
          </div>
        </dialog>
        <div className="web-workspace">
          <header className="web-topbar">
            <div className="mobile-brand">
              <button
                aria-label="Open navigation"
                onClick={() => drawer.current?.showModal()}
              >
                <Icon name="menu" />
              </button>
              <Brand />
            </div>
            <nav aria-label="Primary navigation" className="top-navigation">
              {[
                { label: "Home", href: "/" },
                { label: "Search", href: "/search" },
                { label: "Chat", href: "/chat" },
                { label: "Create", href: "/business/create" },
                { label: "Organiser portal", href: "/organiser" },
                { label: "FindLove", href: "/love" },
                { label: "Live", href: "/live" },
                ...(token ? [{ label: "Saved", href: "/saved-events" }] : []),
              ].map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={current(href) ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="web-top-actions">
              {token ? (
                <>
                  <Link
                    className="web-icon-link"
                    href="/notifications"
                    aria-label="Notifications"
                  >
                    <Icon name="bell" size={18} />
                  </Link>
                  <Link href="/profile" aria-label="Your profile">
                    <Artwork
                      className="avatar-art"
                      icon="user"
                      src={person?.avatarUrl}
                      initial={person?.displayName?.[0]}
                    />
                  </Link>
                  <button
                    className="web-logout"
                    type="button"
                    onClick={() => void signOut()}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/auth/login">Log in</Link>
                  <Link className="web-cta" href="/auth/register">
                    Sign up <Icon name="arrow" size={15} />
                  </Link>
                </>
              )}
            </div>
          </header>
          <main className="web-main">{children}</main>
          <footer className="web-shell-footer">
            <Link href="/help">Help & support</Link>
            <Link href="/about">About</Link>
          </footer>
        </div>
      </div>
    </CallsProvider>
  );
}
