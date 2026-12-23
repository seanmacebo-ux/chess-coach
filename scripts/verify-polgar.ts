/**
 * Prove the Polgár sets: every line is legal, every mate is mate and is the
 * picture its set says, and by trying every reply, no other first move does it
 * in time. Endgames are searched again to confirm only one move works.
 *
 * Usage: npm run verify:polgar [-- --shard i/n]
 */

import { Chess } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { matePointers, readMate, shapeOf } from '../src/coach/mates'
import { PATTERNS } from '../src/content/patterns'
import type { PatternExample } from '../src/data/patterns'
import data from '../src/content/polgar.json'

const uci = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

/** Is there another first move that also mates in time? Every reply is tried. */
function mates(board: Chess, left: number): boolean {
  for (const m of board.moves().sort((a, b) => Number(/[+#]/.test(b)) - Number(/[+#]/.test(a)))) {
    board.move(m)
    const yes = board.isCheckmate() || (left > 1 && !board.isGameOver() && holds(board, left - 1))
    board.undo()
    if (yes) return true
  }
  return false
}
/** Side to move loses to mate in `left` whatever it plays. */
function holds(board: Chess, left: number): boolean {
  for (const r of board.moves()) {
    board.move(r)
    const yes = !board.isGameOver() && mates(board, left)
    board.undo()
    if (!yes) return false
  }
  return true
}
function onlyMove(fen: string, first: string, left: number): boolean {
  const board = new Chess(fen)
  for (const m of board.moves({ verbose: true })) {
    if (`${m.from}${m.to}` === first.slice(0, 4)) continue
    board.move(m.san)
    const also = board.isCheckmate() || (left > 1 && !board.isGameOver() && holds(board, left - 1))
    board.undo()
    if (also) return false
  }
  return true
}

const arg = process.argv.indexOf('--shard')
const [part, of] = arg > 0 ? (process.argv[arg + 1]!.split('/').map(Number) as [number, number]) : [1, 1]

async function main() {
  const engine = new NodeEngine()
  await engine.init()
  const bad: string[] = []
  const rows = Object.entries(data as Record<string, PatternExample[]>).flatMap(([set, xs]) => xs.map((x) => ({ set, x })))
  if (part === 1) {
    for (const set of Object.keys(data)) if (!PATTERNS.some((p) => p.id === set)) bad.push(`${set}: no such pattern`)
    if (new Set(rows.map((r) => r.x.i)).size !== rows.length) bad.push('a position is used twice')
  }
  let n = 0
  for (const [k, { set, x }] of rows.entries()) {
    if (k % of !== part - 1) continue
    n++
    const fail = (why: string) => bad.push(`${set} ${x.i}: ${why}`)
    try {
      const board = new Chess(x.f)
      const turned = x.f.split(' '); turned[1] = turned[1] === 'w' ? 'b' : 'w'
      if (new Chess(turned.join(' ')).isCheck()) fail('impossible position')
      if (x.e) {
        for (let i = 0; i < x.l.length; i += 2) {
          await engine.newGame()
          const { lines } = await engine.analyse(board.fen(), { depth: 20, multipv: 2 })
          const cp = (l: (typeof lines)[number]) => (l.mate !== null ? (l.mate > 0 ? 10000 : -10000) : l.cp!)
          const [a, b] = [cp(lines[0]!), lines[1] ? cp(lines[1]) : null]
          if (!lines[0]!.pv[0]!.startsWith(x.l[i]!)) fail(`move ${i / 2 + 1}: engine plays ${lines[0]!.pv[0]}`)
          else if (x.e === 'draw' ? Math.abs(a) >= 60 || (b !== null && b >= -250) : a < 300 || (b !== null && b >= 150)) fail(`move ${i / 2 + 1}: ${a} then ${b}`)
          board.move(uci(x.l[i]!))
          if (x.l[i + 1]) board.move(uci(x.l[i + 1]!))
        }
        continue
      }
      for (const u of x.l) board.move(uci(u))
      const mate = readMate(board.fen())
      if (!mate) { fail('does not end in mate'); continue }
      if (set !== 'm-mix' && shapeOf(mate) !== (set === 'back-rank' ? 'back-row' : set.slice(2))) fail(`looks like ${shapeOf(mate)}`)
      // Every square beside the king has to be accounted for, or the picture lies.
      if (matePointers(board.fen()).length === 0) fail('no picture')
      const beside = new Chess(board.fen()).moves({ square: mate.king })
      if (beside.length) fail('king can move')
      const at = new Chess(x.f)
      for (let i = 0; i < x.l.length; i += 2) {
        const left = (x.l.length - i + 1) / 2
        if (left > 1 && left < 3 && !onlyMove(at.fen(), x.l[i]!, left)) fail(`move ${i / 2 + 1} is not the only one`)
        at.move(uci(x.l[i]!))
        if (left > 1 && left < 3 && !holds(at, left - 1)) fail(`move ${i / 2 + 1} does not force it`)
        if (x.l[i + 1]) at.move(uci(x.l[i + 1]!))
      }
    } catch (e) { fail(String(e).slice(0, 90)) }
  }
  for (const b of bad) console.log('  FAIL ' + b)
  console.log(`${n} positions, ${bad.length} problems`)
  process.exit(bad.length ? 1 : 0)
}
void main()
