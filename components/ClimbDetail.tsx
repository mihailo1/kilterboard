'use client'

import { FramePlayer } from '@/components/FramePlayer'
import { NoMatchBadge } from '@/components/NoMatchBadge'
import { OpenInSetButton } from '@/components/OpenInSetButton'
import { PinButton } from '@/components/PinButton'
import { frameCount, getBoardMeta } from '@/lib/aurora/board'
import type { Climb } from '@/types'

interface ClimbDetailProps {
  climb: Climb
  /** Side pane on desktop: smaller title. */
  compact?: boolean
}

/** Climb header + board + Bluetooth + frame player. Used by /climb/[id] and the desktop side pane. */
export function ClimbDetail({ climb, compact = false }: ClimbDetailProps) {
  const meta = getBoardMeta()
  const frames = climb.frames ?? ''
  const nFrames = frameCount(frames)
  const notes =
    climb.notes ?? (climb.ascents != null ? `${climb.ascents.toLocaleString()} ascents` : undefined)

  return (
    <div className="flex flex-col gap-6">
      <header className="app-header space-y-3">
        <h1
          className={
            compact ? 'app-header-title text-xl sm:text-2xl' : 'app-header-title text-2xl sm:text-3xl'
          }
        >
          {climb.name}
        </h1>
        {notes && <p className="text-sm text-muted">{notes}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent ring-1 ring-accent/25">
            {climb.grade}
          </span>
          <span className="ui-badge">@{climb.angle}°</span>
          {climb.setter && <span className="ui-badge">{climb.setter}</span>}
          {climb.noMatch && <NoMatchBadge size="md" />}
          {nFrames > 1 && (
            <span className="rounded-full bg-accent-soft/60 px-3 py-1 text-sm font-medium text-accent ring-1 ring-accent/20">
              {nFrames} frames
            </span>
          )}
        </div>
        <p className="ui-meta">
          {meta.layoutName} · {meta.sizeName}
        </p>
        <div className="climb-actions">
          <OpenInSetButton name={climb.name} frames={frames} />
          <PinButton climb={climb} />
        </div>
      </header>

      <FramePlayer frames={frames} climbName={climb.name} climb={climb} />
    </div>
  )
}
