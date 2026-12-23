import type { Metadata, Viewport } from "next";
import { SwRegister } from "@/components/SwRegister";
import "./globals.css";

const BASE_PATH = "/sanzo-color-scanner";

export const metadata: Metadata = {
  title: "Sanzo Color Scanner",
  description:
    "Identify clothing colours using your camera and find matching colour combinations from Sanzo Wada's A Dictionary of Color Combinations.",
  manifest: `${BASE_PATH}/manifest.json`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Sanzo Scan",
  },
  icons: {
    icon: `${BASE_PATH}/icons/icon-192.svg`,
    apple: `${BASE_PATH}/icons/icon-192.svg`,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#141414",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
