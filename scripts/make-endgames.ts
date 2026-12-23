/**
 * Build positions for endgame ideas the puzzle corpus barely covers.
 *
 * Positions are placed at random in the shape of the idea, then kept only when
 * Stockfish agrees that ONE move works at every one of your turns: the best
 * move wins (or holds) and the second best does not. Seeded, so a run repeats.
 *
 *   npm run make:endgames -- eg-king-fork [seconds] [worker]
 *
 * Run several workers side by side; each starts from its own seed and writes
 * scripts/made/<idea>.<worker>.json, which build-patterns.ts reads.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { pointersFor } from '../src/coach/pointers'
import { lineScore } from '../src/engine/types'

type Placed = [PieceSymbol, Color, Square]
interface Idea {
  /** Your pieces are always White here; the finished position may be flipped. */
  place: () => Placed[] | null
  /** Is this the idea, judged on the first move and the line that follows? */
  first: (m: Move, b: Chess) => boolean
  line: (moves: Move[], start: Chess) => boolean
  /** The reply that shows the idea, when it is not the engine's first choice. */
  reply?: (b: Chess) => Move | undefined
  goal: 'win' | 'draw' | 'either'
  /** Depth of the first look. Pawn races need more than piece play. */
  quick?: number
  /** Known good positions to search around from the start. */
  known?: string[]
  /** Share of tries spent near positions that worked. */
  nudges?: number
  yourMoves: [min: number, max: number]
  /** Two positions with the same key are too alike to keep both. */
  key: (first: Move, b: Chess) => string
}

const WANT = 14
const [, , ideaId = '', seconds = '55', worker = '1'] = process.argv

