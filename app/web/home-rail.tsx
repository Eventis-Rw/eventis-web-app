"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { Artwork } from "./presentation";
import { useData, useToken } from "./ui";
import type { EventRow, List } from "./events";

type AdvertSlide = {
  id: string;
  sponsor: string;
  logo?: string;
  logoOnly?: boolean;
  title: string;
  subtitle: string;
  highlights?: string[];
  image?: string;
  ctaLabel: string;
  href: string;
  external?: boolean;
  tag: string;
};

const ridesAdvert: AdvertSlide = {
  id: "ad-rides-primary",
  sponsor: "Rides",
  logo: "/media/rides-logo.png",
  logoOnly: true,
  title: "Move effortlessly across Rwanda",
  subtitle:
    "Fast, safe, and affordable everyday rides — request a verified driver in seconds with clear upfront fares.",
  highlights: [
    "Quick pickups across Kigali anytime",
    "Verified drivers & transparent pricing",
    "Track every trip live from your phone",
  ],
  ctaLabel: "Download Rides",
  href: "https://www.rides.rw/download",
  external: true,
  tag: "Sponsored",
};

const defaultAdverts: AdvertSlide[] = [
  {
    id: "ad-eventis-studio",
    sponsor: "Eventis Ads",
    title: "Promote your event or brand across Kigali",
    subtitle:
      "Reach thousands of active event-goers with featured placements, 3D seating maps, and instant ticketing.",
    image: "/media/concert.jpg",
    ctaLabel: "Advertise now",
    href: "/organiser",
    tag: "Sponsored",
  },
  {
    id: "ad-kigali-nights",
    sponsor: "Eventis Spotlight",
    title: "Sell out your next concert or festival",
    subtitle:
      "Launch ticket tiers, QR check-in scanners, and live audience updates in minutes.",
    image: "/media/stage.jpg",
    ctaLabel: "Launch event",
    href: "/business/create",
    tag: "Featured Ad",
  },
];

function AdvertLink({
  href,
  external,
  className,
  children,
}: {
  href: string;
  external?: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (external || /^https?:\/\//i.test(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function SidebarAdverts({ events }: { events: EventRow[] }) {
  const sponsoredFromApi: AdvertSlide[] = events
    .filter((ev) => {
      const raw = ev as EventRow & {
        is_sponsored?: boolean;
        isSponsored?: boolean;
        is_promoted?: boolean;
        featured?: boolean;
      };
      return Boolean(
        raw.is_sponsored || raw.isSponsored || raw.is_promoted || raw.featured,
      );
    })
    .filter((ev) => Boolean(ev.cover_image))
    .slice(0, 3)
    .map((ev) => ({
      id: "sponsored-" + ev.id,
      sponsor: ev.organizer_name || "Sponsored Partner",
      title: ev.title,
      subtitle:
        ev.description?.trim() ||
        [ev.location, ev.category].filter(Boolean).join(" · "),
      image: ev.cover_image as string,
      ctaLabel: ev.is_paid ? "Get tickets" : "View event",
      href: "/event/" + encodeURIComponent(ev.id),
      tag: "Sponsored",
    }));

  const adverts = [ridesAdvert, ...sponsoredFromApi, ...defaultAdverts].slice(
    0,
    3,
  );

  return (
    <>
      {adverts.map((ad) => (
        <section
          key={ad.id}
          className={
            "x-rail-card x-advert-card" + (ad.logoOnly ? " is-brand-ad" : "")
          }
          aria-label={ad.tag + ": " + ad.title}
        >
          <div className="x-advert-top">
            <span className="x-advert-badge">{ad.tag}</span>
            {!ad.logoOnly && (
              <span className="x-advert-sponsor">{ad.sponsor}</span>
            )}
            <Link href="/organiser" className="x-advert-promote-link">
              Advertise
            </Link>
          </div>

          {ad.logoOnly && ad.logo ? (
            <AdvertLink
              href={ad.href}
              external={ad.external}
              className="x-advert-logo-stage"
            >
              <Image
                src={ad.logo}
                alt={ad.sponsor}
                width={156}
                height={50}
                className="x-advert-stage-logo"
                priority
              />
            </AdvertLink>
          ) : ad.image ? (
            <AdvertLink
              href={ad.href}
              external={ad.external}
              className="x-advert-media-link"
            >
              <Artwork
                className="x-advert-media"
                src={ad.image}
                alt={ad.title}
                icon="sparkles"
              />
            </AdvertLink>
          ) : null}

          <div className="x-advert-body">
            <AdvertLink
              href={ad.href}
              external={ad.external}
              className="x-advert-title"
            >
              {ad.title}
            </AdvertLink>
            <p className="x-advert-desc">{ad.subtitle}</p>
            {ad.highlights && ad.highlights.length > 0 && (
              <ul className="x-advert-benefits">
                {ad.highlights.map((item) => (
                  <li key={item}>
                    <Icon name="check" size={14} strokeWidth={2.4} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="x-advert-footer">
            <AdvertLink
              href={ad.href}
              external={ad.external}
              className="x-advert-cta"
            >
              {ad.ctaLabel}
              <Icon name="arrow" size={14} />
            </AdvertLink>
          </div>
        </section>
      ))}
    </>
  );
}

export function HomeRightRail({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const router = useRouter();
  const token = useToken();
  const [searchValue, setSearchValue] = useState(initialQuery);

  const catalogData = useData<List<EventRow>>(
    "/events?page=1&limit=12&activeSince=1970-01-01",
  )?.value;
  const allEvents = catalogData?.items || [];

  return (
    <aside className="x-right-rail" aria-label="Sponsored adverts">
      <div className="x-right-rail-sticky">
        {/* Top-Right Inline Auth Pills (shown only to signed-out guests) */}
        {!token && (
          <div className="x-rail-auth-bar">
            <Link href="/auth/login" className="x-auth-login-pill">
              Log in
            </Link>
            <Link href="/auth/register" className="x-auth-signup-pill">
              Sign up
            </Link>
          </div>
        )}

        {/* Sticky Pill Search Bar locked to the 64px top baseline */}
        <div className="x-rail-search-wrap">
          <form
            className="x-rail-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = searchValue.trim();
              router.push(q ? "/search?q=" + encodeURIComponent(q) : "/search");
            }}
          >
            <Icon name="search" size={17} />
            <input
              type="search"
              name="q"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search Eventis"
              aria-label="Search events, artists, and venues"
            />
            {searchValue && (
              <button
                type="button"
                className="x-rail-search-clear"
                aria-label="Clear search"
                onClick={() => setSearchValue("")}
              >
                <Icon name="close" size={13} />
              </button>
            )}
          </form>
        </div>

        {/* Separate Stacked Advert Cards */}
        <SidebarAdverts events={allEvents} />

        {/* Compact Footer Links */}
        <footer className="x-rail-footer">
          <Link href="/terms">Terms of Service</Link>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/help">Help &amp; Support</Link>
          <Link href="/about">About</Link>
          <span>© 2026 Eventis</span>
        </footer>
      </div>
    </aside>
  );
}
