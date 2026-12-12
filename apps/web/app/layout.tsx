import "@fontsource/schibsted-grotesk/500.css";
import "@fontsource/schibsted-grotesk/600.css";
import "@fontsource/hanken-grotesk/400.css";
import "@fontsource/hanken-grotesk/500.css";
import "@fontsource/hanken-grotesk/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: "Stiles: realms make promises, the chain keeps score", template: "%s · Stiles" },
  description: "On-chain integrity records for Gno realms: rules, adversarial runs and findings, verified by the chain.",
  other: {
    "gnoconnect:rpc": config.rpc,
    "gnoconnect:chainid": config.chainId,
    "gnoconnect:txdomains": "auto",
  },
};

// Applies the saved theme before paint, so there is no flash.
const themeScript = `try{var t=localStorage.getItem("stiles-theme");if(t)document.documentElement.dataset.theme=t;else if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="dark"}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined; // set by middleware with the CSP
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        {children}
      </body>
    </html>
  );
}
