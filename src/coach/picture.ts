/** The still picture on a tactic's card: what it looks like when it works. */

import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Mark } from './ideas'
import { matePointers } from './mates'
import { pointersFor, type PointerKind } from './pointers'

export interface Picture { fen: string; marks: Mark[]; flipped: boolean }

/** Tactics you can see in one frame, once the move is on the board. */
const SEEN: Record<string, PointerKind> = {
  'knight-fork': 'fork', 'queen-fork': 'fork', 'pawn-fork': 'fork', 'other-fork': 'fork',
  'eg-knight-fork': 'fork', 'eg-king-fork': 'fork', 'eg-queen-fork': 'fork',
  pin: 'pin', 'eg-pin': 'pin',
  skewer: 'skewer', 'eg-skewer': 'skewer', 'eg-rook-trick': 'skewer',
  discovered: 'discovered', 'eg-discovered': 'discovered', 'double-check': 'discovered',
}
/** The trick is how you get there, so the finished mate would miss the point. */
const STORY = new Set(['deflection', 'decoy', 'clearance', 'interference', 'f7-attack', 'king-hunt', 'in-between', 'quiet', 'save-it'])
/** One arrow says it all. */
const ONE_ARROW = new Set(['hanging', 'save-it', 'quiet'])

const uci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const marksOf = (shapes: DrawShape[]): Mark[] => shapes.map((s) => ({
  brush: s.brush as Mark['brush'],
  from: s.orig as Square,
  ...(s.dest ? { to: s.dest as Square } : {}),
  imagined: false,
}))

export function pictureOf(id: string, example: { f: string; l: string[]; e?: 'win' | 'draw' }): Picture {
  const board = new Chess(example.f)
  const flipped = board.turn() === 'b'
  const kind = SEEN[id]
  for (const [i, u] of example.l.entries()) {
    const before = board.fen()
    const { san } = board.move(uci(u))
    if (i % 2 || !kind) continue
    const hit = pointersFor(before, san, { limit: 9 })?.pointers.find((p) => p.kind === kind)
    if (hit) return { fen: board.fen(), marks: marksOf(hit.shapes), flipped }
  }
  const mate = STORY.has(id) ? [] : matePointers(board.fen())
  if (mate.length > 0) return { fen: board.fen(), marks: marksOf(mate.flatMap((p) => p.shapes)), flipped }

  // Everything else is a short story: your move, their answer, your move.
  const moves = example.e || ONE_ARROW.has(id) ? 1 : 3
  return {
    fen: example.f,
    marks: example.l.slice(0, moves).map((u, i): Mark => ({
      brush: i % 2 ? 'yellow' : 'green', from: u.slice(0, 2) as Square, to: u.slice(2, 4) as Square, imagined: false,
    })),
    flipped,
  }
}
