import Link from "next/link";
import Topbar from "@/components/Topbar";

export default function NotFound() {
  return (
    <>
    <Topbar variant="landing" />
    <main className="wrap page-head">
      <div className="eyebrow">404</div>
      <h1 className="title" style={{ margin: "10px 0 12px" }}>Nothing here.</h1>
      <p className="lead" style={{ marginTop: 0 }}>No page, realm, run or finding has that address.</p>
      <div className="row" style={{ marginTop: 20 }}>
        <Link href="/realms" className="btn">See the realms</Link>
        <Link href="/verify" className="btn ghost">Check a realm</Link>
      </div>
    </main>
    </>
  );
}
