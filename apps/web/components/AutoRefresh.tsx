"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page from the chain every few seconds (e.g. a pending rule change). */
export default function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
