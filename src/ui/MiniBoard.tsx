/** A small still picture of a position with its arrows. Not playable. */

import { Chess } from 'chess.js'
import type { Mark } from '../coach/ideas'

const ROLE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as const
const COLOUR = { red: '#c0392b', blue: '#2a6fb0', yellow: '#d49a00', green: '#3f8f2f' } as const

export function MiniBoard({ fen, marks, flipped = false }: { fen: string; marks: Mark[]; flipped?: boolean }) {
  const at = (sq: string): [number, number] => {
    const file = sq.charCodeAt(0) - 97
    const row = 8 - Number(sq[1])
    return flipped ? [7 - file, 7 - row] : [file, row]
  }
  return (
    <span className="mini" aria-hidden="true">
      {new Chess(fen).board().flat().map((c) => {
        if (!c) return null
        const [x, y] = at(c.square)
        return (
          <span
            key={c.square}
            className={`pc ${ROLE[c.type]} ${c.color === 'w' ? 'white' : 'black'}`}
            style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%` }}
          />
        )
      })}
      <svg viewBox="0 0 8 8">
        {marks.map((m, i) => {
          const [x1, y1] = at(m.from)
          const colour = COLOUR[m.brush]
          if (!m.to) return <circle key={i} cx={x1 + 0.5} cy={y1 + 0.5} r={0.42} fill="none" stroke={colour} strokeWidth={0.12} />
          const [x2, y2] = at(m.to)
          const len = Math.hypot(x2 - x1, y2 - y1)
          const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len]
          const [tx, ty] = [x2 + 0.5 - ux * 0.1, y2 + 0.5 - uy * 0.1]
          const [bx, by] = [tx - ux * 0.5, ty - uy * 0.5]
          return (
            <g key={i} opacity={0.85}>
              <line x1={x1 + 0.5} y1={y1 + 0.5} x2={bx} y2={by} stroke={colour} strokeWidth={0.2} />
              <polygon points={`${tx},${ty} ${bx - uy * 0.3},${by + ux * 0.3} ${bx + uy * 0.3},${by - ux * 0.3}`} fill={colour} />
            </g>
          )
        })}
      </svg>
    </span>
  )
}
