import type { Metadata } from "next";
import { Gabarito } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

// Downloaded once at build time and served from this app, so pages never contact Google.
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font" });

export const metadata: Metadata = { title: "Animal Record", description: "Your pet's medical history in one place" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={gabarito.variable}>
      <body>
        <header className="site">
          <Link href="/">Animal Record</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
