'use client'

/**
 * Pinned climbs ("projects"): up to six tiles that stay on top of every
 * screen, like pinned tabs. Stored on this device only.
 */

import { useSyncExternalStore } from 'react'
import { climbKey } from '@/lib/on-board'
import type { Climb } from '@/types'

export const MAX_PINS = 6

const STORAGE_KEY = 'kilterboard:pins'
const EVENT = 'kb:pins'
const EMPTY: Climb[] = []

let cached: Climb[] = EMPTY
let cachedRaw: string | null = null

function isClimb(v: unknown): v is Climb {
  const c = v as Partial<Climb> | null
  return (
    !!c &&
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.grade === 'string' &&
    typeof c.angle === 'number' &&
    typeof c.frames === 'string'
  )
}

function read(): Climb[] {
  if (typeof window === 'undefined') return EMPTY
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return cached
  }
  if (raw === cachedRaw) return cached
  cachedRaw = raw
  try {
    const list: unknown = raw ? JSON.parse(raw) : null
    cached = Array.isArray(list) ? list.filter(isClimb).slice(0, MAX_PINS) : EMPTY
  } catch {
    cached = EMPTY
  }
  return cached
}

function write(next: Climb[]): void {
  try {
    const raw = JSON.stringify(next)
    localStorage.setItem(STORAGE_KEY, raw)
    cachedRaw = raw
  } catch {
    /* private mode / full storage: keep it in memory for this tab */
  }
  cached = next
  window.dispatchEvent(new Event(EVENT))
}

/** Pins or unpins. Returns false when all six places are taken. */
export function togglePin(climb: Climb): boolean {
  const pins = read()
  const key = climbKey(climb)
  if (pins.some((p) => climbKey(p) === key)) {
    write(pins.filter((p) => climbKey(p) !== key))
    return true
  }
  if (pins.length >= MAX_PINS) return false
  write([...pins, climb])
  return true
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) cb()
  }
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function usePins(): Climb[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}
