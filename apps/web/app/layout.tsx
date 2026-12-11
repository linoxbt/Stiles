import "@fontsource/schibsted-grotesk/500.css";
import "@fontsource/schibsted-grotesk/600.css";
import "@fontsource/hanken-grotesk/400.css";
import "@fontsource/hanken-grotesk/500.css";
import "@fontsource/hanken-grotesk/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { config, gnowebUrl } from "@/lib/config";
import WalletButton from "@/components/WalletButton";
import Sidebar from "@/components/Sidebar";
import NavLinks from "@/components/NavLinks";
import Logo from "@/components/Logo";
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
            <Sidebar gnoweb={gnowebUrl(config.stiles)} chainId={config.chainId} />
            <Link href="/" className="brand" aria-label="Stiles home"><Logo size={30} /></Link>
            <NavLinks gnoweb={gnowebUrl(config.stiles)} />
            <div className="right">
              <span className="wide-only"><span className="chip live" title="The chain this app reads and signs for">{config.chainId}</span></span>
              <span className="wide-only"><ThemeToggle /></span>
              <WalletButton />
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
