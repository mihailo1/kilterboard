'use client'

/**
 * What is lit on the physical board right now ("now playing").
 *
 * Set when the user taps Set / Switch, cleared on Clear lights. Opening another
 * climb never changes it: the board keeps showing this one until the user
 * switches. LEDs stay lit after the page closes or Bluetooth drops, so the
 * record lives in localStorage (with an expiry so yesterday's session is gone).
 */

import { useSyncExternalStore } from 'react'
import type { Climb } from '@/types'

export interface OnBoardItem {
  /** Climb id + angle, or `custom:<path>` for Set / Hold AR drafts. */
  key: string
  name: string
  grade?: string
  angle?: number
  noMatch?: boolean
  /** Where tapping the "On board" bar goes. */
  href: string
  /** Full climb, so the desktop list can open it in the side pane. */
  climb?: Climb
  at: number
}

const STORAGE_KEY = 'kilterboard:on-board'
const MAX_AGE_MS = 8 * 60 * 60 * 1000
const EVENT = 'kb:on-board'

export function climbKey(climb: Pick<Climb, 'id' | 'angle'>): string {
  return `${climb.id}@${climb.angle}`
}

let cached: OnBoardItem | null | undefined
let cachedRaw: string | null = null

function read(): OnBoardItem | null {
  if (typeof window === 'undefined') return null
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return cached ?? null
  }
  if (cached !== undefined && raw === cachedRaw) return cached
  cachedRaw = raw
  try {
    const item = raw ? (JSON.parse(raw) as OnBoardItem) : null
    cached = item && Date.now() - item.at < MAX_AGE_MS ? item : null
  } catch {
    cached = null
  }
  return cached
}

export function getOnBoard(): OnBoardItem | null {
  return read()
}

/** `at` defaults to now; pass a full item to put an earlier record back as is. */
export function setOnBoard(item: (Omit<OnBoardItem, 'at'> & { at?: number }) | null): void {
  const next = item ? { ...item, at: item.at ?? Date.now() } : null
  cached = next
  try {
    if (next) {
      cachedRaw = JSON.stringify(next)
      localStorage.setItem(STORAGE_KEY, cachedRaw)
    } else {
      cachedRaw = null
      localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    /* private mode: keep it in memory for this tab */
  }
  window.dispatchEvent(new Event(EVENT))
}

export function onBoardFromClimb(climb: Climb, href: string): Omit<OnBoardItem, 'at'> {
  return {
    key: climbKey(climb),
    name: climb.name,
    grade: climb.grade,
    angle: climb.angle,
    noMatch: climb.noMatch,
    href,
    climb,
  }
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb()
  }
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useOnBoard(): OnBoardItem | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

/* ——— Desktop split view: which climb the side pane shows ——— */

const SELECT_EVENT = 'kb:select-climb'

/** Ask the desktop climbs list to open `climb` in its side pane. */
export function requestSelectClimb(climb: Climb): void {
  window.dispatchEvent(new CustomEvent<Climb>(SELECT_EVENT, { detail: climb }))
}

export function onSelectClimbRequest(cb: (climb: Climb) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<Climb>).detail)
  window.addEventListener(SELECT_EVENT, handler)
  return () => window.removeEventListener(SELECT_EVENT, handler)
}
