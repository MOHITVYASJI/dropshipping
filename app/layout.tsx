import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // absolute links in shared previews; set NEXT_PUBLIC_SITE_URL to the shop's own domain
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title: "Bazzimar",
  description: "Shop, gadgets and more. Cash on Delivery across India.",
  applicationName: "Bazzimar",
  manifest: "/images/brand/manifest.webmanifest",
  icons: { icon: "/images/brand/favicon.png", apple: "/api/app-icon/180" },
  openGraph: { siteName: "Bazzimar", images: ["/images/brand/og.png"] },
};

// The page shrinks above the Android keyboard, so bottom buttons stay reachable
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* not deferred on purpose: the dark theme must be set before the first paint */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/images/brand/fx.js" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background font-sans`}
      >
        <main>{children}</main>
        {/* lazyOnload: these change the page, so they must wait until React has finished with it */}
        <Script src="/images/brand/app.js" strategy="lazyOnload" />
        <Script src="/images/brand/header.js" strategy="lazyOnload" />
      </body>
    </html>
  );
}