let seed = [...`${ideaId}${worker === '1' ? '' : worker}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
const rnd = (n: number) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor((seed / 2 ** 32) * n)
}
const pick = <T,>(xs: readonly T[]): T => xs[rnd(xs.length)]!
const sq = (f: number, r: number) => (f < 0 || f > 7 || r < 0 || r > 7 ? null : (('abcdefgh'[f]! + (r + 1)) as Square))
const at = (s: Square): [number, number] => [s.charCodeAt(0) - 97, Number(s[1]) - 1]
const gap = (a: Square, b: Square) => Math.max(Math.abs(at(a)[0] - at(b)[0]), Math.abs(at(a)[1] - at(b)[1]))
const anywhere = () => sq(rnd(8), rnd(8))!
const near = (s: Square, steps: [number, number][]) =>
  steps.map(([f, r]) => sq(at(s)[0] + f, at(s)[1] + r)).filter((x): x is Square => x !== null)
const KNIGHT: [number, number][] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const AROUND: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
/** A few ordinary pawns, so the board looks like a game. */
const pawns = (mine: number, theirs: number): Placed[] => [
  ...Array.from({ length: mine }, (): Placed => ['p', 'w', sq(rnd(8), 1 + rnd(3))!]),
  ...Array.from({ length: theirs }, (): Placed => ['p', 'b', sq(rnd(8), 4 + rnd(3))!]),
]

const IDEAS: Record<string, Idea> = {
  'eg-rook-trick': {
    place: () => [
      ['r', 'w', 'a8'], ['p', 'w', 'a7'], ['r', 'b', sq(0, rnd(5))!],
      ['k', 'b', pick(['c7', 'd7', 'e7', 'f7'] as Square[])], ['k', 'w', sq(1 + rnd(7), rnd(4))!],
      ...pawns(rnd(4), rnd(4)),
    ],
    first: (m) => m.piece === 'r' && m.from === 'a8' && m.to[1] === '8' && !m.san.includes('+'),
    reply: (b) => b.moves({ verbose: true }).find((m) => m.to === 'a7' && m.piece === 'r'),
    line: (ms, start) => ms.length === 3 && kindsAt(start, ms, 2).has('skewer'),
    goal: 'win',
    yourMoves: [2, 2],
    key: (_m, b) => `${find(b, 'k', 'b')}${b.board().flat().filter((p) => p?.type === 'p').length}`,
  },
  'eg-king-fork': {
    place: () => {
      const hub = sq(1 + rnd(6), 1 + rnd(6))!
      const round = near(hub, AROUND)
      const spots = [pick(round), pick(round)]
      const king = pick(round)
      const far = anywhere()
      if (gap(far, hub) < 3 || spots.some((s) => gap(far, s) < 2)) return null
      // Level material, so winning a piece is what wins the game.
      const [big, small] = [pick(['n', 'b', 'r'] as const), pick(['n', 'b'] as const)]
      const n = 1 + rnd(3)
      return [
        ['k', 'w', king], ['k', 'b', far], [big, 'b', spots[0]!], [small, 'b', spots[1]!],
        [big === 'r' ? 'r' : pick(['n', 'b'] as const), 'w', anywhere()], [pick(['n', 'b'] as const), 'w', anywhere()],
        ...pawns(n, n),
      ]
    },
    first: (m, b) => {
      if (m.piece !== 'k' || m.captured) return false
      const hit = near(m.to, AROUND).filter((s) => b.get(s)?.color === 'b' && b.get(s)?.type !== 'p')
      if (hit.length < 2) return false
      // Nothing else may be hanging, or the fork is not the reason you win.
      const pieces = b.board().flat().filter((p) => p && p.type !== 'p' && p.type !== 'k')
      if (pieces.some((p) => b.attackers(p!.square, p!.color === 'w' ? 'b' : 'w').some((a) => b.get(a)?.type !== 'k'))) return false
      // Whatever they answer, a piece must still be there for the king to take.
      const after = new Chess(b.fen())
      after.move(m.san)
      const saved = after.moves().some((reply) => {
        after.move(reply)
        const falls = after.moves({ verbose: true }).some((x) => x.piece === 'k' && x.captured && x.captured !== 'p')
        after.undo()
        return !falls
      })
      return !saved && kindsAt(b, [m], 0).has('fork')
    },
    line: (ms) => ms.length === 3 && ms[2]!.piece === 'k' && Boolean(ms[2]!.captured) && ms[2]!.captured !== 'p',
    goal: 'win',
    yourMoves: [2, 2],
    quick: 7,
    nudges: 0.75,
    known: [
      '4k3/8/1nb5/3p1pB1/1K6/P2N4/P7/8 w - - 0 1',
      '8/1p6/7K/5b1p/P2k3r/8/5P2/R3B3 w - - 0 1',
      '1k6/4Prp1/8/5P1P/1P3r2/8/3b4/5K2 w - - 0 1',
      '8/8/1n4p1/1P2N3/1K1r1P2/7k/7p/1R6 w - - 0 1',
      '2k5/1p5p/2P3p1/p1b5/2p1n3/P7/1PK2P2/3N4 w - - 0 1',
    ],
    key: (m, b) => `${m.to}${near(m.to, AROUND).filter((s) => b.get(s)?.color === 'b').map((s) => b.get(s)!.type).join('')}`,
  },
  'eg-underpromote': {
    place: () => {
      const top = sq(rnd(8), 7)!
      const jumps = near(top, KNIGHT)
      const king = pick(jumps)
      const target = pick(jumps)
      return [
        ['p', 'w', sq(at(top)[0], 6)!], ['k', 'b', king], [pick(['q', 'r', 'q'] as const), 'b', target],
        ['k', 'w', anywhere()], ...(rnd(3) === 0 ? [['r', 'w', anywhere()] as Placed] : []), ...pawns(1 + rnd(3), rnd(3)),
      ]
    },
    first: (m: Move) => m.promotion === 'n',
    line: (ms) => ms.length === 3 && ['q', 'r'].includes(ms[2]!.captured ?? '') && ms[2]!.piece === 'n',
    goal: 'win',
    yourMoves: [2, 2],
    key: (m, b) => `${m.to}${find(b, 'k', 'b')}`,
  },
  'eg-reti': {
    place: () => {
      // Your pawn is far up and nearly caught; theirs is loose on the other side.
      const mine = sq(rnd(8), 3 + rnd(3))!
      const theirs = sq(rnd(8), 2 + rnd(4))!
      const guard = sq(at(mine)[0] + rnd(5) - 2, at(mine)[1] + rnd(4) - 1)
      const king = sq(at(theirs)[0] + rnd(7) - 3, at(theirs)[1] + 1 + rnd(5))
      return guard && king ? [['k', 'w', king], ['k', 'b', guard], ['p', 'w', mine], ['p', 'b', theirs]] : null
    },
    quick: 13,
    nudges: 0.7,
    known: ['7K/8/k1P5/7p/8/8/8/8 w - - 0 1', '7K/8/2k3p1/8/3P4/8/8/8 w - - 0 1', '5K2/8/5p2/4k3/2P5/8/8/8 w - - 0 1'],
    // Diagonal, nearer to both pawns, and starting too far away to simply catch theirs.
    first: (m, b) => {
      const mine = find(b, 'p', 'w')!
      const theirs = find(b, 'p', 'b')!
      const queenOn = sq(at(theirs)[0], 0)!
      const step = [0, 1].every((i) => at(m.from)[i] !== at(m.to)[i])
      return m.piece === 'k' && step && gap(m.to, theirs) <= gap(m.from, theirs) && gap(m.to, mine) < gap(m.from, mine) &&
        gap(m.from, queenOn) > at(theirs)[1] + 1 && Math.abs(at(mine)[0] - at(theirs)[0]) >= 2
    },
    line: (ms) => ms.length >= 3 && ms[2]!.piece === 'k',
    goal: 'either',
    yourMoves: [2, 4],
    key: (_m, b) => `${find(b, 'p', 'w')}${find(b, 'p', 'b')![0]}`,
  },
}

/** A neighbour of a position that worked: one or two men moved a step. */
function nudge(fen: string): Placed[] | null {
  const men = new Chess(fen).board().flat().flatMap((p): Placed[] => (p ? [[p.type, p.color, p.square]] : []))
  for (let n = 1 + rnd(3); n > 0; n--) {
    const man = pick(men)
    const to = pick(near(man[2], AROUND))
    man[2] = to
  }
  return men
}

function find(b: Chess, type: PieceSymbol, color: Color): Square | undefined {
  return b.findPiece({ type, color })[0]
}
function kindsAt(start: Chess, ms: Move[], i: number): Set<string> {
  const b = new Chess(start.fen())
  for (const m of ms.slice(0, i)) b.move(m.san)
  return new Set(pointersFor(b.fen(), ms[i]!.san, { limit: 9 })!.pointers.map((p) => p.kind))
}

function setUp(placed: Placed[]): Chess | null {
  const b = new Chess()
  b.clear()
  for (const [type, color, square] of placed) {
    if (b.get(square) || (type === 'p' && /[18]/.test(square[1]!)) || !b.put({ type, color }, square)) return null
  }
  const fen = b.fen().split(' ')
  try {
    // Not legal if the side that just moved is still in check.
    if (new Chess(`${fen[0]} b - - 0 1`).isCheck()) return null
    const out = new Chess(`${fen[0]} w - - 0 1`)
    return out.isCheck() || out.isGameOver() ? null : out
  } catch {
    return null
  }
}

/** Same position, other colour, and half the time left to right as well. */
function turnRound(fen: string, line: string[], colour: boolean, mirror: boolean) {
  const rows = fen.split(' ')[0]!.split('/').map((row) => row.replace(/\d/g, (d) => '.'.repeat(Number(d))))
  let grid = mirror ? rows.map((r) => [...r].reverse().join('')) : rows
  if (colour) grid = grid.reverse().map((r) => [...r].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(''))
  const board = grid.map((r) => r.replace(/\.+/g, (d) => String(d.length))).join('/')
  const spot = (s: string) => {
    const [f, r] = at(s as Square)
    return sq(mirror ? 7 - f : f, colour ? 7 - r : r)!
  }
  return { f: `${board} ${colour ? 'b' : 'w'} - - 0 1`, l: line.map((u) => spot(u.slice(0, 2)) + spot(u.slice(2, 4)) + u.slice(4)) }
}

const engine = new NodeEngine()
const WIN = 300

/** The one move that works here, or null when there is none or more than one. */
async function onlyMove(b: Chess, goal: Idea['goal'], depth: number): Promise<{ uci: string; goal: 'win' | 'draw' } | null> {
  const [best, second] = (await engine.analyse(b.fen(), { depth, multipv: 2 })).lines
  if (!best || !second) return null
  const top = lineScore(best)
  const next = lineScore(second)
  if (goal !== 'draw' && top >= WIN && next <= 100) return { uci: best.pv[0]!, goal: 'win' }
  if (goal !== 'win' && Math.abs(top) <= 40 && next <= -WIN) return { uci: best.pv[0]!, goal: 'draw' }
  return null
}

async function lineFrom(idea: Idea, start: Chess, depth: number): Promise<Move[] | null> {
  const b = new Chess(start.fen())
  const out: Move[] = []
  let goal = idea.goal
  for (let n = 0; n < idea.yourMoves[1]; n++) {
    const only = await onlyMove(b, goal, depth)
    if (!only) break
    goal = only.goal
    const probe = b.move({ from: only.uci.slice(0, 2), to: only.uci.slice(2, 4), promotion: only.uci[4] })
    if (n === 0 && !idea.first(probe, start)) return null
    out.push(probe)
    if (b.isGameOver() || n === idea.yourMoves[1] - 1) break
    const shown = idea.reply?.(b)
    const uci = (await engine.analyse(b.fen(), { depth, multipv: 1 })).lines[0]!.pv[0]!
    if (idea.reply && !shown) return null
    out.push(b.move(shown?.san ?? { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))
  }
  if (out.length % 2 === 0) out.pop()
  return (out.length + 1) / 2 >= idea.yourMoves[0] && idea.line(out, start) ? out : null
}

async function main() {
  const idea = IDEAS[ideaId]
  if (!idea) throw new Error(`Pick one of: ${Object.keys(IDEAS).join(', ')}`)
  mkdirSync('scripts/made', { recursive: true })
  const until = Date.now() + Number(seconds) * 1000
  const keys = new Set<string>()
  const kept: { i: string; f: string; l: string[] }[] = []
  let tried = 0
  const good = [...(idea.known ?? [])]
  const seen = new Set<string>()
  while (kept.length < WANT && Date.now() < until) {
    const placed = good.length > 0 && rnd(100) < 100 * (idea.nudges ?? 0.2) ? nudge(pick(good)) : idea.place()
    const start = placed && setUp(placed)
    if (!start || seen.has(start.fen())) continue
    seen.add(start.fen())
    // Cheap test before the engine is asked anything: can the idea even be played?
    const could = start.moves({ verbose: true }).find((m) => idea.first(m, start))
    if (!could || keys.has(idea.key(could, start))) continue
    tried++
    const quick = await onlyMove(start, idea.goal, idea.quick ?? 9)
    if (!quick) continue
    const line = await lineFrom(idea, start, 14)
    if (!line || keys.has(idea.key(line[0]!, start))) continue
    await engine.newGame()
    const sure = await lineFrom(idea, start, 21)
    if (!sure || sure[0]!.san !== line[0]!.san) continue
    keys.add(idea.key(sure[0]!, start))
    const ucis = sure.map((m) => m.from + m.to + (m.promotion ?? ''))
    good.push(start.fen())
    const n = kept.length
    kept.push({ i: `made-${ideaId.slice(3)}-${worker}-${n + 1}`, ...turnRound(start.fen(), ucis, n % 2 === 1, n % 4 >= 2) })
    writeFileSync(`scripts/made/${ideaId}.${worker}.json`, JSON.stringify(kept, null, 1) + '\n')
    console.log(`${kept.length}  ${start.fen()}  ${sure.map((m) => m.san).join(' ')}`)
  }
  console.log(`${ideaId}: kept ${kept.length} of ${tried} tried`)
  process.exit(0)
}
void main()
