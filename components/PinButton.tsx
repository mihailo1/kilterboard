'use client'

import { useState } from 'react'
import { climbKey } from '@/lib/on-board'
import { MAX_PINS, togglePin, usePins } from '@/lib/pins'
import type { Climb } from '@/types'

/** Pin / unpin this climb in the strip on top of every screen. */
export function PinButton({ climb }: { climb: Climb }) {
  const pins = usePins()
  const pinned = pins.some((p) => climbKey(p) === climbKey(climb))
  const [full, setFull] = useState(false)

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        className={pinned ? 'ui-btn-ghost pin-btn pin-btn-on' : 'ui-btn-ghost pin-btn'}
        aria-pressed={pinned}
        onClick={() => setFull(!togglePin(climb))}
      >
        <PinIcon filled={pinned} />
        {pinned ? 'Pinned' : 'Pin'}
      </button>
      {full && !pinned && pins.length >= MAX_PINS && (
        <p className="text-xs text-warn" role="status">
          All {MAX_PINS} places are taken. Unpin a climb first.
        </p>
      )}
    </div>
  )
}

function PinIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
      <path
        d="M9 3.5h6l-.8 6.2 3.3 3.3v1.8h-11V13l3.3-3.3L9 3.5Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M12 14.8v5.7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}
