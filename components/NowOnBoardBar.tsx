'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { NoMatchIcon } from '@/components/NoMatchBadge'
import { useOnBoard } from '@/lib/on-board'

/**
 * "Now on the board" bar above the dock, like a mini player: shows the climb
 * that is lit right now, so you can browse other climbs and jump back in one
 * tap. On phones it is on every screen; on that climb's own page a tap scrolls
 * to the top. On desktop its own page and the climbs list (which has the side
 * pane) go without it.
 */
export function NowOnBoardBar() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  )
}

function useWide(): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const apply = () => setWide(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  return wide
}

function Bar() {
  const item = useOnBoard()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const wide = useWide()

  const target = item ? new URL(item.href, 'http://x') : null
  const onClimbsHome = pathname === '/' && searchParams.get('mode') !== 'set'
  const onItsPage =
    !!item &&
    !!target &&
    pathname === target.pathname &&
    (item.climb
      ? (searchParams.get('angle') ?? '') === String(item.angle ?? '')
      : searchParams.get('mode') === target.searchParams.get('mode'))
  const hidden = !item || (wide && (onItsPage || onClimbsHome))

  // Lets fixed chips/notices and the page bottom padding make room for the bar.
  useEffect(() => {
    const root = document.documentElement
    if (hidden) root.style.removeProperty('--app-onboard-clearance')
    else root.style.setProperty('--app-onboard-clearance', '4.1rem')
    return () => {
      root.style.removeProperty('--app-onboard-clearance')
    }
  }, [hidden])

  if (hidden || !item) return null

  return (
    <div className="on-board-bar" role="status">
      <Link
        href={item.href}
        className="on-board-bar-inner"
        aria-label={`On the board: ${item.name}. ${onItsPage ? 'Scroll to top' : 'Open'}`}
        onClick={(e) => {
          if (!onItsPage) return
          e.preventDefault()
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      >
        <span className="on-board-bar-icon" aria-hidden>
          <span className="on-board-dot" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="on-board-bar-label">On the board</span>
          <span className="on-board-bar-name">{item.name}</span>
        </span>
        {item.noMatch && (
          <span className="text-rose-300" title="No matching">
            <NoMatchIcon className="h-4 w-4" />
          </span>
        )}
        {item.grade && <span className="on-board-bar-grade">{item.grade}</span>}
        {item.angle != null && <span className="text-[11px] text-faint">@{item.angle}°</span>}
        <span className="text-faint" aria-hidden>
          {onItsPage ? '↑' : '›'}
        </span>
      </Link>
    </div>
  )
}
