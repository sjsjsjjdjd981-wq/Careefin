import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "careefin — Career Discovery for Indian Students",
    template: "%s | careefin",
  },
  description:
    "AI-powered career discovery platform helping Indian students find their ideal career path through personalised insights.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
