/**
 * Choose sets from László Polgár's 5334 problems, sorted by what the finished
 * mate looks like, plus the endgames where exactly one move works.
 *
 * Only positions and moves are used, a few hundred out of 5334, in our own order
 * and with our own words. The book and the full extraction stay out of this
 * repository: pass the folder holding solved-*.json and ends-*.json, made by
 * scripts/polgar/.
 *
 * Usage: npm run build:polgar -- <folder>
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { readMate, shapeOf, type MateShape } from '../src/coach/mates'
import type { PatternExample } from '../src/data/patterns'

interface Solved { n: number; N: number; fen: string; l?: string[]; sans?: string[]; ways?: number; agree?: boolean; len?: number; bad?: string }
interface End { n: number; fen: string; sol: string; bad?: string; moves?: string[]; steps?: { best: number; next: number | null; hit: boolean }[] }

const dir = process.argv[2]!
const read = <T,>(start: string): T[] =>
  readdirSync(dir).filter((f) => f.startsWith(start) && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as T[])
const engine = new NodeEngine()

/** How many of each length per picture. */
const TAKE: Record<number, number> = { 1: 6, 2: 10, 3: 4 }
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

async function main() {
  await engine.init()
  const out: Record<string, PatternExample[]> = {}
  const pools = new Map<MateShape, (Solved & { l: string[] })[]>()
  for (const s of read<Solved>('solved-')) {
    if (s.bad || !s.l || !s.agree || s.ways !== 1 || s.len !== s.N || !natural(s.fen)) continue
    const board = new Chess(s.fen)
    for (const u of s.l) board.move(uci(u))
    const shape = shapeOf(readMate(board.fen())!)
    pools.set(shape, [...(pools.get(shape) ?? []), { ...s, l: s.l }])
  }
  const used = new Set<number>()
  const example = (s: Solved & { l: string[] }): PatternExample => ({ i: `polgar-${s.n}`, f: s.fen, l: s.l, r: 600 + 350 * s.N, g: 'Polgár’s 5334 Problems' })

  const choose = async (pool: (Solved & { l: string[] })[], N: number, want: number) => {
    // Checks first at two and three moves: that is where you should look first too.
    const order = pool.filter((s) => s.N === N && !used.has(s.n))
      .sort((a, b) => Number(!/[+]/.test(a.sans![0]!)) - Number(!/[+]/.test(b.sans![0]!)) || size(a.fen) - size(b.fen))
    const checks = order.filter((s) => s.sans![0]!.includes('+') || N === 1)
    const quiet = order.filter((s) => !checks.includes(s) && size(s.fen) <= 14)
    const got: (Solved & { l: string[] })[] = []
    const spots = new Map<string, number>()
    const take = async (from: typeof order, n: number) => {
      // Spread over the easy two thirds so a set is not ten copies of one position.
      const near = from.slice(0, Math.max(n * 3, Math.ceil(from.length * 0.6)))
      const stride = Math.max(1, Math.floor(near.length / (n * 1.6)))
      const walk = [...Array(stride).keys()].flatMap((k) => near.filter((_, i) => i % stride === k))
      let left = n
      for (const s of walk) {
        if (left <= 0) return
        const spot = s.l[s.l.length - 1]!.slice(2, 4)
        if ((spots.get(spot) ?? 0) >= 2) continue
        if (!(await onlyLine(s.fen, s.l))) continue
        spots.set(spot, (spots.get(spot) ?? 0) + 1)
        used.add(s.n); got.push(s); left--
      }
    }
    await take(checks, N === 2 && want > 2 ? want - 2 : want)
    if (N === 2 && got.length < want) await take(quiet, want - got.length)
    if (got.length < want) await take(checks.filter((s) => !used.has(s.n)), want - got.length)
    return got.sort((a, b) => size(a.fen) - size(b.fen))
  }

  for (const shape of SETS) {
    const pool = pools.get(shape) ?? []
    const set: PatternExample[] = []
    for (const N of [1, 2, 3]) set.push(...(await choose(pool, N, shape === 'back-row' ? [0, 2, 5, 3][N]! : TAKE[N]!)).map(example))
    out[shape === 'back-row' ? 'back-rank' : `m-${shape}`] = set
  }
  const mix: PatternExample[] = []
  for (const [i, shape] of [...SETS, ...SETS].slice(0, 24).entries()) mix.push(...(await choose(pools.get(shape) ?? [], i < 8 ? 1 : 2, 1)).map(example))
  // Neighbours should not share a picture, so step through the list in sevens.
  out['m-mix'] = mix.map((_, i) => mix[(i * 7) % mix.length]!)
  if (new Set(out['m-mix']).size !== mix.length) out['m-mix'] = mix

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
    ;(out[id] ??= []).push({ i: `polgar-${e.n}`, f: e.fen, l, r: 1200, g: 'Polgár’s 5334 Problems', e: draw ? 'draw' : 'win' })
  }

  for (const id of Object.keys(out)) if (id.startsWith('p-')) out[id]!.sort((a, b) => a.l.length - b.l.length || size(a.f) - size(b.f))

  writeFileSync('src/content/polgar.json', JSON.stringify(out) + '\n')
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), v.length, v.map((x) => (x.l.length + 1) / 2).join(''))
  console.log('total', Object.values(out).reduce((n, v) => n + v.length, 0))
  process.exit(0)
}
void main()
