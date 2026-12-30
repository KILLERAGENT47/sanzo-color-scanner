import type { Metadata, Viewport } from "next";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-600.css";
import "@fontsource/space-grotesk/latin-700.css";
import { SwRegister } from "@/components/SwRegister";
import "./globals.css";

const BASE_PATH = "/sanzo-color-scanner";

export const metadata: Metadata = {
  title: "One Drip",
  description:
    "Identify clothing colours using your camera and build matching outfits from Sanzo Wada's A Dictionary of Color Combinations.",
  manifest: `${BASE_PATH}/manifest.json`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "One Drip",
  },
  icons: {
    icon: `${BASE_PATH}/icons/icon-192.svg`,
    apple: `${BASE_PATH}/icons/icon-192.svg`,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ede7dc",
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
