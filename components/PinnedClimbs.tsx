'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useLayoutEffect, type MouseEvent } from 'react'
import { buildClimbHref, markOpenedFromList } from '@/lib/climb-list-url'
import { climbKey, requestSelectClimb, useOnBoard } from '@/lib/on-board'
import { usePins } from '@/lib/pins'
import type { Climb } from '@/types'

/**
 * Pinned climbs on top of every screen: one is a full-width strip, two and
 * three share a row, four to six take two rows (2+2, 3+2, 3+3).
 * It stays put while scrolling, except in Set and Hold AR: there the board and
 * its palette need the height.
 */
export function PinnedClimbs() {
  return (
    <Suspense fallback={null}>
      <Strip />
    </Suspense>
  )
}

function Strip() {
  const pins = usePins()
  const onBoard = useOnBoard()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const count = pins.length
  const inSet = pathname === '/' && searchParams.get('mode') === 'set'
  const onClimbsHome = pathname === '/' && !inSet
  const sticky = !inSet && pathname !== '/playground'

  // Sticky cards and headers below the strip read its height from CSS.
  useLayoutEffect(() => {
    const root = document.documentElement
    if (count === 0) delete root.dataset.pinRows
    else root.dataset.pinRows = !sticky ? 'static' : count > 3 ? '2' : '1'
    return () => {
      delete root.dataset.pinRows
    }
  }, [count, sticky])

  if (count === 0) return null

  const open = (e: MouseEvent<HTMLAnchorElement>, climb: Climb, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    if (onClimbsHome && window.matchMedia('(min-width: 1024px)').matches) {
      e.preventDefault()
      requestSelectClimb(climb)
      return
    }
    // Back then returns to the same rows and scroll position.
    if (onClimbsHome) markOpenedFromList('climbs', href)
    else if (pathname === '/holds') markOpenedFromList('holds', href)
  }

  return (
    <nav className={sticky ? 'pins pins-sticky' : 'pins'} aria-label="Pinned climbs">
      <ul className={onClimbsHome ? 'pins-grid pins-grid-wide' : 'pins-grid'} data-count={count}>
        {pins.map((climb) => {
          const key = climbKey(climb)
          const href = buildClimbHref(climb)
          const current =
            pathname === `/climb/${climb.id}` && searchParams.get('angle') === String(climb.angle)
          return (
            <li key={key}>
              <Link
                href={href}
                prefetch={false}
                onClick={(e) => open(e, climb, href)}
                className={current ? 'pin-tile pin-tile-active' : 'pin-tile'}
                aria-current={current ? 'page' : undefined}
              >
                <span className="pin-tile-name">{climb.name}</span>
                <span className="pin-tile-meta">
                  {onBoard?.key === key && (
                    <span className="on-board-dot" role="img" aria-label="On the board" />
                  )}
                  <span className="pin-tile-grade">{climb.grade}</span>
                  <span>{climb.angle}°</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
