/**
 * "No matching" badge: the setter says hands may not share a hold
 * (no matching both hands on one hold). From Boardsesh `characteristics` /
 * the "No matching." description the Kilter app writes.
 */

const TITLE = 'No matching — don’t put both hands on the same hold'

export function NoMatchIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      {/* two hands reaching for one hold, struck through */}
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      <path
        d="M3.5 9.5 8 11.2M3.5 14.5 8 12.8M20.5 9.5 16 11.2M20.5 14.5 16 12.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M5 19 19 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function NoMatchBadge({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  return (
    <span
      className={size === 'md' ? 'no-match-badge no-match-badge-md' : 'no-match-badge'}
      title={TITLE}
      aria-label={TITLE}
    >
      <NoMatchIcon className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      No match
    </span>
  )
}
