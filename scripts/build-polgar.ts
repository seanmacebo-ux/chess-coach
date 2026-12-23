/**
 * Choose sets from László Polgár's 5334 problems, sorted by what the finished
 * mate looks like, plus the endgames where exactly one move works.
 *
 * Only positions and moves are used, a few hundred out of 5334, in our own order
 * and with our own words. The book and the full extraction stay out of this
 * repository: pass the folder holding solved-*.json and ends-*.json, made by
 * scripts/polgar/.
 *
 * Usage: npm run build:polgar -- <folder> grade <part> <of>   (how hard is each one, in parts)
 *        npm run build:polgar -- <folder>
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { readMate, shapeOf, type MateShape } from '../src/coach/mates'
import type { PatternExample } from '../src/data/patterns'
import { levelOf } from '../src/coach/levels'
import { hydrate, type RawPuzzle } from '../src/data/puzzles'
import { features, loadModel, rate } from './lib/difficulty'

interface Solved { n: number; N: number; fen: string; l?: string[]; sans?: string[]; ways?: number; agree?: boolean; len?: number; bad?: string }
interface End { n: number; fen: string; sol: string; bad?: string; moves?: string[]; steps?: { best: number; next: number | null; hit: boolean }[] }

const dir = process.argv[2]!
const read = <T,>(start: string): T[] =>
  readdirSync(dir).filter((f) => f.startsWith(start) && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as T[])
const engine = new NodeEngine()

/** Ratings to aim for, five a level. */
const AIM = [620, 660, 700, 740, 770, 800, 860, 920, 980, 1030, 1080, 1150, 1220, 1290, 1370, 1430, 1530, 1630, 1750, 1880]
const SETS: MateShape[] = [
  'queen-king', 'queen-pawn', 'queen-bishop', 'queen-knight', 'queen-rook', 'queen-far', 'two-rooks', 'rook-king',
  'rook-knight', 'rook-bishop', 'bishop', 'knight', 'pawn', 'double', 'back-row',
]

const uci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

/** Could this have come from a real game? Composed problems pile up odd armies. */
function natural(fen: string): boolean {
  const men = fen.split(' ')[0]!
  const n = (c: string) => men.split(c).length - 1
  return ['q', 'Q'].every((c) => n(c) <= 1) && ['r', 'R', 'n', 'N', 'b', 'B'].every((c) => n(c) <= 2) && n('p') + n('P') >= 2
}
const size = (fen: string) => fen.split(' ')[0]!.replace(/[^a-z]/gi, '').length

/** Ask the engine whether each of your moves is the only one in time. verify-polgar.ts proves it. */
async function onlyLine(fen: string, l: string[]): Promise<boolean> {
  const board = new Chess(fen)
  for (let i = 0; i + 2 < l.length; i += 2) {
    const left = (l.length - i + 1) / 2
    const { lines } = await engine.analyse(board.fen(), { depth: l.length > 3 ? 14 : 11, multipv: 2 })
    if (!lines[0]?.pv[0]?.startsWith(l[i]!.slice(0, 4))) return false
    if (lines[1] && lines[1].mate !== null && lines[1].mate > 0 && lines[1].mate <= left) return false
    board.move(uci(l[i]!)); board.move(uci(l[i + 1]!))
  }
  return true
}

const good = (s: Solved): s is Solved & { l: string[] } => !s.bad && Boolean(s.l && s.agree) && s.ways === 1 && s.len === s.N && natural(s.fen)

