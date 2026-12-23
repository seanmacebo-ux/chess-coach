/**
 * Pick the worked examples for each tactics pattern.
 *
 * Reads the shipped puzzle bands, keeps a position only when the pattern shows
 * up on the board, and writes src/content/patterns.json.
 *
 *   npm run build:patterns
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess, type Move } from 'chess.js'
import { pointersFor, type PointerKind } from '../src/coach/pointers'
import { PATTERNS } from '../src/content/patterns'
import { hydrate, type RawPuzzle } from '../src/data/puzzles'
import { levelOf } from '../src/coach/levels'
import { features, loadModel, rate } from './lib/difficulty'
import { NodeEngine } from './lib/engine-node'

const BANDS = [600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200]
/** Built positions top a set up to this many. */
const PER_PATTERN = 12
/** Ratings to aim for, five a level, so each position is a small step up from the last. */
const AIM = [
  [600, 640, 680, 720, 760],
  [800, 860, 920, 980, 1030],
  [1080, 1150, 1220, 1290, 1370],
  [1430, 1530, 1630, 1750, 1880],
]

/** `kinds` is worked out on first use; most positions are ruled out by theme alone. */
interface Step { move: Move; readonly kinds: Set<PointerKind>; before: Chess }
interface Candidate { id: string; fen: string; line: string[]; rating: number; themes: Set<string>; steps: Step[]; pieces: number; setup?: string }

const VALUE: Record<string, number> = { p: 0, n: 3, b: 3, r: 5, q: 9, k: 0 }
function isEndgame(b: Chess): boolean {
  const total = (c: 'w' | 'b') => b.board().flat().reduce((n, p) => n + (p && p.color === c ? VALUE[p.type]! : 0), 0)
  return total('w') <= 9 && total('b') <= 9
}
const onlyPawns = (b: Chess) => b.board().flat().every((p) => !p || p.type === 'p' || p.type === 'k')

function candidates(): Candidate[] {
  const out: Candidate[] = []
  for (const band of BANDS) {
    const raws = JSON.parse(readFileSync(`public/puzzles/band-${band}.json`, 'utf8')) as RawPuzzle[]
    for (const raw of raws) {
      const p = hydrate(raw)
      if (!p || p.solution.length > (p.rating < 1050 ? 3 : 4) || p.pieces > (p.rating < 1050 ? 24 : 28)) continue
      const board = new Chess(p.fen)
      const steps: Step[] = []
      let tookOn: string | undefined
      for (const uci of p.line) {
        const before = new Chess(board.fen())
        const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        const cameTo = tookOn
        let kinds: Set<PointerKind> | undefined
        steps.push({
          move,
          before,
          get kinds() {
            kinds ??= new Set(pointersFor(before.fen(), move.san, { tookOn: cameTo, limit: 9 })!.pointers.map((x) => x.kind))
            return kinds
          },
        })
        tookOn = move.captured ? move.to : undefined
      }
      out.push({ id: p.id, fen: p.fen, line: p.line, rating: p.rating, themes: new Set(p.themes), steps, pieces: p.pieces, ...(p.setup ? { setup: p.setup } : {}) })
    }
  }
  return out
}

const mine = (c: Candidate) => c.steps.filter((_, i) => i % 2 === 0)
const does = (c: Candidate, kind: PointerKind, piece?: string) =>
  mine(c).some((s) => s.kinds.has(kind) && (!piece || piece.includes(s.move.piece)))
const end = (c: Candidate) => { const b = new Chess(c.fen); for (const s of c.steps) b.move(s.move.san); return b }
const eg = (c: Candidate) => isEndgame(c.steps[0]!.before)
const mates = (c: Candidate) => c.steps[c.steps.length - 1]!.move.san.endsWith('#')
const queens = (c: Candidate) => mine(c).some((s) => s.move.promotion === 'q')
const first = (c: Candidate) => c.steps[0]!

