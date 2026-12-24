/**
 * User-facing release notes, newest first. Shown once per version by
 * components/WhatsNew.tsx. Keep bullets short and plain (English UI).
 *
 * `silent: true` marks a release that updates by itself with no banner and is
 * never listed. It must match SILENT_UPDATE in public/sw.js (the build fails
 * otherwise).
 */
export interface ChangelogEntry {
  version: string
  title: string
  items: string[]
  silent?: boolean
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.5.0',
    title: 'Pin your projects',
    items: [
      'Open a climb and tap Pin. Up to six climbs stay on top of every screen, one tap away',
      'On the phone the “On the board” bar now also shows on the page of the climb that is lit',
      'Back from a climb no longer lands a few rows off in a scrolled list',
      'The bar appears as soon as the lights are sent, even if the phone never confirms it',
    ],
  },
  {
    version: '1.4.0',
    title: 'Browse while the board stays lit',
    items: [
      'Opening another climb no longer changes the board. Tap “Switch board to this climb” when you want it lit',
      'A bar above the menu shows what is on the board right now. Tap it to jump back',
      'On a computer the climb opens next to the list, so the list stays in place',
      'Back from a climb returns to the same spot in the list',
      'New “No match” badge on climbs where both hands may not share a hold',
    ],
  },
  {
    version: '1.3.0',
    title: 'Hold AR v2: better generated climbs',
    items: [
      'A new model trained on climbs from every angle, and taught which climbs people actually climb and rate well',
      'It knows where each hold is on the wall, so moves and feet make more sense',
      'Each Generate tries several climbs and keeps the one that looks most like a real climb of your grade',
      'Smaller download: the model is about a third of the old size',
    ],
  },
  {
    version: '1.2.0',
    title: 'Updates, news and offline',
    items: [
      'When a new version is ready, a banner asks before updating. Tap Later to keep going',
      'This card shows what changed after each update',
      'A note shows climbs added to the catalog since your last visit',
      'Works without internet: Set, your drafts, Playground and climbs you opened before still open. New climbs load when you are back online',
    ],
  },
  {
    version: '1.1.8',
    title: 'Light the board from iPhone',
    items: [
      'Safari on iPhone and iPad can light the board with the free iOSWebBLE extension. The Bluetooth panel shows how to set it up',
    ],
  },
]