async function grade(part: number, of: number) {
  await engine.init()
  const model = loadModel()
  const all = [...read<Solved>('solved-').filter(good).map((s) => ({ n: s.n, fen: s.fen, l: s.l })),
    ...read<End>('ends-').filter((e) => e.moves?.length).map((e) => {
      const b = new Chess(e.fen)
      return { n: e.n, fen: e.fen, l: e.moves!.slice(0, 7).map((san) => { const m = b.move(san); return `${m.from}${m.to}${m.promotion ?? ''}` }) }
    })].sort((a, b) => a.n - b.n)
  const out: Record<number, number> = {}
  for (const [k, x] of all.entries()) if (k % of === part - 1) out[x.n] = rate(model, await features(engine, x.fen, x.l))
  writeFileSync(`${dir}/grades-${part}.json`, JSON.stringify([out]))
  console.log(`part ${part}: ${Object.keys(out).length} graded`)
  process.exit(0)
}

async function main() {
  await engine.init()
  const out: Record<string, PatternExample[]> = {}
  const grades: Record<number, number> = Object.assign({}, ...read<Record<number, number>>('grades-'))
  type Pick = Solved & { l: string[]; r: number }
  const pools = new Map<MateShape, Pick[]>()
  for (const s of read<Solved>('solved-').filter(good)) {
    const board = new Chess(s.fen)
    for (const u of s.l) board.move(uci(u))
    const shape = shapeOf(readMate(board.fen())!)
    pools.set(shape, [...(pools.get(shape) ?? []), { ...s, r: grades[s.n]! }])
  }
  /* Polgár's boards are busy, so some pictures have no gentle start. Rated puzzles
     with the same final picture fill the levels he leaves short. */
  const elsewhere = new Set(Object.values(JSON.parse(readFileSync('src/content/patterns.json', 'utf8')) as Record<string, PatternExample[]>).flat().map((x) => x.i))
  const rated = new Map<MateShape, PatternExample[]>()
  for (const band of [600, 800, 1000, 1200, 1400, 1600, 1800]) {
    for (const row of JSON.parse(readFileSync(`public/puzzles/band-${band}.json`, 'utf8')) as RawPuzzle[]) {
      if (!row.t.includes('mateIn')) continue
      const p = hydrate(row)
      if (!p || elsewhere.has(p.id) || p.solution.length > 2 || p.pieces > 22) continue
      const board = new Chess(p.fen)
      for (const u of p.line) board.move(uci(u))
      const mate = readMate(board.fen())
      if (!mate) continue
      const shape = shapeOf(mate)
      rated.set(shape, [...(rated.get(shape) ?? []), { i: p.id, f: p.fen, l: p.line, r: p.rating, ...(p.setup ? { s: p.setup } : {}) }])
    }
  }
  const topUp = async (set: PatternExample[], shape: MateShape, aims: number[]) => {
    for (const aim of aims) {
      const level = levelOf(aim)
      const want = aims.filter((a) => levelOf(a) === level).length
      if (set.filter((x) => levelOf(x.r!) === level).length >= want) continue
      const cost = (x: PatternExample) => Math.abs(x.r! - aim) + size(x.f) * 12 + x.l.length * 25
      const near = (rated.get(shape) ?? []).filter((x) => !elsewhere.has(x.i) && levelOf(x.r!) === level).sort((a, b) => cost(a) - cost(b)).slice(0, 14)
      for (const x of near) {
        if (!(await onlyLine(x.f, x.l))) continue
        elsewhere.add(x.i); set.push(x)
        break
      }
    }
    return set.sort((a, b) => levelOf(a.r!) - levelOf(b.r!) || (levelOf(a.r!) === 0 ? a.l.length - b.l.length || size(a.f) - size(b.f) : a.r! - b.r!))
  }

  const used = new Set<number>()
  const example = (s: Pick): PatternExample => ({ i: `polgar-${s.n}`, f: s.fen, l: s.l, r: s.r, g: 'Polgár’s 5334 Problems' })

  /** One position near each rating, clear boards and checks first, no square used over and over. */
  const choose = async (pool: Pick[], aims: number[]) => {
    const got: Pick[] = []
    const spots = new Map<string, number>()
    for (const aim of aims) {
      const cost = (s: Pick) => Math.abs(s.r - aim) * 2 + size(s.fen) * 10 + (/[+#]/.test(s.sans![0]!) ? 0 : 60)
      const near = pool.filter((s) => !used.has(s.n) && levelOf(s.r) === levelOf(aim)).sort((a, b) => cost(a) - cost(b)).slice(0, 14)
      for (const s of near) {
        const spot = s.l[s.l.length - 1]!.slice(2, 4)
        if ((spots.get(spot) ?? 0) >= 3 || !(await onlyLine(s.fen, s.l))) continue
        spots.set(spot, (spots.get(spot) ?? 0) + 1)
        used.add(s.n); got.push(s)
        break
      }
    }
    return got.sort((a, b) => levelOf(a.r) - levelOf(b.r) || a.r - b.r || size(a.fen) - size(b.fen))
  }

  for (const shape of SETS) {
    const own = (await choose(pools.get(shape) ?? [], shape === 'back-row' ? AIM.filter((_, i) => i % 2) : AIM)).map(example)
    // Back rank already has its rated ones in patterns.json.
    out[shape === 'back-row' ? 'back-rank' : `m-${shape}`] = shape === 'back-row' ? own : await topUp(own, shape, AIM)
  }
  const mix: PatternExample[] = []
  // Neighbours should not share a picture, so step through the pictures in fours.
  for (const [i, aim] of AIM.entries()) {
    const shape = SETS[(i * 4) % SETS.length]!
    const own = (await choose(pools.get(shape) ?? [], [aim])).map(example)
    mix.push(...(own.length > 0 ? own : await topUp([], shape, [aim])))
  }
  mix.sort((a, b) => levelOf(a.r!) - levelOf(b.r!))
  out['m-mix'] = mix

  /* endgames: keep the book's line for as long as only one move works */
  for (const e of read<End>('ends-').sort((a, b) => a.n - b.n)) {
    // 5091 is the wrong-bishop draw: true, but the engine cannot see it, so it cannot be proved here.
    if (e.n === 5091 || e.bad || !e.steps?.length || !e.moves) continue
    const draw = Math.abs(e.steps[0]!.best) < 60
    if (draw !== /1\/2|½/.test(e.sol)) continue
    let n = 0
    while (n < e.steps.length) {
      const s = e.steps[n]!
      const only = s.next === null || (draw ? s.next < -250 : s.best >= 300 && s.next < 150)
      if (!s.hit || !only || (draw && Math.abs(s.best) >= 60)) break
      n++
    }
    if (n === 0) continue
    const board = new Chess(e.fen)
    const l = e.moves.slice(0, 2 * n - 1).map((san) => { const m = board.move(san); return `${m.from}${m.to}${m.promotion ?? ''}` })
    const men = e.fen.split(' ')[0]!.toLowerCase()
    const has = (c: string) => men.includes(c)
    const id = draw ? (/[rqbn]/.test(men) ? 'p-draw-pieces' : 'p-draw-pawns')
      : has('r') || has('q') ? 'p-win-rooks' : has('b') || has('n') ? 'p-win-minor' : 'p-win-pawns'
    ;(out[id] ??= []).push({ i: `polgar-${e.n}`, f: e.fen, l, r: grades[e.n]!, g: 'Polgár’s 5334 Problems', e: draw ? 'draw' : 'win' })
  }

  for (const id of Object.keys(out)) if (id.startsWith('p-')) out[id]!.sort((a, b) => levelOf(a.r!) - levelOf(b.r!) || a.r! - b.r!)

  writeFileSync('src/content/polgar.json', JSON.stringify(out) + '\n')
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), v.length, [0, 1, 2, 3].map((n) => v.filter((x) => levelOf(x.r!) === n).length).join('/'), v.map((x) => (x.l.length + 1) / 2).join(''), v.map((x) => x.r).join(' '))
  console.log('total', Object.values(out).reduce((n, v) => n + v.length, 0))
  process.exit(0)
}
if (process.argv[3] === 'grade') void grade(Number(process.argv[4]), Number(process.argv[5]))
else void main()
