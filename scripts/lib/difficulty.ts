/**
 * How hard is a position nobody has rated? Read off the board and off how deep
 * Stockfish has to look before it settles on the move. The weights in
 * difficulty.json are fitted to rated puzzles by scripts/fit-difficulty.ts.
 */

import { Chess } from 'chess.js'
import type { NodeEngine } from './engine-node'
import { existsSync, readFileSync } from 'node:fs'

const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const DEPTHS = [1, 3, 5, 7, 9, 11]
const step = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

export interface Model { mate: Fit; other: Fit }
export interface Fit { weights: number[]; mean: number[]; sd: number[]; guesses: number[]; ratings: number[] }

export async function features(engine: NodeEngine, fen: string, line: string[]): Promise<{ mate: boolean; x: number[] }> {
  const board = new Chess(fen)
  const men = fen.split(' ')[0]!.replace(/[\d/]/g, '').length
  const legal = board.moves({ verbose: true })
  const forcing = legal.filter((m) => m.captured || /[+#]/.test(m.san)).length
  let quiet = 0, given = 0, firstQuiet = 0, firstCheck = 0, firstTake = 0
  for (const [i, u] of line.entries()) {
    const m = board.move(step(u))
    if (i % 2) continue
    const check = board.isCheck()
    if (!m.captured && !check && !m.promotion) { quiet++; if (i === 0) firstQuiet = 1 }
    if (i === 0) { firstCheck = Number(check); firstTake = Number(Boolean(m.captured)) }
    const back = board.moves({ verbose: true }).some((r) => r.to === m.to && r.captured)
    if (back && !board.isCheckmate()) given += Math.max(0, WORTH[m.piece]! - (m.captured ? WORTH[m.captured]! : 0))
  }
  const mate = board.isCheckmate()
  await engine.newGame()
  let seen = DEPTHS.length
  for (let i = DEPTHS.length - 1; i >= 0; i--) {
    const { lines } = await engine.analyse(fen, { depth: DEPTHS[i]!, multipv: 1 })
    if (lines[0]?.pv[0]?.slice(0, 4) !== line[0]!.slice(0, 4)) break
    seen = i
  }
  const yours = Math.ceil(line.length / 2)
  return { mate, x: [yours, yours === 1 ? 1 : 0, men, legal.length, forcing, forcing / legal.length, quiet, firstQuiet, firstCheck, firstTake, Math.min(given, 12), given > 0 ? 1 : 0, seen, seen * yours] }
}

export function rate(model: Model, f: { mate: boolean; x: number[] }): number {
  const fit = f.mate ? model.mate : model.other
  const guess = fit.weights[0]! + f.x.reduce((s, v, i) => s + fit.weights[i + 1]! * ((v - fit.mean[i]!) / fit.sd[i]!), 0)
  // A fit pulls everything to the middle. Place the guess among the other guesses instead.
  const at = fit.guesses.findIndex((g) => g >= guess)
  return fit.ratings[at < 0 ? fit.ratings.length - 1 : at]!
}

export function loadModel(): Model {
  const file = 'scripts/lib/difficulty.json'
  if (!existsSync(file)) throw new Error('run npm run fit:difficulty first')
  return JSON.parse(readFileSync(file, 'utf8')) as Model
}