const RULES: Record<string, (c: Candidate) => boolean> = {
  'knight-fork': (c) => c.themes.has('fork') && does(c, 'fork', 'n') && !eg(c) && !mates(c),
  'queen-fork': (c) => c.themes.has('fork') && does(c, 'fork', 'q') && !eg(c) && !mates(c),
  'pawn-fork': (c) => c.themes.has('fork') && does(c, 'fork', 'p') && !mates(c),
  'other-fork': (c) => c.themes.has('fork') && does(c, 'fork', 'rb') && !does(c, 'fork', 'nqp') && !mates(c),
  pin: (c) => c.themes.has('pin') && does(c, 'pin') && !mates(c),
  skewer: (c) => c.themes.has('skewer') && does(c, 'skewer') && !eg(c) && !mates(c),
  discovered: (c) => c.themes.has('discoveredAttack') && does(c, 'discovered') && !mates(c),
  'double-check': (c) => c.themes.has('doubleCheck') && does(c, 'discovered'),
  hanging: (c) => c.themes.has('hangingPiece') && Boolean(first(c).move.captured) && c.steps.every((s, i) => i === 0 || s.move.to !== first(c).move.to) && !mates(c),
  trapped: (c) => c.themes.has('trappedPiece') && !eg(c) && !mates(c),
  'remove-guard': (c) => c.themes.has('capturingDefender') && Boolean(first(c).move.captured) && !mates(c),
  xray: (c) => c.themes.has('xRayAttack'),

  'eg-skewer': (c) => eg(c) && does(c, 'skewer') && !mates(c),
  'eg-knight-fork': (c) => eg(c) && does(c, 'fork', 'n') && !mates(c),
  'eg-king-fork': (c) => eg(c) && does(c, 'fork', 'k') && !mates(c),
  'eg-pin': (c) => eg(c) && c.themes.has('pin') && does(c, 'pin') && !mates(c),
  'eg-discovered': (c) => eg(c) && does(c, 'discovered') && !mates(c),
  'eg-queen-fork': (c) => c.themes.has('queenEndgame') && does(c, 'fork', 'q') && !mates(c),
  'eg-promote-check': (c) => eg(c) && queens(c) && (first(c).kinds.has('check') || Boolean(first(c).move.captured)) && !c.themes.has('deflection') && !mates(c),
  'eg-breakthrough': (c) => c.themes.has('pawnEndgame') && first(c).move.piece === 'p' && c.steps[1]?.move.piece === 'p' && c.steps.length >= 3 && !mates(c),
  'eg-race': (c) => c.themes.has('pawnEndgame') && first(c).move.piece === 'p' && c.steps[1]?.move.piece !== 'p' && !mates(c),
  'eg-deflect': (c) => eg(c) && c.themes.has('deflection') && (c.themes.has('advancedPawn') || c.themes.has('promotion')) && !mates(c),
  'eg-simplify': (c) => eg(c) && !onlyPawns(first(c).before) && onlyPawns(end(c)) && !queens(c) && !mates(c),
  'eg-zugzwang': (c) => eg(c) && c.themes.has('zugzwang') && !mates(c),
  'eg-underpromote': (c) => eg(c) && mine(c).some((s) => s.move.promotion === 'n'),
  'eg-mate': (c) => eg(c) && mates(c) && c.steps.length >= 3 && !queens(c),

  deflection: (c) => c.themes.has('deflection') && !eg(c) && !mates(c),
  decoy: (c) => c.themes.has('attraction') && !eg(c) && first(c).kinds.has('offer'),
  clearance: (c) => c.themes.has('clearance') && !eg(c),
  interference: (c) => c.themes.has('interference'),
  'f7-attack': (c) => c.themes.has('attackingF2F7') && mine(c).some((s) => s.move.to === 'f7' || s.move.to === 'f2'),
  'king-hunt': (c) => c.themes.has('exposedKing') && !eg(c) && !mates(c),

  'mate-1': (c) => c.steps.length === 1 && mates(c),
  'mate-2': (c) => c.steps.length === 3 && mates(c) && c.themes.has('mateIn2') && !c.themes.has('backRankMate'),
  'back-rank': (c) => c.themes.has('backRankMate') && mates(c),
  smothered: (c) => c.themes.has('smotheredMate') && mates(c),
  'two-bishops': (c) => (c.themes.has('doubleBishopMate') || c.themes.has('bodenMate')) && mates(c),
  arabian: (c) => c.themes.has('arabianMate') && mates(c),
  anastasia: (c) => c.themes.has('anastasiaMate') && mates(c),
  hook: (c) => c.themes.has('hookMate') && mates(c),
  'queen-support': (c) => mates(c) && c.steps[c.steps.length - 1]!.move.piece === 'q' && (c.themes.has('kingsideAttack') || c.themes.has('queensideAttack')) && c.steps.length === 3,

  quiet: (c) => c.themes.has('quietMove') && !first(c).move.captured && !first(c).kinds.has('check'),
  'in-between': (c) => c.themes.has('intermezzo'),
  'save-it': (c) => c.themes.has('defensiveMove') && !mates(c),
}

