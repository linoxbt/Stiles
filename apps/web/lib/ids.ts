// Shapes of the identifiers the app accepts in URLs and API input. Kept free
// of imports so middleware can use them too.
export const PATH_RE = /^[A-Za-z0-9_.\/-]{1,200}$/;
export const RUN_RE = /^run-[1-9][0-9]{0,8}$/;
export const FINDING_RE = /^fnd-[1-9][0-9]{0,8}$/;
export const REALM_PAGES = ["rules", "promises", "tests", "findings", "runs", "audit", "timeline", "integrate"] as const;
