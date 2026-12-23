/**
 * Tie the book games to the opening lines they followed.
 *
 *   npm run build:book-games
 *
 * A game belongs to a line when it reached the same position, by any move
 * order, at least six moves deep into it and most of the way through. Moves
 * and results only: no annotation from any book is copied.
 */

import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { readGames } from './lib/book-games'
import { allLines } from '../src/content/openings'

const PER_LINE = 3
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const keysOf = (moves: string[], plies: number) => {
  const b = new Chess()
  return moves.slice(0, plies).map((m) => (b.move(m), key(b.fen())))
}

const games = readGames().map((g) => ({ ...g, at: new Map(keysOf(g.moves, 40).map((k, i) => [k, i + 1])) }))
const used = new Map<string, number>()
const lines: Record<string, { n: number; from: number }[]> = {}

for (const { opening, line } of allLines()) {
  const keys = keysOf(line.moves, line.moves.length)
  const found = games.flatMap((g, i) => {
    for (let ply = keys.length; ply >= Math.max(6, Math.ceil(keys.length * 0.6)); ply--) {
      const from = g.at.get(keys[ply - 1]!)
      if (from) return [{ i, from, depth: ply }]
    }
    return []
  })
  if (found.length === 0) continue
  const won = opening.side === 'white' ? '1-0' : '0-1'
  // Deepest match first, then games your side won, then the short ones.
  found.sort((a, b) => b.depth - a.depth ||
    Number(games[b.i]!.result === won) - Number(games[a.i]!.result === won) ||
    games[a.i]!.moves.length - games[b.i]!.moves.length)
  lines[`${opening.id}/${line.id}`] = found.slice(0, PER_LINE).map(({ i, from }) => {
    const label = String(i)
    if (!used.has(label)) used.set(label, used.size)
    return { n: used.get(label)!, from }
  })
}

const out = {
  games: [...used.keys()].map((i) => {
    const g = games[Number(i)]!
    return { t: g.label, w: g.white, b: g.black, r: g.result, k: g.book, m: g.moves.join(' ') }
  }),
  lines,
}
writeFileSync('src/content/book-games.json', JSON.stringify(out))
const openings = new Set(Object.keys(lines).map((k) => k.split('/')[0]))
console.log(`${out.games.length} games on ${Object.keys(lines).length} lines in ${openings.size} openings`)
