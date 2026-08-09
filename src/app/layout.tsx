import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Dancing_Script } from "next/font/google";
import "./globals.css";
import BottomNav from "@/components/BottomNav";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const dancing = Dancing_Script({ variable: "--font-dancing", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: "Aura Yc",
  description: "Aura Yc - Social Media",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className={`${geist.variable} ${dancing.variable} min-h-full flex flex-col bg-black text-white pb-14`}>
        {children}
        <BottomNav />
      </body>
    </html>
  );
}
