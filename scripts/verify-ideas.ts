/**
 * Check every picture in the Ideas section: positions are legal, arrows are
 * moves the piece really has, counted attackers are the real count, and "wins",
 * "draws" and "best move" are what Stockfish says too.
 *
 * Usage:  npm run verify:ideas            (all)
 *         npm run verify:ideas -- --shard 1/3
 */

import { Chess, SQUARES } from 'chess.js'
import type { Color, Square } from 'chess.js'
import { NodeEngine } from './lib/engine-node'
import { IDEA_BOARDS } from '../src/content/idea-boards'
import { LESSONS } from '../src/content/lessons'
import { buildSteps, isAnswer, parseMarks, playOut, tryFen, type Mark } from '../src/coach/ideas'

/** Deep for "this wins", shallower for "no other move is clearly better". */
const DEPTH = 20
const RANK_DEPTH = 14
const arg = process.argv.indexOf('--shard')
const [part, of] = arg > 0 ? process.argv[arg + 1]!.split('/').map(Number) as [number, number] : [1, 1]

const problems: string[] = []
let checks = 0
const say = (where: string, ok: boolean, what: string) => {
  checks++
  if (!ok) problems.push(`${where}: ${what}`)
}

const flip = (fen: string) => {
  const p = fen.split(' ')
  p[1] = p[1] === 'w' ? 'b' : 'w'
  p[3] = '-'
  return p.join(' ')
}
const otherInCheck = (fen: string) => {
  try { return new Chess(flip(fen)).isCheck() } catch { return true }
}

const POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const points = (b: Chess, c: Color) =>
  b.board().flat().reduce((n, x) => n + (x && x.color === c ? POINTS[x.type] : 0), 0)

/** Attackers of a square, counting the ones lined up behind each other. */
function hitters(fen: string, sq: Square, side: Color): number {
  const board = new Chess(fen)
  const seen = new Set<string>()
  for (;;) {
    const found = board.attackers(sq, side).filter((s) => !seen.has(s) && board.get(s))
    if (found.length === 0) return seen.size
    for (const s of found) { seen.add(s); if (board.get(s)!.type !== 'k') board.remove(s) }
  }
}

function loose(fen: string, side: Color): Square[] {
  const board = new Chess(fen)
  return SQUARES.filter((s) => {
    const p = board.get(s)
    return p && p.color === side && p.type !== 'k' && p.type !== 'p' && board.attackers(s, side).length === 0
  })
}

/** No enemy pawn on the next files still behind the square it would hit from. */
function outpost(fen: string, sq: Square): boolean {
  const board = new Chess(fen)
  const file = sq.charCodeAt(0)
  const rank = Number(sq[1])
  return SQUARES.every((s) => {
    const p = board.get(s)
    return !(p && p.type === 'p' && p.color === 'b' && Math.abs(s.charCodeAt(0) - file) === 1 && Number(s[1]) > rank)
  })
}

function checkMarks(where: string, fens: string[], marks: Mark[]) {
  for (const m of marks) {
    say(where, SQUARES.includes(m.from) && (!m.to || SQUARES.includes(m.to)), `bad square in ${m.from}-${m.to}`)
    if (!m.to || m.imagined) continue
    // An arrow is honest if the piece on its tail attacks, guards or can move there.
    const ok = fens.some((fen) => {
      const board = new Chess(fen)
      const piece = board.get(m.from)
      if (!piece) return false
      if (board.attackers(m.to!, piece.color).includes(m.from)) return true
      return [fen, flip(fen)].some((f) => {
        try { return new Chess(f).moves({ verbose: true }).some((x) => x.from === m.from && x.to === m.to) } catch { return false }
      })
    })
    say(where, ok, `arrow ${m.from}-${m.to} is not something that piece does`)
  }
}

