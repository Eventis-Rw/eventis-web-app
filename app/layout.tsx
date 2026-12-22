import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./web/web.css";
import "./web/parity.css";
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
      className={`${nunito.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <WebShell>{children}</WebShell>
      </body>
    </html>
  );
}
