import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Content Gap Analyzer",
  description: "Discover the gap between your intended brand and your actual content.",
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
