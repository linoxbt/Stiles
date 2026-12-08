// The Stiles mark: an S drawn as the stepped path over a stile (up, across,
// over, down), whose top end is the orange checkpoint, set apart by a gap.
// Square, path and accent follow the theme through CSS variables.

export function Mark({ size = 28, title = "Stiles" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={title} className="mark-svg">
      <rect width="32" height="32" rx="7.5" fill="var(--ink)" />
      <path d="M17.2 9.6H10.6V16H21.4V22.4H8.8" fill="none" stroke="var(--paper)" strokeWidth="3.6" />
      <rect x="19.6" y="7.8" width="3.6" height="3.6" fill="var(--accent)" />
    </svg>
  );
}

export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <Mark size={size} />
      <span className="wordmark">Stiles</span>
    </span>
  );
}
