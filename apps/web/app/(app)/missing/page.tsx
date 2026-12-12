import { notFound } from "next/navigation";

// Middleware rewrites malformed run, finding and realm links here, so they get
// the in-app "not found" page (with the sidebar) and a 404 status.
export default function Missing() {
  notFound();
}
