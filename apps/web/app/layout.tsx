import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import WalletButton from "@/components/WalletButton";

export const metadata: Metadata = {
  title: "Stiles: realms make promises, the chain keeps score",
  description: "On-chain integrity records for Gno realms: rules, adversarial runs and findings, verified by the chain.",
  other: {
    "gnoconnect:rpc": config.rpc,
    "gnoconnect:chainid": config.chainId,
    "gnoconnect:txdomains": "auto",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">Stiles</Link>
          <nav>
            <Link href="/">Realms</Link>
            <Link href="/verify">Verify</Link>
            <a href={config.gnoweb + config.stiles.replace(/^gno\.land/, "")}>gnoweb</a>
          </nav>
          <WalletButton />
        </header>
        {children}
      </body>
    </html>
  );
}
