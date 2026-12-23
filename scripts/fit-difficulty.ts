/**
 * Learn what makes a puzzle hard from the rated ones, and test it on puzzles it
 * has not seen.
 *
 *   tsx scripts/fit-difficulty.ts read <folder> <part> <of>   (features, in parts)
 *   tsx scripts/fit-difficulty.ts fit <folder>                (writes scripts/lib/difficulty.json)
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { hydrate, type RawPuzzle } from '../src/data/puzzles'
import { features, type Fit } from './lib/difficulty'
import { NodeEngine } from './lib/engine-node'

interface Row { id: string; r: number; mate: boolean; x: number[] }
const [mode, dir] = process.argv.slice(2) as [string, string]
const BANDS = [600, 800, 1000, 1200, 1400, 1600, 1800, 2000]
const BUDGET_MS = 70_000

async function read(part: number, of: number) {
  const engine = new NodeEngine()
  await engine.init()
  const from = Date.now()
  const rows: Row[] = []
  const bands = BANDS.map((b) => JSON.parse(readFileSync(`public/puzzles/band-${b}.json`, 'utf8')) as RawPuzzle[])
  for (let n = part; n < 3200 && Date.now() - from < BUDGET_MS; n += of) {
    for (const band of bands) {
      // Spread the picks out, bands are sorted inside.
      const p = hydrate(band[(n * 1237) % band.length]!)
      if (!p || p.solution.length > 4) continue
      rows.push({ id: p.id, r: p.rating, ...(await features(engine, p.fen, p.line)) })
    }
  }
  writeFileSync(`${dir}/rows-${part}.json`, JSON.stringify(rows))
  console.log(`part ${part}: ${rows.length} puzzles`)
  process.exit(0)
}

/** Ridge regression by Gaussian elimination. */
function solve(rows: Row[]): Fit {
  const k = rows[0]!.x.length
  const mean = Array.from({ length: k }, (_, i) => rows.reduce((s, r) => s + r.x[i]!, 0) / rows.length)
  const sd = mean.map((m, i) => Math.sqrt(rows.reduce((s, r) => s + (r.x[i]! - m) ** 2, 0) / rows.length) || 1)
  const X = rows.map((r) => [1, ...r.x.map((v, i) => (v - mean[i]!) / sd[i]!)])
  const A = Array.from({ length: k + 1 }, (_, i) => [
    ...Array.from({ length: k + 1 }, (_, j) => X.reduce((s, x) => s + x[i]! * x[j]!, 0) + (i === j && i ? 1 : 0)),
    X.reduce((s, x, n) => s + x[i]! * rows[n]!.r, 0),
  ])
  for (let c = 0; c <= k; c++) {
    const p = A.slice(c).reduce((b, row, i) => (Math.abs(row[c]!) > Math.abs(A[b]![c]!) ? i + c : b), c)
    ;[A[c], A[p]] = [A[p]!, A[c]!]
    for (let r = 0; r <= k; r++) if (r !== c) { const f = A[r]![c]! / A[c]![c]!; for (let j = c; j <= k + 1; j++) A[r]![j]! -= f * A[c]![j]! }
  }
  const weights = A.map((row, i) => row[k + 1]! / row[i]!)
  const guess = X.map((x) => x.reduce((s, v, i) => s + v * weights[i]!, 0)).sort((a, b) => a - b)
  const real = rows.map((r) => r.r).sort((a, b) => a - b)
  const cut = Array.from({ length: 60 }, (_, i) => Math.round((i / 59) * (rows.length - 1)))
  return { weights, mean, sd, guesses: cut.map((c) => guess[c]!), ratings: cut.map((c) => real[c]!) }
}
const raw = (f: Fit, r: Row) => f.weights[0]! + r.x.reduce((s, v, i) => s + f.weights[i + 1]! * ((v - f.mean[i]!) / f.sd[i]!), 0)
function together(a: number[], b: number[]): number {
  const m = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
  const [ma, mb] = [m(a), m(b)]
  return a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0) / Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, x) => s + (x - mb) ** 2, 0))
}

function fit() {
  const rows = readdirSync(dir).filter((f) => f.startsWith('rows-')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Row[])
  const out: Record<string, Fit> = {}
  for (const [name, mate] of [['mate', true], ['other', false]] as const) {
    const all = rows.filter((r) => r.mate === mate)
    const held = all.filter((_, i) => i % 5 === 0)
    const test = solve(all.filter((_, i) => i % 5 !== 0))
    const g = held.map((r) => raw(test, r))
    let right = 0, pairs = 0
    for (let i = 0; i < held.length; i++) for (let j = 0; j < i; j++) if (Math.abs(held[i]!.r - held[j]!.r) >= 400) { pairs++; if ((g[i]! > g[j]!) === (held[i]!.r > held[j]!.r)) right++ }
    console.log(`${name}: ${all.length} puzzles; on ${held.length} unseen, correlation ${together(g, held.map((r) => r.r)).toFixed(2)}, harder one picked ${Math.round((right / pairs) * 100)}% of the time when 400 apart`)
    out[name] = solve(all)
  }
  const short = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)
  writeFileSync('scripts/lib/difficulty.json', JSON.stringify(out, short) + '\n')
}

if (mode === 'fit') fit()
else void read(Number(process.argv[4]), Number(process.argv[5]))
