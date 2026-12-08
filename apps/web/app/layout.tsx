import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { config, gnowebUrl } from "@/lib/config";
import WalletButton from "@/components/WalletButton";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Stiles: realms make promises, the chain keeps score",
  description: "On-chain integrity records for Gno realms: rules, adversarial runs and findings, verified by the chain.",
  other: {
    "gnoconnect:rpc": config.rpc,
    "gnoconnect:chainid": config.chainId,
    "gnoconnect:txdomains": "auto",
  },
};

// Applies the saved theme before paint, so there is no flash.
const themeScript = `try{var t=localStorage.getItem("stiles-theme");if(t)document.documentElement.dataset.theme=t;else if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="dark"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <header className="topbar">
          <div className="wrap">
            <Link href="/" className="brand"><span className="mark" />Stiles</Link>
            <span className="chip">{config.chainId}</span>
            <nav>
              <Link href="/#realms">Realms</Link>
              <Link href="/verify">Verify</Link>
              <Link href="/docs">Docs</Link>
              <a href={gnowebUrl(config.stiles)}>gnoweb</a>
            </nav>
            <ThemeToggle />
            <WalletButton />
          </div>
        </header>
        {children}
        <footer className="footer">
          <div className="wrap row" style={{ justifyContent: "space-between" }}>
            <span>Stiles reads everything from <code>{config.stiles}</code>. The same records are on gnoweb, without this app.</span>
            <span className="mono">{config.chainId}</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