async function main() {
  const engine = new NodeEngine()
  await engine.init()
  const look = async (fen: string, multipv = 1, depth = DEPTH) => {
    await engine.newGame()
    return (await engine.analyse(fen, { depth, multipv })).lines
  }
  const cpOf = (l: { cp: number | null; mate: number | null }) =>
    l.mate !== null ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : (l.cp ?? 0)
  /** Score for White. */
  const whiteCp = async (fen: string) => {
    const l = (await look(fen))[0]
    if (!l) throw new Error(`no line for ${fen}`)
    return cpOf(l) * (fen.split(' ')[1] === 'w' ? 1 : -1)
  }

  const fact = async (where: string, fen: string, text: string) => {
    const board = new Chess(fen)
    for (const f of text.split('; ')) {
      const w = f.split(' ')
      if (f === 'mate') say(where, board.isCheckmate(), 'not mate')
      else if (f === 'stalemate') say(where, board.isStalemate(), 'not stalemate')
      else if (f === 'check') say(where, board.isCheck() && !board.isCheckmate(), 'not just a check')
      else if (f === 'equal points') say(where, points(board, 'w') === points(board, 'b'), `points ${points(board, 'w')} v ${points(board, 'b')}`)
      else if (f === 'white wins') { const cp = await whiteCp(fen); say(where, cp > 350, `white is only ${cp}`) }
      else if (f === 'draw') {
        const cp = board.isInsufficientMaterial() ? 0 : await whiteCp(fen)
        say(where, Math.abs(cp) < 60, `not a draw: ${cp}`)
      } else if (w[0] === 'hits') {
        const [W, B] = [hitters(fen, w[1] as Square, 'w'), hitters(fen, w[1] as Square, 'b')]
        say(where, `w${W}` === w[2] && `b${B}` === w[3], `${w[1]} is w${W} b${B}, not ${w[2]} ${w[3]}`)
      } else if (w[0] === 'loose') say(where, loose(fen, 'b').includes(w[1] as Square), `${w[1]} is guarded`)
      else if (w[0] === 'only') say(where, loose(fen, 'b').join() === w[2], `loose pieces are ${loose(fen, 'b')}`)
      else if (w[0] === 'outpost') say(where, outpost(fen, w[1] as Square), `a pawn can still hit ${w[1]}`)
      else say(where, false, `unknown fact "${f}"`)
    }
  }

  const legal = (where: string, fen: string) => say(where, !otherInCheck(fen), `impossible position ${fen}`)
  const words = (where: string, t: string) => {
    say(where, t.length > 0 && t.length <= 84, `${t.length} letters: "${t}"`)
    say(where, !/[—–]/.test(t), 'long dash')
  }

  if (part === 1) {
    for (const l of LESSONS) say(l.id, IDEA_BOARDS.some((b) => b.id === l.id), 'has no board')
    for (const b of IDEA_BOARDS) say(b.id, LESSONS.some((l) => l.id === b.id), 'has no lesson')
  }

  for (const [n, idea] of IDEA_BOARDS.entries()) {
    if (n % of !== part - 1) continue
    let steps
    try { steps = buildSteps(idea) } catch (e) { say(idea.id, false, `step: ${(e as Error).message}`); continue }
    for (const [i, step] of steps.entries()) {
      const where = `${idea.id} step ${i + 1}`
      const last = step.frames[step.frames.length - 1]!.fen
      const before = step.frames[Math.max(0, step.frames.length - 2)]!.fen
      legal(where, step.frames[0]!.fen)
      words(where, step.say)
      say(where, !step.say.includes('{n}'), 'uncounted {n}')
      checkMarks(where, [last, before], step.marks)
      // Moves shown as good should be good; the ones shown as mistakes are read by hand.
      for (const [k, f] of step.frames.entries()) {
        if (k === 0) continue
        const prev = step.frames[k - 1]!.fen
        const was = cpOf((await look(prev, 1, RANK_DEPTH))[0]!)
        const over = new Chess(f.fen)
        const now = over.isCheckmate() ? 10000 : over.isGameOver() ? 0 : -cpOf((await look(f.fen, 1, RANK_DEPTH))[0]!)
        const loss = Math.min(was, 500) - Math.max(-500, Math.min(now, 500))
        if (loss > 90 && was > -500) console.log(`  shown ${where}: ${f.san} gives up ${loss} (${step.say})`)
      }
      const claim = idea.steps[i]!.is
      if (claim) await fact(where, last, claim)
    }

    for (const [i, t] of idea.tries.entries()) {
      const where = `${idea.id} try ${i + 1}`
      const fen = tryFen(t)
      legal(where, fen)
      words(where, t.ask); words(where, t.yes); words(where, t.hint)
      if (t.tap) {
        for (const sq of t.tap) say(where, SQUARES.includes(sq as Square), `bad square ${sq}`)
        checkMarks(where, [fen], parseMarks(t.marks))
        if (t.is) await fact(where, fen, t.is)
        continue
      }
      const board = new Chess(fen)
      const all = board.moves()
      const good = all.filter((san) => isAnswer(t, san))
      say(where, good.length > 0, `no legal move matches ${t.move}`)
      for (const m of t.move ?? []) if (m !== 'mate') say(where, all.some((san) => isAnswer({ ...t, move: [m] }, san)), `${m} is not legal`)
      if (good.length === 0) continue

      const after = playOut(fen, good[0]!)
      const thenFrames = t.then ? playOut(after[1]!.fen, t.then) : after
      const last = thenFrames[thenFrames.length - 1]!.fen
      checkMarks(where, [last, after[1]!.fen, ...(good.slice(1).map((g) => playOut(fen, g)[1]!.fen))], parseMarks(t.marks))
      for (const f of (t.is ?? '').split('; ').filter(Boolean))
        await fact(where, f.startsWith('start ') ? fen : last, f.replace('start ', ''))
      say(where, !t.then || t.move!.length === 1, '`then` needs a single answer')

      const isMate = (t.move ?? []).includes('mate')
      const lines = await look(fen, Math.min(all.length, 6), RANK_DEPTH)
      const best = cpOf(lines[0]!)
      const rows = lines.map((l) => {
        const b = new Chess(fen)
        const m = b.move({ from: l.pv[0]!.slice(0, 2), to: l.pv[0]!.slice(2, 4), promotion: l.pv[0]![4] })
        return { san: m.san, cp: cpOf(l) }
      })
      if (!isMate) for (const g of good) {
        let cp = rows.find((r) => r.san === g)?.cp
        if (cp === undefined) {
          const f = playOut(fen, g)[1]!.fen
          cp = new Chess(f).isGameOver() ? (new Chess(f).isCheckmate() ? 10000 : 0) : -cpOf((await look(f, 1, RANK_DEPTH))[0]!)
        }
        // Past +5 every move is just "winning".
        const loss = Math.min(best, 500) - Math.min(cp, 500)
        say(where, loss <= 70, `${g} is ${loss} worse than ${rows[0]!.san}`)
      }
      const missed = rows.filter((r) => !isAnswer(t, r.san) && Math.min(best, 1000) - Math.min(r.cp, 1000) <= 30)
      if (missed.length && !isMate) console.log(`  note ${where}: also fine: ${missed.map((r) => `${r.san} ${r.cp}`).join(', ')} (best ${best})`)
    }
  }
  for (const p of problems) console.log('  FAIL ' + p)
  console.log(problems.length ? `${problems.length} problems in ${checks} checks` : `all ${checks} checks hold`)
  process.exit(problems.length ? 1 : 0)
}
void main()
