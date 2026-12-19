import type { Metadata, Viewport } from "next";
import "./globals.css";

// On Vercel, the production address is public; per-deployment addresses are private by default,
// so share previews (WhatsApp, Instagram) must point at the production one.
const site =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null) ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "Kundli Roast: your birth chart, brutally honest",
  description: "Enter your birth details and get a funny, shareable roast of your Vedic birth chart. For fun, not a prediction.",
  openGraph: { title: "Kundli Roast", description: "Your birth chart, brutally honest. For fun, not a prediction.", type: "website" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14112e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
