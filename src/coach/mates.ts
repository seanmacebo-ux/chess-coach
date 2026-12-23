/** Reading a checkmate: what gives it, what helps, and why the king cannot leave. */

import { Chess } from 'chess.js'
import type { Color, PieceSymbol, Square } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import type { Pointer } from './pointers'

export interface MateRead {
  king: Square
  /** The pieces giving check. Two of them is a double check. */
  givers: { square: Square; type: PieceSymbol }[]
  /** What guards the giver when the king is next to it. */
  guards: { square: Square; type: PieceSymbol }[]
  /** Squares beside the king held by its own pieces. */
  blocked: Square[]
  /** Squares beside the king you control, and one piece that does it. */
  covered: { square: Square; by: Square; type: PieceSymbol }[]
}

const around = (sq: Square): Square[] => {
  const f = sq.charCodeAt(0)
  const r = Number(sq[1])
  const out: Square[] = []
  for (let df = -1; df <= 1; df++)
    for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue
      const [x, y] = [f + df, r + dr]
      if (x >= 97 && x <= 104 && y >= 1 && y <= 8) out.push(`${String.fromCharCode(x)}${y}` as Square)
    }
  return out
}

export function readMate(fen: string): MateRead | null {
  const board = new Chess(fen)
  if (!board.isCheckmate()) return null
  const them: Color = board.turn()
  const you: Color = them === 'w' ? 'b' : 'w'
  const king = board.findPiece({ type: 'k', color: them })[0]!
  const on = (s: Square) => ({ square: s, type: board.get(s)!.type })
  const givers = board.attackers(king, you).map(on)
  const near = around(king)
  const guards = givers.filter((g) => near.includes(g.square)).flatMap((g) => board.attackers(g.square, you).map(on))

  // Lift the king off first, or it hides the squares behind it from the piece checking it.
  const open = new Chess(fen)
  open.remove(king)
  const blocked: Square[] = []
  const covered: MateRead['covered'] = []
  for (const sq of near) {
    if (board.get(sq)?.color === them) {
      blocked.push(sq)
      continue
    }
    const by = open.attackers(sq, you)
    // Prefer a piece that is not the one giving check: it shows who is helping.
    const pick = by.find((s) => !givers.some((g) => g.square === s)) ?? by[0]
    if (pick) covered.push({ square: sq, by: pick, type: board.get(pick)!.type })
  }
  return { king, givers, guards, blocked, covered }
}

export type MateShape =
  | 'double' | 'knight' | 'pawn' | 'back-row' | 'queen-king' | 'queen-pawn' | 'queen-bishop'
  | 'queen-knight' | 'queen-rook' | 'queen-far' | 'rook-king' | 'two-rooks' | 'rook-knight' | 'rook-bishop' | 'bishop' | 'other'

const edge = (s: Square) => 'ah'.includes(s[0]!) || '18'.includes(s[1]!)

export function shapeOf(m: MateRead): MateShape {
  const g = m.givers[0]!
  if (m.givers.length > 1) return 'double'
  if (g.type === 'n') return 'knight'
  if (g.type === 'p') return 'pawn'
  if (g.type === 'b') return 'bishop'
  const row = m.king[1]!
  if (g.square[1] === row && '18'.includes(row) && m.blocked.filter((s) => s[1] !== row).length >= 2) return 'back-row'
  const helpers = m.guards.map((x) => x.type)
  if (g.type === 'q') {
    if (m.guards.length === 0) return 'queen-far'
    if (helpers.includes('p')) return 'queen-pawn'
    if (helpers.includes('k')) return 'queen-king'
    if (helpers.includes('b')) return 'queen-bishop'
    if (helpers.includes('n')) return 'queen-knight'
    if (helpers.includes('r')) return 'queen-rook'
    return 'other'
  }
  if (helpers.includes('n')) return 'rook-knight'
  if (helpers.includes('b')) return 'rook-bishop'
  const types = new Set(m.covered.filter((c) => c.by !== g.square).map((c) => c.type))
  if (edge(m.king) && types.size === 1 && types.has('r')) return 'two-rooks'
  if (edge(m.king) && types.has('k')) return 'rook-king'
  return 'other'
}

const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** The mate taken apart: who checks, who guards, who shuts each exit. */
export function matePointers(fen: string): Pointer[] {
  const m = readMate(fen)
  if (!m) return []
  const arrow = (from: Square, to: Square, brush: string): DrawShape => ({ orig: from as Key, dest: to as Key, brush })
  const ring = (at: Square, brush: string): DrawShape => ({ orig: at as Key, brush })
  const out: Pointer[] = [
    {
      kind: 'mate',
      tone: 'red',
      text: m.givers.length > 1 ? 'Two checks at once' : `${cap(NAME[m.givers[0]!.type])} checks`,
      shapes: m.givers.map((g) => arrow(g.square, m.king, 'red')),
    },
  ]
  const guard = m.guards[0]
  if (guard && m.givers.length === 1) {
    const g = m.givers[0]!
    out.push({
      kind: 'covers', tone: 'blue',
      text: `${cap(NAME[guard.type])} guards ${NAME[g.type]}`,
      shapes: [arrow(guard.square, g.square, 'blue')],
    })
  }
  const helpers = new Map<Square, Square[]>()
  const own: Square[] = []
  for (const c of m.covered) {
    if (m.givers.some((g) => g.square === c.by)) own.push(c.square)
    else if (!m.givers.some((g) => g.square === c.square)) helpers.set(c.by, [...(helpers.get(c.by) ?? []), c.square])
  }
  const type = new Map(m.covered.map((c) => [c.by, c.type]))
  for (const [by, squares] of helpers) {
    out.push({
      kind: 'covers', tone: 'blue',
      text: `${cap(NAME[type.get(by)!])} shuts ${squares.length === 1 ? 'one exit' : `${squares.length} exits`}`,
      shapes: squares.map((s) => arrow(by, s, 'blue')),
    })
  }
  if (own.length > 0) {
    out.push({ kind: 'covers', tone: 'red', text: `${cap(NAME[m.givers[0]!.type])} shuts the rest`, shapes: own.map((s) => ring(s, 'red')) })
  }
  if (m.blocked.length > 0) {
    out.push({ kind: 'shut-in', tone: 'yellow', text: 'Own pieces block', shapes: m.blocked.map((s) => ring(s, 'yellow')) })
  }
  return out
}
