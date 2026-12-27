import type { Metadata } from "next";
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
  title: "Bazzimar",
  description: "Shop, gadgets and more. Cash on Delivery across India.",
  applicationName: "Bazzimar",
  manifest: "/images/brand/manifest.webmanifest",
  icons: { icon: "/images/brand/favicon.png", apple: "/images/brand/icon-180.png" },
  openGraph: { siteName: "Bazzimar", images: ["/images/brand/og.png"] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background font-sans`}
      >
        <main>{children}</main>
        <Script src="/images/brand/app.js" strategy="afterInteractive" />
        <Script src="/images/brand/header.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