/** Classics the corpus does not carry. Checked by verify:patterns. */
const CLASSICS: Record<string, { id: string; fen: string; line: string[] }[]> = {
  'eg-rook-trick': [
    { id: 'classic-h8-1', fen: 'R7/P4k2/8/8/8/8/6K1/r7 w - - 0 1', line: ['a8h8', 'a1a7', 'h8h7'] },
    { id: 'classic-h8-2', fen: '7R/2k4P/8/8/8/8/1K6/7r w - - 0 1', line: ['h8a8', 'h1h7', 'a8a7'] },
  ],
  'eg-breakthrough': [
    { id: 'classic-break-1', fen: '8/ppp3k1/8/PPP5/8/8/8/6K1 w - - 0 1', line: ['b5b6', 'a7b6', 'c5c6', 'b7c6', 'a5a6'] },
    { id: 'classic-break-2', fen: '8/ppp3k1/8/PPP5/8/8/8/6K1 w - - 0 1', line: ['b5b6', 'c7b6', 'a5a6', 'b7a6', 'c5c6'] },
  ],
  'eg-reti': [
    { id: 'classic-reti', fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1', line: ['h8g7', 'h5h4', 'g7f6', 'a6b6', 'f6e5', 'h4h3', 'e5d6'] },
  ],
}

interface Example { i: string; f: string; l: string[]; r?: number; s?: string; g?: string }

/** A line with its colour and its left and right taken out, to spot repeats. */
function shapeOf(line: string[]): string {
  const turn = (u: string, n: number) =>
    u.slice(0, 4).replace(/([a-h])([1-8])/g, (_, f: string, r: string) => {
      const file = 'abcdefgh'.indexOf(f)
      return 'abcdefgh'[n & 1 ? 7 - file : file]! + (n & 2 ? 9 - Number(r) : r)
    }) + u.slice(4)
  return [0, 1, 2, 3].map((n) => line.map((u) => turn(u, n)).join(' ')).sort()[0]!
}

/** Positions from make-endgames.ts: fewest men first, no two with the same line. */
function made(id: string, taken: Example[]): Example[] {
  if (!existsSync('scripts/made')) return []
  const shapes = new Set(taken.map((x) => shapeOf(x.l)))
  const men = (x: Example) => x.f.split(' ')[0]!.replace(/[\d/]/g, '').length
  return readdirSync('scripts/made')
    .filter((f) => f.startsWith(`${id}.`))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(`scripts/made/${f}`, 'utf8')) as Example[])
    .sort((a, b) => men(a) - men(b))
    .filter((x) => !shapes.has(shapeOf(x.l)) && shapes.add(shapeOf(x.l)))
}

