/**
 * Find the pattern library's ideas in the book games (data/pgn).
 *
 * Only moves the players really made are looked at. A position is kept when
 * the move does something the pointers recognise, Stockfish agrees it is the
 * only move that wins, and the line ends with real material or mate.
 *
 *   npm run mine:patterns -- [seconds] [worker] [workers]
 *
 * Writes scripts/made/games.<worker>.json, which build-patterns.ts reads.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { Chess, type Color, type Move } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { readGames } from './lib/book-games'
import { pointersFor, type PointerKind } from '../src/coach/pointers'
import { lineScore } from '../src/engine/types'

const [, , seconds = '60', worker = '1', workers = '1'] = process.argv
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const WANTED: PointerKind[] = ['fork', 'skewer', 'pin', 'discovered', 'mate', 'promote', 'threat-mate']

const material = (b: Chess, me: Color) =>
  b.board().flat().reduce((n, p) => n + (p ? (p.color === me ? 1 : -1) * VALUE[p.type]! : 0), 0)
const small = (b: Chess) => (['w', 'b'] as const).every((c) =>
  b.board().flat().reduce((n, p) => n + (p && p.color === c && p.type !== 'p' ? VALUE[p.type]! : 0), 0) <= 9)

const engine = new NodeEngine()

/** The only winning move here, if there is one. */
async function only(b: Chess, depth: number): Promise<string | null> {
  const { lines } = await engine.analyse(b.fen(), { depth, multipv: 2 })
  const [best, second] = lines
  if (!best) return null
  const next = second ? lineScore(second) : -9999
  return lineScore(best) >= 200 && next <= 80 ? best.pv[0]! : null
}

const play = (b: Chess, uci: string) => b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

async function lineFrom(fen: string, first: string, depth: number): Promise<string[] | null> {
  const b = new Chess(fen)
  const me = b.turn()
  const start = material(b, me)
  const out: string[] = []
  for (let n = 0; n < 3; n++) {
    const uci = await only(b, depth)
    if (!uci || (n === 0 && uci !== first)) break
    play(b, uci)
    out.push(uci)
    if (b.isGameOver()) break
    const reply = (await engine.analyse(b.fen(), { depth })).lines[0]!.pv[0]!
    // Stop once the material is home and nothing can be taken straight back.
    if (material(b, me) - start >= 2) {
      const probe = new Chess(b.fen())
      if (!play(probe, reply).captured) break
    }
    if (n < 2) {
      play(b, reply)
      out.push(reply)
    }
  }
  if (out.length % 2 === 0) out.pop()
  const end = new Chess(fen)
  for (const u of out) play(end, u)
  return out.length > 0 && (end.isCheckmate() || material(end, me) - start >= 2) ? out : null
}

function patternOf(fen: string, line: string[]): string | null {
  const b = new Chess(fen)
  const eg = small(b)
  const mine: { m: Move; kinds: Set<PointerKind> }[] = []
  line.forEach((u, i) => {
    const before = b.fen()
    const m = play(b, u)
    if (i % 2 === 0) mine.push({ m, kinds: new Set(pointersFor(before, m.san, { limit: 9 })!.pointers.map((p) => p.kind)) })
  })
  if (b.isCheckmate()) return eg ? 'eg-mate' : line.length === 1 ? 'mate-1' : line.length === 3 ? 'mate-2' : null
  // The idea belongs to the first move unless that move only prepared it.
  for (const { m, kinds } of mine.slice(0, 2)) {
    if (m.promotion === 'n' && eg) return 'eg-underpromote'
    if (kinds.has('discovered')) return eg ? 'eg-discovered' : 'discovered'
    if (kinds.has('skewer')) return eg ? 'eg-skewer' : 'skewer'
    if (kinds.has('fork')) {
      if (m.piece === 'n') return eg ? 'eg-knight-fork' : 'knight-fork'
      if (m.piece === 'q') return eg ? 'eg-queen-fork' : 'queen-fork'
      if (m.piece === 'k') return 'eg-king-fork'
      return m.piece === 'p' ? 'pawn-fork' : 'other-fork'
    }
    if (kinds.has('pin')) return eg ? 'eg-pin' : 'pin'
    if (kinds.has('promote')) return 'eg-promote-check'
  }
  return null
}

async function main() {
  const until = Date.now() + Number(seconds) * 1000
  const kept: { p: string; i: string; f: string; l: string[]; s: string; g: string }[] = []
  const games = readGames().filter((_, i) => i % Number(workers) === Number(worker) - 1)
  let looked = 0
  let read = 0
  for (const game of games) {
    if (Date.now() > until) break
    read++
    const jobs: { fen: string; uci: string; prev: string }[] = []
    const b = new Chess()
    let prev = ''
    for (const san of game.moves) {
      const fen = b.fen()
      const m = b.move(san)
      const uci = m.from + m.to + (m.promotion ?? '')
      if (b.history().length > 12) {
        const kinds = pointersFor(fen, san, { limit: 9 })?.pointers.map((p) => p.kind) ?? []
        if (kinds.some((k) => WANTED.includes(k))) jobs.push({ fen, uci, prev })
      }
      prev = uci
    }
    for (const job of jobs) {
      looked++
      if ((await only(new Chess(job.fen), 7)) !== job.uci) continue
      await engine.newGame()
      const line = await lineFrom(job.fen, job.uci, 15)
      const p = line && patternOf(job.fen, line)
      if (p) kept.push({ p, i: `game-${worker}-${kept.length + 1}`, f: job.fen, l: line, s: job.prev, g: game.label })
    }
  }
  mkdirSync('scripts/made', { recursive: true })
  writeFileSync(`scripts/made/games.${worker}.json`, JSON.stringify(kept, null, 1) + '\n')
  console.log(`worker ${worker}: read ${read} of ${games.length} games, looked at ${looked} moves, kept ${kept.length}`)
  process.exit(0)
}
void main()
