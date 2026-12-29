import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./web/web.css";
import "./web/parity.css";
import { DevelopmentGate } from "./components/development-gate";
import { UNDER_DEVELOPMENT } from "./lib/under-development";
import { WebShell } from "./web/shell";

const nunito = localFont({
  src: [
    { path: "./fonts/Nunito_400Regular.ttf", weight: "400" },
    { path: "./fonts/Nunito_500Medium.ttf", weight: "500" },
    { path: "./fonts/Nunito_600SemiBold.ttf", weight: "600" },
    { path: "./fonts/Nunito_700Bold.ttf", weight: "700" },
    { path: "./fonts/Nunito_800ExtraBold.ttf", weight: "800" },
    { path: "./fonts/Nunito_900Black.ttf", weight: "900" },
  ],
  variable: "--font-eventis",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#08080A",
};

export const metadata: Metadata = {
  title: UNDER_DEVELOPMENT ? "Eventis" : "Eventis · Events and community",
  description: UNDER_DEVELOPMENT
    ? "Eventis — Connecting people with possibilities."
    : "Discover events and memorable experiences across Rwanda with EVENTIS.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${nunito.variable} ${geistMono.variable} h-full antialiased`}
    >
      {UNDER_DEVELOPMENT ? (
        <head>
          <link
            rel="preload"
            as="image"
            href="/media/coming-soon-hands.jpg"
            fetchPriority="high"
          />
        </head>
      ) : null}
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {UNDER_DEVELOPMENT ? (
          <DevelopmentGate />
        ) : (
          <WebShell>{children}</WebShell>
        )}
      </body>
    </html>
  );
}
