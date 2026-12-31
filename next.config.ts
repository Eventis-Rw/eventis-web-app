import type { NextConfig } from "next";

const apiOrigin = (
  process.env.EVENTIS_API_URL ||
  process.env.NEXT_PUBLIC_EVENTIS_API_URL ||
  process.env.EXPO_PUBLIC_API_URL ||
  "https://api.eventis.today"
).replace(/\/$/, "");

const config: NextConfig = {
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: apiOrigin + "/api/v1/:path*" },
    ];
  },
  async redirects() {
    return [
      ["/users/auth/login", "/auth/login"],
      ["/users/auth/register", "/auth/register"],
      ["/auth/welcome", "/auth/login"],

      ["/love/eventis", "/"],
      ["/auth/terms", "/legal/terms"],
      ["/onboarding", "/"],
      ["/presentation-splash", "/"],
      ["/about", "/users/about"],
      ["/login-static.html", "/auth/login"],
      ["/index.html", "/"],
      ["/events", "/search"],
      ["/events/create", "/business/create-event"],
      ["/events/:id", "/event/:id"],
      ["/chat-entry", "/chat"],
      ["/inbox", "/chat"],
      ["/saved", "/saved-events"],
      ["/create-entry", "/business/create"],
      ["/findlove", "/love"],
    ].map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    }));
  },
};
export default config;
