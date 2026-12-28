import type { Metadata } from "next";
import "./globals.css";
import "./dashboard.css";
import "./auth.css";
import "./obsidian-immersive.css";
import ObsidianAtmosphere from "./components/ObsidianAtmosphere";

export const metadata: Metadata = {
  title: "QORIQ | Digital Legacy Protocol",
  description: "A guardian-governed digital legacy and continuity protocol.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><ObsidianAtmosphere />{children}</body>
    </html>
  );
}
