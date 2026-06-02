import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital Photo Frame",
  description: "Digital Photo Frame - Album Slideshow",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}