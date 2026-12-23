/** Games from the books that really went down this line. */

import { useEffect, useState } from 'react'
import type { Side } from '../content/openings'
import type { Played } from './LineWalk'

interface Data {
  games: { t: string; w: string; b: string; r: string; k: string; m: string }[]
  lines: Record<string, { n: number; from: number }[]>
}

export interface OpenGame extends Played {
  title: string
  moves: string[]
}

const ending = (g: Data['games'][number]) =>
  g.r === '1-0' ? `${g.w} won.` : g.r === '0-1' ? `${g.b} won.` : 'Draw.'

export function BookGames({
  lineKey,
  side,
  onOpen,
}: {
  lineKey: string
  side: Side
  onOpen: (g: OpenGame) => void
}) {
  const [data, setData] = useState<Data | null>(null)
  useEffect(() => {
    let cancelled = false
    void import('../content/book-games.json').then((m) => !cancelled && setData(m.default as Data))
    return () => {
      cancelled = true
    }
  }, [])

  const found = data?.lines[lineKey] ?? []
  if (!data || found.length === 0) return null
  return (
    <div className="slot">
      <div className="slot-label">From your books</div>
      {found.map(({ n, from }) => {
        const g = data.games[n]!
        const won = g.r === (side === 'white' ? '1-0' : '0-1')
        return (
          <button
            key={n}
            className="play-line"
            onClick={() =>
              onOpen({ title: g.t, moves: g.m.split(' '), white: g.w, black: g.b, over: ending(g), startAt: from })
            }
          >
            <span className="play-line-main">{g.t} ▸</span>
            <span className="play-line-sub">
              {ending(g)}
              {won ? ' Your side.' : ''} {g.k}.
            </span>
          </button>
        )
      })}
    </div>
  )
}
