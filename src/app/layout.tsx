import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dojo IQ | Martial Arts Performance Analysis",
  description:
    "Computer vision and biomechanical analysis for martial artists. Explore how Dojo IQ will help you review movement in your training footage.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
