import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import WalletButton from "./WalletButton";
import { MenuButton } from "./Sidebar";

/**
 * Two headers. The landing page's carries no navigation, only a way into the app.
 * The app's carries the wallet and, on narrow screens, the button for the sidebar
 * (the chain badge and theme switch live in the sidebar).
 */
export default function Topbar({ variant }: { variant: "landing" | "app" }) {
  return (
    <header className={"topbar" + (variant === "app" ? " app-topbar" : "")}>
      <div className="wrap">
        <Link href="/" className="brand" aria-label="Stiles home"><Logo size={30} /></Link>
        <div className="right">
          {variant === "landing" ? (
            <>
              <ThemeToggle />
              <Link href="/realms" className="btn small">Open the app</Link>
            </>
          ) : (
            <>
              <WalletButton />
              <MenuButton />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
