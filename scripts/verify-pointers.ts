/**
 * Hold the pointers and the pattern library to the board.
 *
 *   KNOWN      named positions where the right pointer is not in doubt
 *   COVERAGE   every move of every opening line points at something
 *   SHAPES     attack arrows start on the mover's piece and land on an enemy
 *   PATTERNS   every example is legal, and in every position we built
 *              ourselves the first move does what it promises, and no other does
 */

import { Chess, type Square } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { pointersFor, type PointerKind } from '../src/coach/pointers'
import { allLines } from '../src/content/openings'
import { PATTERNS } from '../src/content/patterns'
import own from '../src/content/patterns.json'
import polgar from '../src/content/polgar.json'
import { lineScore } from '../src/engine/types'

const examples = { ...own, ...polgar, 'back-rank': [...own['back-rank'], ...polgar['back-rank']] }

const problems: string[] = []

const KNOWN: { name: string; after: string; san: string; want: PointerKind[]; not?: PointerKind[] }[] = [
  { name: 'Italian bishop eyes f7', after: 'e4 e5 Nf3 Nc6', san: 'Bc4', want: ['weak-point'] },
  { name: 'Fried Liver fork', after: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5', san: 'Nxf7', want: ['fork', 'offer'] },
  { name: 'QGD pin', after: 'd4 d5 c4 e6 Nc3 Nf6', san: 'Bg5', want: ['pin'] },
  { name: 'QGD unpin', after: 'd4 d5 c4 e6 Nc3 Nf6 Bg5', san: 'Be7', want: ['unpin'], not: ['pin'] },
  { name: "Scholar's threat", after: 'e4 e5 Bc4 Nc6', san: 'Qh5', want: ['threat-mate'] },
  { name: "Scholar's block", after: 'e4 e5 Bc4 Nc6 Qh5 g6 Qf3', san: 'Nf6', want: ['block'] },
  { name: 'Petrov copycat', after: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6', san: 'Nc6+', want: ['discovered'] },
  { name: "Fool's mate", after: 'f3 e5 g4', san: 'Qh4#', want: ['mate'] },
  { name: 'A push is not a recapture', after: 'e4 d5', san: 'exd5', want: ['take'], not: ['fork', 'pin'] },
  { name: 'A guarded pawn is not a target', after: 'e4 c6 d4', san: 'd5', want: [], not: ['fork', 'pin', 'threat-mate'] },
]

for (const k of KNOWN) {
  const b = new Chess()
  for (const m of k.after.split(' ')) b.move(m)
  const kinds = pointersFor(b.fen(), k.san, { limit: 9 })?.pointers.map((p) => p.kind) ?? []
  for (const w of k.want) if (!kinds.includes(w)) problems.push(`${k.name}: expected "${w}", got ${kinds.join(', ')}`)
  for (const n of k.not ?? []) if (kinds.includes(n)) problems.push(`${k.name}: should not claim "${n}"`)
}

const ATTACKS: PointerKind[] = ['fork', 'hit', 'check', 'pile', 'weak-point', 'discovered', 'pin', 'skewer']
function checkMove(where: string, fen: string, san: string, tookOn?: string) {
  const read = pointersFor(fen, san, { tookOn, limit: 9 })
  if (!read) return void problems.push(`${where}: ${san} would not play`)
  if (read.pointers.length === 0) problems.push(`${where}: nothing to point at after ${san}`)
  const board = new Chess(read.fen)
  for (const p of read.pointers.filter((x) => ATTACKS.includes(x.kind))) {
    const first = p.shapes.find((s) => 'dest' in s && s.dest)
    if (!first) continue
    const from = board.get(first.orig as Square)
    const to = board.get(first.dest as Square)
    if (from?.color !== read.move.color || !to || to.color === read.move.color) {
      problems.push(`${where}: "${p.text}" after ${san} draws ${first.orig}-${first.dest}, which is not an attack`)
    } else if (!board.attackers(first.dest as Square, read.move.color).includes(first.orig as Square)) {
      problems.push(`${where}: "${p.text}" after ${san} is not true on the board`)
    }
  }
  return read
}

const walk = pointersFor('7K/8/k1P5/7p/8/8/8/8 w - - 0 1', 'Kg7')!.pointers.map((p) => p.text)
if (!walk.includes('Closer to both pawns')) problems.push(`Reti king walk: got ${walk.join(', ')}`)

let moves = 0
for (const { opening, line } of allLines()) {
  const b = new Chess()
  let tookOn: string | undefined
  for (const san of line.moves) {
    const read = checkMove(`${opening.id}/${line.id}`, b.fen(), san, tookOn)
    tookOn = read?.move.captured ? read.move.to : undefined
    b.move(san)
    moves++
  }
}

const sets = examples as Record<string, { i: string; f: string; l: string[] }[]>
const classics: { where: string; f: string; l: string[] }[] = []
let positions = 0
for (const p of PATTERNS) {
  const set = sets[p.id] ?? []
  if (set.length === 0) problems.push(`pattern ${p.id} has no positions`)
  for (const ex of set) {
    positions++
    const b = new Chess(ex.f)
    try {
      for (const u of ex.l) {
        const probe = new Chess(b.fen())
        const san = probe.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san
        checkMove(`${p.id}/${ex.i}`, b.fen(), san)
        b.move(san)
      }
    } catch {
      problems.push(`pattern ${p.id}/${ex.i} has an illegal move`)
    }
    if (/^(classic|made|game)-/.test(ex.i)) classics.push({ where: ex.i, f: ex.f, l: ex.l })
  }
}

const engine = new NodeEngine()
for (const c of classics) {
  await engine.newGame()
  const [best, second] = (await engine.analyse(c.f, { depth: c.where.startsWith('game') ? 16 : 20, multipv: 2 })).lines
  const [cp, next] = [lineScore(best!), second ? lineScore(second) : -9999]
  const good = best!.pv[0] === c.l[0] && ((cp > (c.where.startsWith('game') ? 170 : 250) && next < 150) || (Math.abs(cp) < 60 && next < -250))
  if (!good) problems.push(`${c.where}: ${c.l[0]} should be the only move, engine says ${best!.pv[0]} ${cp}cp, then ${second?.pv[0]} ${next}cp`)
}

console.log(`${classics.length} built positions checked`)
console.log(`${moves} opening moves, ${PATTERNS.length} patterns, ${positions} positions`)
if (problems.length > 0) {
  console.log(`\n✗ ${problems.length} problems\n  ${problems.slice(0, 40).join('\n  ')}`)
  process.exit(1)
}
console.log('✓ every pointer holds')
process.exit(0)
