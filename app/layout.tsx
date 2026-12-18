import type { Metadata, Viewport } from "next";
import { Inter, Barlow_Condensed } from "next/font/google";
import { SerwistProvider } from "@serwist/turbopack/react";
import "./globals.css";
import { AppProviders } from "@/components/shell/app-providers";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const display = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

/**
 * Forge is local-first: every screen renders from IndexedDB on the client, so there is no
 * server-rendered content for instant-navigation / static-shell validation to check.
 */
export const instant = false;

export const metadata: Metadata = {
  applicationName: "Forge",
  title: { default: "Forge — train, track, improve", template: "%s · Forge" },
  description:
    "The gym app you open first, every session: a body-map exercise atlas, live workout mode, progress dashboards and an AI coach.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Forge" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0A0B0D" },
    { media: "(prefers-color-scheme: light)", color: "#F3F4F6" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Applies the saved theme/accent before first paint to avoid a flash.
const themeScript = `(function(){try{var t=JSON.parse(localStorage.getItem('forge:appearance')||'{}');var th=t.theme||'dark';if(th==='system'){th=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}var d=document.documentElement;d.dataset.theme=th;d.dataset.accent=t.accent||'volt';if(t.motion==='on')d.dataset.motion='reduced';}catch(e){}})();`;

// First visit: go straight to onboarding before any JavaScript loads, instead of booting Home
// only to redirect. The flag is a hint kept in step with the database (see setOnboardedHint).
const onboardingScript = `(function(){try{var l=location;if(l.pathname.indexOf('/onboarding')===0||l.pathname.indexOf('/~offline')===0||/[?&]demo=/.test(l.search))return;var k='forge:onboarded'+(localStorage.getItem('forge:demo')==='1'?':demo':'');if(!localStorage.getItem(k))l.replace('/onboarding')}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-GB"
      data-theme="dark"
      data-accent="volt"
      className={`${inter.variable} ${display.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: onboardingScript }} />
      </head>
      <body>
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV !== "production"}>
          <AppProviders>{children}</AppProviders>
        </SerwistProvider>
      </body>
    </html>
  );
}
