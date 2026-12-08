import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackToClimbs } from '@/components/BackToClimbs'
import { ClimbDetail } from '@/components/ClimbDetail'
import { getClimbById } from '@/lib/climbs'
import type { Climb } from '@/types'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0]
  return v
}

function climbFromQuery(
  id: string,
  sp: Record<string, string | string[] | undefined>,
): Climb | null {
  const frames = first(sp.frames)
  const name = first(sp.name)
  if (!frames || !name) return null

  const angle = Number(first(sp.angle) ?? '40')
  return {
    id,
    name,
    grade: first(sp.grade) || '—',
    angle: Number.isFinite(angle) ? angle : 40,
    frames,
    setter: first(sp.setter),
    notes: first(sp.notes),
    noMatch: first(sp.nm) === '1' || undefined,
    source: 'boardsesh',
  }
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { id } = await params
  const sp = await searchParams
  const climb = climbFromQuery(id, sp) ?? getClimbById(id)
  return {
    title: climb ? climb.name : 'Climb',
  }
}

export default async function ClimbPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const sp = await searchParams
  const climb = climbFromQuery(id, sp) ?? getClimbById(id)
  if (!climb) notFound()

  const from = first(sp.from)

  return (
    <main className="ui-shell">
      <div className="climb-back-bar">
        <BackToClimbs from={from} />
        <span className="climb-back-bar-title" aria-hidden>
          {climb.name}
        </span>
      </div>

      <ClimbDetail climb={climb} />

      <p className="ui-meta leading-relaxed">
        Catalog:{' '}
        <a
          href="https://www.boardsesh.com"
          target="_blank"
          rel="noopener noreferrer"
          className="ui-link"
        >
          Boardsesh
        </a>{' '}
        daily snapshots
        {climb.source && climb.source !== 'boardsesh' && (
          <span className="text-faint"> ({climb.source})</span>
        )}
        {' · '}
        layout / BLE via Aurora BoardLib +{' '}
        <a
          href="https://github.com/Stevie-Ray/hangtime-grip-connect"
          target="_blank"
          rel="noopener noreferrer"
          className="ui-link"
        >
          grip-connect
        </a>
      </p>
    </main>
  )
}
