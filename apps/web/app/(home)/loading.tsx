import Topbar from "@/components/Topbar";

/** Shown while the landing page reads the chain. */
export default function Loading() {
  return (
    <>
      <Topbar variant="landing" />
      <main className="wrap page-head" aria-busy="true">
        <div className="eyebrow">Reading the chain…</div>
        <div className="skeleton" style={{ height: 36, width: "55%", marginTop: 14 }} />
        <div className="skeleton" style={{ height: 16, width: "80%", marginTop: 18 }} />
      </main>
    </>
  );
}
