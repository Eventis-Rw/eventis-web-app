import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./web/web.css";
import "./web/parity.css";
import { WebShell } from "./web/shell";

const inter = localFont({
  src: [
    { path: "./fonts/inter-400.ttf", weight: "400" },
    { path: "./fonts/inter-500.ttf", weight: "500" },
    { path: "./fonts/inter-600.ttf", weight: "600" },
    { path: "./fonts/inter-700.ttf", weight: "700" },
  ],
  variable: "--font-eventis",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Eventis · Events and community",
  description:
    "Discover events and memorable experiences across Rwanda with EVENTIS.",
  icons: { icon: "/eventis-logo.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <WebShell>{children}</WebShell>
      </body>
    </html>
  );
}
