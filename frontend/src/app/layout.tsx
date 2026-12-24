import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Inter,
  Noto_Sans_Bengali,
  Noto_Serif_Bengali,
} from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const bengaliSerif = Noto_Serif_Bengali({
  subsets: ["bengali"],
  weight: ["500", "600", "700"],
  variable: "--font-bengali-serif",
});

const bengaliSans = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600"],
  variable: "--font-bengali-sans",
});

export const metadata: Metadata = {
  title: "Bengal: A Journey Through Time | Digital Time Machine",
  description:
    "Explore the historical, geographical, political, architectural, and cultural transformation of Bengal from 1757 to the present day.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${inter.variable} ${bengaliSerif.variable} ${bengaliSans.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF7F0] text-[#1E1D1A] antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
