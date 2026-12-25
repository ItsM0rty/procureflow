import type { Metadata, Viewport } from "next";
import { Archivo, Courier_Prime } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
const courier = Courier_Prime({ subsets: ["latin"], weight: "400", variable: "--font-courier" });

export const metadata: Metadata = {
  title: "ProcureFlow Quote & PO Verifier (concept)",
  description: "Checks a supplier's bill against their offer before you pay. AI copies what the documents say and code does the checking.",
};
export const viewport: Viewport = { themeColor: "#053338" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${courier.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
