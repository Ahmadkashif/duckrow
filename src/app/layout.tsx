import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./style.css";

export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: child care staff planned to your state's ratios`, template: `%s | ${product.name}` },
  description: "Plans your child care center's staff, breaks and covers against state ratios, and plans the day again when a teacher calls out. For Florida, Virginia and Iowa.",
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "A drawn child care center with four rooms, children and teachers" }] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: product.name },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
});
/** The public address is known when the server runs, not when it is built. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#0E5E6F", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><link rel="preload" href="/gabarito.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /><link rel="preload" href="/atkinson.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>{children}</body>
    </html>
  );
}
