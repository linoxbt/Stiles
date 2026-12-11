import Topbar from "@/components/Topbar";
import Sidebar, { MenuProvider } from "@/components/Sidebar";
import { config, gnowebUrl } from "@/lib/config";

/** Every page past the landing page: the app header, the page, and the sidebar on the right. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <MenuProvider>
      <Topbar variant="app" />
      <div className="app-shell">
        <div className="app-main">{children}</div>
        <Sidebar gnoweb={gnowebUrl(config.stiles)} chainId={config.chainId} />
      </div>
    </MenuProvider>
  );
}
