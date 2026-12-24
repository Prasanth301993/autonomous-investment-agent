import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Autonomous Investment Agent", description: "Private research and paper-trading workspace" };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}