const PER_GAMES = 5
/** Positions from mine-patterns.ts, simplest first, one per game. */
function fromGames(id: string): Example[] {
  if (!existsSync('scripts/made')) return []
  const names = new Set<string>()
  const cost = (x: Example) => x.f.split(' ')[0]!.replace(/[\d/]/g, '').length + x.l.length * 4
  return readdirSync('scripts/made')
    .filter((f) => f.startsWith('games.'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(`scripts/made/${f}`, 'utf8')) as (Example & { p: string })[])
    .filter((x) => x.p === id)
    .sort((a, b) => cost(a) - cost(b))
    .filter((x) => !names.has(x.g!) && names.add(x.g!))
    .slice(0, PER_GAMES)
    .map(({ i, f, l, s, g }) => ({ i, f, l, ...(s ? { s } : {}), g }))
}

const cost = (c: Candidate) => c.pieces * 12 + c.steps.length * 25

/** Easy ones are the clearest boards going. After that, the rating climbs in even steps. */
function climb(from: Candidate[]): Candidate[] {
  return AIM.flatMap((aims, level) => {
    const here = from.filter((c) => levelOf(c.rating) === level)
    if (level === 0) return here.sort((a, b) => a.rating + cost(a) - b.rating - cost(b)).slice(0, aims.length)
    const got: Candidate[] = []
    for (const aim of aims) {
      const best = here.filter((c) => !got.includes(c))
        .sort((a, b) => Math.abs(a.rating - aim) * 2 + cost(a) - Math.abs(b.rating - aim) * 2 - cost(b))[0]
      if (best) got.push(best)
    }
    return got.sort((a, b) => a.rating - b.rating)
  })
}

const pool = candidates()
const engine = new NodeEngine()
await engine.init()
const model = loadModel()
const used = new Set<string>()
const out: Record<string, Example[]> = {}
// Patterns with the fewest puzzles choose first.
const turns = PATTERNS.map((p) => ({ p, hits: RULES[p.id] ? pool.filter(RULES[p.id]!) : [] })).sort((a, b) => a.hits.length - b.hits.length)
for (const { p, hits } of turns) {
  const classics: Example[] = (CLASSICS[p.id] ?? []).map((c) => ({ i: c.id, f: c.fen, l: c.line }))
  const picked = climb(hits.filter((c) => !used.has(c.id)))
  picked.forEach((c) => used.add(c.id))
  const real: Example[] = picked.map((c) => ({ i: c.id, f: c.fen, l: c.line, r: c.rating, ...(c.setup ? { s: c.setup } : {}) }))
  const extra = made(p.id, classics).slice(0, Math.max(0, PER_PATTERN - classics.length - real.length))
  const unrated = [...classics, ...extra, ...fromGames(p.id)]
  for (const x of unrated) x.r = rate(model, await features(engine, x.f, x.l))
  const set = [...unrated, ...real]
  // Keep the easy ones in their order: clearest board first. Everything else by how hard it is.
  const place = new Map(real.map((x, n) => [x.i, n]))
  if (set.length === 0) continue
  out[p.id] = set.sort((a, b) => levelOf(a.r!) - levelOf(b.r!) || (levelOf(a.r!) === 0 && place.has(a.i) && place.has(b.i) ? place.get(a.i)! - place.get(b.i)! : a.r! - b.r!))
}
const sorted = Object.fromEntries(PATTERNS.filter((p) => out[p.id]).map((p) => [p.id, out[p.id]!]))
writeFileSync('src/content/patterns.json', JSON.stringify(sorted))
for (const [id, set] of Object.entries(sorted)) console.log(`${id.padEnd(18)} ${String(set.length).padStart(2)}  ${[0, 1, 2, 3].map((n) => set.filter((x) => levelOf(x.r!) === n).length).join('/')}  ${set.map((x) => x.r).join(' ')}`)
console.log(`${Object.keys(sorted).length} patterns, ${Object.values(sorted).flat().length} positions`)
process.exit(0)
