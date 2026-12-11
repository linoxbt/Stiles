import Link from "next/link";
import Logo from "./Logo";
import { config, gnowebUrl } from "@/lib/config";

// The footer belongs to the landing page only; every other page stands alone.
export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <Logo size={30} />
            <p style={{ marginTop: 16, maxWidth: 340 }}>
              Realms publish their promises. Anyone can try to break them. The chain runs the attempt and keeps the record.
            </p>
          </div>
          <div>
            <h4>Protocol</h4>
            <Link href="/realms">Realms</Link>
            <Link href="/records">Records</Link>
            <Link href="/verify">Verify a realm</Link>
          </div>
          <div>
            <h4>Guides</h4>
            <Link href="/docs">Overview</Link>
            <Link href="/docs/consume">Consume verification</Link>
            <Link href="/docs/integrate">Be verified</Link>
            <Link href="/docs/lifecycle">Lifecycle</Link>
          </div>
          <div>
            <h4>On chain</h4>
            <a href={gnowebUrl(config.stiles)} target="_blank" rel="noreferrer">Stiles on gnoweb ↗</a>
            <a href="https://github.com/linoxbt/Stiles" target="_blank" rel="noreferrer">Source on GitHub ↗</a>
          </div>
        </div>
        <div className="base">
          <span>Reads everything from <code>{config.stiles.replace(/^gno\.land\//, "")}</code></span>
          <span>Chain {config.chainId}</span>
        </div>
      </div>
    </footer>
  );
}
