import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Primer",
  description: "Consulting-grade industry primer generator",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
