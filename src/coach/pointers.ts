/**
 * What a move does, as things to look at on the board.
 *
 * Every pointer is computed from the position, never written by hand, so a
 * pointer cannot claim a threat, a pin or a defender that is not there.
 */

import { Chess } from 'chess.js'
import type { Color, Move, PieceSymbol, Square } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'

export type PointerKind =
  | 'mate' | 'check' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'threat-mate'
  | 'hit' | 'weak-point' | 'take' | 'offer' | 'castle' | 'promote' | 'block'
  | 'unpin' | 'guard' | 'escape' | 'open' | 'back-up' | 'castle-ready'
  | 'long-diagonal' | 'file' | 'centre' | 'shut-in' | 'stops' | 'covers' | 'pile' | 'forced' | 'king-walk'

/** red = attacks, blue = your own pieces helping, yellow = squares that matter. */
export type Tone = 'red' | 'blue' | 'yellow'

export interface Pointer {
  kind: PointerKind
  tone: Tone
  /** A few words. The board carries the rest. */
  text: string
  shapes: DrawShape[]
}

export interface MovePointers {
  move: Move
  fen: string
  pointers: Pointer[]
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const NAME: Record<PieceSymbol, string> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
}
const CENTRE: Square[] = ['d4', 'e4', 'd5', 'e5']
const DIAGONAL: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const STRAIGHT: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const arrow = (from: Square, to: Square, brush: string): DrawShape => ({ orig: from as Key, dest: to as Key, brush })
const circle = (at: Square, brush: string): DrawShape => ({ orig: at as Key, brush })
const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

function step(sq: Square, [df, dr]: [number, number], n = 1): Square | null {
  const file = sq.charCodeAt(0) + df * n
  const rank = Number(sq[1]) + dr * n
  if (file < 97 || file > 104 || rank < 1 || rank > 8) return null
  return `${String.fromCharCode(file)}${rank}` as Square
}

function directions(type: PieceSymbol): [number, number][] {
  if (type === 'b') return DIAGONAL
  if (type === 'r') return STRAIGHT
  if (type === 'q') return [...DIAGONAL, ...STRAIGHT]
  return []
}

function pieces(board: Chess, side: Color): { square: Square; type: PieceSymbol }[] {
  return board.board().flat().filter((c) => c !== null && c.color === side) as { square: Square; type: PieceSymbol }[]
}

const attacks = (board: Chess, from: Square, side: Color, target: Square) =>
  board.attackers(target, side).includes(from)

/** The same position with the other side to move, or null if that is illegal. */
function withTurn(board: Chess, side: Color): Chess | null {
  if (board.turn() === side) return board
  if (board.isCheck()) return null
  const parts = board.fen().split(' ')
  parts[1] = side
  parts[3] = '-'
  try {
    return new Chess(parts.join(' '))
  } catch {
    return null
  }
}

interface Line { front: Square; back: Square; frontType: PieceSymbol; backType: PieceSymbol }

/** Two enemy pieces on one of this slider's lines, nothing between them. */
function linesThrough(board: Chess, from: Square, side: Color): Line[] {
  const type = board.get(from)?.type
  if (!type) return []
  const out: Line[] = []
  for (const dir of directions(type)) {
    let front: Square | null = null
    for (let n = 1; n < 8; n++) {
      const sq = step(from, dir, n)
      if (!sq) break
      const p = board.get(sq)
      if (!p) continue
      if (p.color === side) break
      if (!front) {
        front = sq
        continue
      }
      out.push({ front, back: sq, frontType: board.get(front)!.type, backType: p.type })
      break
    }
  }
  return out
}

const isPin = (l: Line) =>
  l.frontType !== 'p' && l.frontType !== 'k' && VALUE[l.backType] > VALUE[l.frontType] && VALUE[l.backType] >= 5

function between(a: Square, b: Square, c: Square): boolean {
  const fa = a.charCodeAt(0), fb = b.charCodeAt(0), fc = c.charCodeAt(0)
  const ra = Number(a[1]), rb = Number(b[1]), rc = Number(c[1])
  const cross = (fb - fa) * (rc - ra) - (fc - fa) * (rb - ra)
  if (cross !== 0 || a === b || b === c) return false
  return Math.min(fa, fc) <= fb && fb <= Math.max(fa, fc) && Math.min(ra, rc) <= rb && rb <= Math.max(ra, rc)
}

/** The furthest square this slider reaches along each line it can use. */
function reach(board: Chess, from: Square): { dir: [number, number]; end: Square; length: number }[] {
  const piece = board.get(from)
  if (!piece) return []
  return directions(piece.type).flatMap((dir) => {
    let end: Square | null = null
    let length = 0
    for (let n = 1; n < 8; n++) {
      const sq = step(from, dir, n)
      if (!sq) break
      const p = board.get(sq)
      if (p && p.color === piece.color) break
      end = sq
      length = n
      if (p) break
    }
    return end ? [{ dir, end, length }] : []
  })
}

function kingOf(board: Chess, side: Color): Square {
  return pieces(board, side).find((p) => p.type === 'k')!.square
}

function castleReady(board: Chess, side: Color): boolean {
  const rights = board.getCastlingRights(side)
  const r = side === 'w' ? '1' : '8'
  const empty = (files: string) => [...files].every((f) => !board.get(`${f}${r}` as Square))
  return (rights.k && empty('fg')) || (rights.q && empty('bcd'))
}

export interface PointerOptions {
  /** Square the previous move captured on, so a recapture can say so. */
  tookOn?: string | undefined
  limit?: number
}

/** Play `san` in `fen` and point at what it changed. Null if the move is illegal. */
export function pointersFor(fen: string, san: string, opts: PointerOptions = {}): MovePointers | null {
  const before = new Chess(fen)
  const after = new Chess(fen)
  let mv: Move
  try {
    mv = after.move(san)
  } catch {
    return null
  }

  const you = mv.color
  const them = other(you)
  const to = mv.to
  const landed = after.get(to)!
  const theirKing = kingOf(after, them)
  const opening = Number(fen.split(' ')[5]) <= 12
  const again = withTurn(after, you)
  const canTake = (sq: Square, from: Square) =>
    again ? again.moves({ verbose: true }).some((m) => m.from === from && m.to === sq) : attacks(after, from, you, sq)

  const found: Pointer[] = []
  const add = (kind: PointerKind, tone: Tone, text: string, shapes: DrawShape[]) =>
    found.push({ kind, tone, text, shapes })

  /* ---- the king ---- */

  const checkers = after.isCheck() ? after.attackers(theirKing, you) : []
  if (after.isCheckmate()) {
    const noKing = new Chess(after.fen())
    const cover: DrawShape[] = []
    for (const dir of [...DIAGONAL, ...STRAIGHT]) {
      const sq = step(theirKing, dir)
      if (!sq || after.get(sq)?.color === them) continue
      noKing.remove(theirKing)
      if (noKing.attackers(sq, you).length > 0) cover.push(circle(sq, 'yellow'))
    }
    add('mate', 'red', 'Checkmate', [...checkers.map((c) => arrow(c, theirKing, 'red')), circle(theirKing, 'red')])
    if (cover.length > 0) add('covers', 'yellow', 'Every way out is covered', cover)
    return { move: mv, fen: after.fen(), pointers: found }
  }

  /* ---- what it hits ---- */

  const real = (sq: Square, from: Square) => {
    const p = after.get(sq)
    const a = after.get(from)
    if (!p || !a || p.color !== them || p.type === 'k') return false
    return after.attackers(sq, them).length === 0 || VALUE[p.type] > VALUE[a.type]
  }
  const unveiled = pieces(after, you).filter(
    (p) => p.square !== to && directions(p.type).length > 0 && between(p.square, mv.from, step2(p.square, mv.from)),
  )
  const hitsFrom = (from: Square) =>
    pieces(after, them).filter(
      (p) => p.type !== 'k' && attacks(after, from, you, p.square) && real(p.square, from) && canTake(p.square, from),
    )
  const direct = hitsFrom(to)
  const directCheck = checkers.includes(to)
  const hiddenCheck = checkers.filter((c) => c !== to)
  const hidden = unveiled.flatMap((p) =>
    hitsFrom(p.square)
      .filter((t) => !attacks(before, p.square, you, t.square))
      .map((t) => ({ from: p.square, target: t })),
  )

  if (hiddenCheck.length > 0) {
    add('discovered', 'red', directCheck ? 'Double check, the king must move' : 'Discovered check',
      checkers.map((c) => arrow(c, theirKing, 'red')))
  } else if (hidden.length > 0) {
    const h = hidden[0]!
    add('discovered', 'red', `Uncovers the ${NAME[after.get(h.from)!.type]} on the ${NAME[h.target.type]}`,
      [arrow(h.from, h.target.square, 'red')])
  }

  const lines = linesThrough(after, to, you)
  const skewer = lines.find(
    (l) => (l.frontType === 'k' || (VALUE[l.frontType] > VALUE[l.backType] && VALUE[l.frontType] > VALUE[landed.type])) &&
      l.backType !== 'p' && l.backType !== 'k' && (VALUE[l.backType] >= VALUE[landed.type] || after.attackers(l.back, them).every((a) => a === l.front)),
  )

  const forked = [...(directCheck ? [{ square: theirKing, type: 'k' as PieceSymbol }] : []), ...direct]
  const bigEnough = forked.filter((t) => t.type !== 'p')
  if (skewer) {
    add('skewer', 'red', `${NAME[skewer.frontType] === 'king' ? 'King' : 'Queen'} moves, the ${NAME[skewer.backType]} falls`,
      [arrow(to, skewer.front, 'red'), arrow(skewer.front, skewer.back, 'yellow')])
  } else if (bigEnough.length >= 2) {
    add('fork', 'red', `Fork: ${list(bigEnough.slice(0, 3).map((t) => NAME[t.type]))}`,
      bigEnough.map((t) => arrow(to, t.square, 'red')))
  } else if (directCheck && direct.length > 0) {
    add('fork', 'red', `Check, and hits the ${NAME[direct[0]!.type]}`,
      [arrow(to, theirKing, 'red'), arrow(to, direct[0]!.square, 'red')])
  } else if (directCheck) {
    add('check', 'red', hiddenCheck.length > 0 ? 'Double check' : 'Check', [arrow(to, theirKing, 'red')])
  }

  const oldPins = new Set(
    pieces(before, you).flatMap((p) => linesThrough(before, p.square, you).filter(isPin).map((l) => `${l.front}${l.back}`)),
  )
  const pin = pieces(after, you)
    .flatMap((p) => linesThrough(after, p.square, you).map((l) => ({ ...l, from: p.square })))
    .find((l) => isPin(l) && !oldPins.has(`${l.front}${l.back}`) && VALUE[l.backType] > VALUE[after.get(l.from)!.type])
  if (pin) {
    add('pin', 'red', `Pins the ${NAME[pin.frontType]} to the ${NAME[pin.backType]}`,
      [arrow(pin.from, pin.front, 'red'), arrow(pin.front, pin.back, 'yellow')])
  }

  if (!after.isCheck() && again) {
    const mate = again.moves({ verbose: true }).find((m) => m.san.endsWith('#'))
    if (mate) add('threat-mate', 'red', `Threatens mate on ${mate.to}`, [arrow(mate.from, mate.to, 'red')])
  }

  const singles = direct.filter((t) => bigEnough.length < 2 && !(directCheck && t === direct[0]) && !(pin && pin.front === t.square))
  const best = [...singles].sort((a, b) => VALUE[b.type] - VALUE[a.type])[0]
  if (best) {
    const loose = after.attackers(best.square, them).length === 0
    const text =
      landed.type === 'p' && best.type !== 'p' ? `Kicks the ${NAME[best.type]}`
      : loose ? `Hits the loose ${NAME[best.type]}`
      : `Hits the ${NAME[best.type]}`
    add('hit', 'red', text, [arrow(to, best.square, 'red')])
  }

  const weak = (them === 'b' ? 'f7' : 'f2') as Square
  const guards = after.attackers(weak, them)
  if (
    opening && after.get(weak)?.color === them && attacks(after, to, you, weak) &&
    !attacks(before, mv.from, you, weak) && guards.length === 1 && guards[0] === theirKing
  ) {
    const onIt = after.attackers(weak, you)
    add('weak-point', 'red', onIt.length > 1 ? `${onIt.length} attackers on ${weak}, one defender` : `Hits ${weak}, only the king guards it`,
      [...onIt.map((a) => arrow(a, weak, 'red')), circle(weak, 'red')])
  }

  const pile = pieces(after, them).find((p) => {
    if (VALUE[p.type] < 3 || p.type === 'k' || !attacks(after, to, you, p.square) || attacks(before, mv.from, you, p.square)) return false
    if (direct.some((d) => d.square === p.square)) return false
    const mine = after.attackers(p.square, you).length
    return mine >= 2 && mine >= after.attackers(p.square, them).length
  })
  if (pile) {
    add('pile', 'red', `Piles on the ${pile.square} ${NAME[pile.type]}`,
      after.attackers(pile.square, you).map((a) => arrow(a, pile.square, 'red')))
  }

  /* ---- taking and giving ---- */

  const replies = after.moves({ verbose: true }).filter((m) => m.to === to && m.captured)
  if (mv.isPromotion()) add('promote', 'blue', `New ${NAME[landed.type]}`, [circle(to, 'blue')])
  if (mv.isEnPassant()) {
    add('take', 'red', 'En passant', [circle(to, 'red')])
  } else if (mv.captured) {
    const text = replies.length === 0 && mv.piece !== 'k' ? `Takes the ${NAME[mv.captured]}, free`
      : opts.tookOn === to ? 'Takes back'
      : `Takes the ${NAME[mv.captured]}`
    add('take', 'red', text, [circle(to, 'red')])
  }
  const gained = mv.captured ? VALUE[mv.captured] : 0
  const cheapest = Math.min(...replies.map((m) => VALUE[m.piece]), Infinity)
  const loss = after.attackers(to, you).length === 0 ? VALUE[landed.type] : VALUE[landed.type] - cheapest
  if (replies.length > 0 && loss - gained >= (landed.type === 'p' ? 1 : 2) && !(landed.type === 'p' && gained > 0)) {
    add('offer', 'yellow', `Offers the ${NAME[landed.type]}`, replies.slice(0, 2).map((m) => arrow(m.from, to, 'yellow')))
  }

  /* ---- helping your own side ---- */

  if (mv.isKingsideCastle() || mv.isQueensideCastle()) {
    const r = you === 'w' ? '1' : '8'
    const [from, dest] = (mv.isKingsideCastle() ? [`h${r}`, `f${r}`] : [`a${r}`, `d${r}`]) as [Square, Square]
    add('castle', 'blue', 'King safe, rook joins in', [circle(to, 'blue'), arrow(from, dest, 'blue')])
  }

  const wasPinned = pinsAgainst(before, you)
  const stillPinned = new Set(pinsAgainst(after, you).map((p) => p.front))
  const freed = wasPinned.find((p) => p.front !== mv.from && !stillPinned.has(p.front) && after.get(p.front)?.color === you && after.get(p.from)?.color === them)
  if (freed) add('unpin', 'blue', `Unpins the ${NAME[freed.frontType]}`, [circle(freed.front, 'blue')])

  if (!freed) {
    const blocked = pieces(before, them).find((s) => {
      if (directions(s.type).length === 0 || after.get(s.square)?.color !== them) return false
      return pieces(after, you).some((mine) =>
        mine.square !== to && before.get(mine.square)?.type === mine.type &&
        (mine.type === 'k' || mine.square === weakOf(you) || VALUE[mine.type] > VALUE[s.type]) &&
        attacks(before, s.square, them, mine.square) && !attacks(after, s.square, them, mine.square) &&
        between(s.square, to, mine.square))
    })
    if (blocked) {
      add('block', 'blue', `Blocks the ${NAME[blocked.type]}`, [arrow(blocked.square, to, 'red'), circle(to, 'blue')])
    }
  }

  const guarded = pieces(after, you).filter(
    (p) => p.square !== to && p.type !== 'k' && attacks(after, to, you, p.square) &&
      !attacks(before, mv.from, you, p.square) && before.get(p.square)?.type === p.type &&
      before.attackers(p.square, them).length > 0 &&
      before.attackers(p.square, them).length >= before.attackers(p.square, you).filter((a) => a !== mv.from).length,
  )
  if (guarded.length > 0) {
    const g = [...guarded].sort((a, b) => VALUE[b.type] - VALUE[a.type])[0]!
    add('guard', 'blue', `Guards the ${g.square} ${NAME[g.type]}`, [arrow(to, g.square, 'blue')])
  }

  const attackedBefore = before.attackers(mv.from, them)
  const wasInDanger = mv.piece !== 'k' && attackedBefore.length > 0 &&
    (before.attackers(mv.from, you).length === 0 || attackedBefore.some((a) => VALUE[before.get(a)!.type] < VALUE[mv.piece]))
  if (wasInDanger && !mv.captured && loss - gained < 1 + (replies.length === 0 ? 99 : 0)) {
    add('escape', 'blue', `Saves the ${NAME[mv.piece]}`, [arrow(mv.from, to, 'blue')])
  }

  if (mv.piece === 'p') {
    const home = you === 'w' ? '1' : '8'
    const opened = pieces(after, you).filter((p) => (p.type === 'b' || p.type === 'q') && p.square[1] === home)
      .flatMap((p) => {
        const old = reach(before, p.square)
        const now = reach(after, p.square).filter((r) => r.length >= 2 && !old.some((o) => o.dir[0] === r.dir[0] && o.dir[1] === r.dir[1]))
        return now.map((r) => ({ p, end: r.end, length: r.length }))
      })
      .sort((a, b) => b.length - a.length)
    if (opening && opened.length > 0) {
      const names = [...new Set(opened.map((o) => NAME[o.p.type]))].sort()
      const shown = names.map((n) => opened.find((o) => NAME[o.p.type] === n)!)
      add('open', 'blue', `Frees the ${list(names)}`, shown.map((o) => arrow(o.p.square, o.end, 'blue')))
    }

    const dir = you === 'w' ? 1 : -1
    const push = CENTRE.find((sq) => {
      const behind = step(sq, [0, -dir])
      const twice = step(sq, [0, -2 * dir])
      const pawnAt = (s: Square | null) => s !== null && after.get(s)?.type === 'p' && after.get(s)?.color === you
      const home2 = you === 'w' ? '2' : '7'
      return !after.get(sq) && attacks(after, to, you, sq) &&
        (pawnAt(behind) || (behind !== null && !after.get(behind) && pawnAt(twice) && twice![1] === home2))
    })
    if (push) {
      const behind = step(push, [0, -dir])!
      const from = after.get(behind)?.type === 'p' ? behind : step(push, [0, -2 * dir])!
      add('back-up', 'blue', `Backs up ${push}`, [arrow(from, push, 'blue')])
    }

    const shut = pieces(after, you).find((p) => p.type === 'b' && p.square[1] === home &&
      reach(before, p.square).some((r) => r.length >= 2) && reach(after, p.square).every((r) => r.length < 2))
    if (opening && shut) add('shut-in', 'yellow', `Shuts in the ${shut.square} bishop`, [circle(shut.square, 'yellow')])

    if ('ah'.includes(mv.from[0]!) && opening) {
      const stopped = ([-1, 1] as const).map((df) => step(to, [df, dir])).find((sq) => sq && !after.get(sq))
      if (stopped && found.length === 0) add('stops', 'yellow', `Keeps pieces off ${stopped}`, [circle(stopped, 'yellow')])
    }
  }

  if (opening && !castleReady(before, you) && castleReady(after, you)) {
    const k = kingOf(after, you)
    const kingside = after.getCastlingRights(you).k && !after.get(`f${k[1]}` as Square) && !after.get(`g${k[1]}` as Square)
    add('castle-ready', 'blue', 'Ready to castle', [arrow(k, `${kingside ? 'g' : 'c'}${k[1]}` as Square, 'blue')])
  }

  if (landed.type === 'b' && ['b2', 'g2', 'b7', 'g7'].includes(to)) {
    const far = reach(after, to).sort((a, b) => b.length - a.length)[0]
    if (far && far.length >= 3) add('long-diagonal', 'blue', 'Takes the long diagonal', [arrow(to, far.end, 'blue')])
  }

  if (landed.type === 'r' && mv.from[0] !== to[0]) {
    const own = pieces(after, you).some((p) => p.type === 'p' && p.square[0] === to[0])
    const theirs = pieces(after, them).some((p) => p.type === 'p' && p.square[0] === to[0])
    const up = reach(after, to).filter((r) => r.dir[0] === 0).sort((a, b) => b.length - a.length)[0]
    if (!own && up) add('file', 'blue', theirs ? 'Rook to the half-open file' : 'Rook to the open file', [arrow(to, up.end, 'blue')])
  }

  const centre = CENTRE.filter((sq) => sq !== to && attacks(after, to, you, sq) && !attacks(before, mv.from, you, sq))
  const inCentre = mv.piece === 'p' && CENTRE.includes(to)
  if (inCentre || (centre.length > 0 && opening && landed.type !== 'q' && landed.type !== 'k')) {
    const squares = inCentre ? [to, ...centre] : centre
    add('centre', 'yellow', inCentre ? `Holds the centre${centre.length > 0 ? `, eyes ${list(centre)}` : ''}` : `Eyes ${list(centre)}`,
      squares.map((sq) => circle(sq, 'yellow')))
  }

  if (before.moves().length === 1) add('forced', 'yellow', 'The only legal move', [circle(to, 'yellow')])

  // Kings and pawns only: say which pawns the king is walking towards.
  if (mv.piece === 'k' && !mv.captured && after.board().flat().every((p) => !p || p.type === 'k' || p.type === 'p')) {
    const steps = (a: Square, b: Square) =>
      Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])))
    const nearer = (side: Color) => pieces(after, side).filter((p) => p.type === 'p' && steps(to, p.square) < steps(mv.from, p.square))
      .sort((a, b) => steps(to, a.square) - steps(to, b.square))[0]
    const [own, enemy] = [nearer(you), nearer(them)]
    if (own && enemy) {
      add('king-walk', 'blue', 'Closer to both pawns', [arrow(to, own.square, 'blue'), arrow(to, enemy.square, 'blue')])
    } else if (own) add('king-walk', 'blue', 'Closer to your pawn', [arrow(to, own.square, 'blue')])
    else if (enemy) add('king-walk', 'red', 'Chases their pawn', [arrow(to, enemy.square, 'red')])
  }

  if (found.length === 0) {
    const ahead = (sq: Square) => (you === 'w' ? Number(sq[1]) : 9 - Number(sq[1]))
    const covers = allSquares().filter((sq) => attacks(after, to, you, sq) && !attacks(before, mv.from, you, sq) && after.get(sq)?.color !== you && ahead(sq) >= 4)
      .sort((a, b) => ahead(b) - ahead(a)).slice(0, 3)
    if (covers.length > 0) add('covers', 'yellow', `Covers ${list(covers)}`, covers.map((sq) => circle(sq, 'yellow')))
    else if (found.length === 0) add('covers', 'yellow', `${NAME[landed.type][0]!.toUpperCase()}${NAME[landed.type].slice(1)} to ${to}`, [circle(to, 'yellow')])
  }

  const ranked = found.sort((a, b) => RANK[a.kind] - RANK[b.kind])
  const useful = ranked.length > 2 ? ranked.filter((x, i) => x.kind !== 'centre' || i < 2) : ranked
  return { move: mv, fen: after.fen(), pointers: useful.slice(0, opts.limit ?? 3) }
}

const ORDER: PointerKind[] = [
  'mate', 'promote', 'discovered', 'skewer', 'fork', 'check', 'threat-mate', 'offer', 'pin', 'forced', 'take', 'weak-point', 'hit', 'pile',
  'castle', 'block', 'unpin', 'escape', 'guard', 'king-walk', 'open', 'long-diagonal', 'back-up', 'file', 'shut-in', 'castle-ready',
  'centre', 'stops', 'covers',
]
const RANK = Object.fromEntries(ORDER.map((k, i) => [k, i])) as Record<PointerKind, number>

const weakOf = (side: Color): Square => (side === 'w' ? 'f2' : 'f7')

/** The board edge on the far side of `via`, seen from `from`. */
function step2(from: Square, via: Square): Square {
  const df = Math.sign(via.charCodeAt(0) - from.charCodeAt(0))
  const dr = Math.sign(Number(via[1]) - Number(from[1]))
  let last = via
  for (let n = 1; n < 8; n++) {
    const sq = step(via, [df, dr], n)
    if (!sq) break
    last = sq
  }
  return last
}

let squares: Square[] | null = null
function allSquares(): Square[] {
  squares ??= new Chess().board().flatMap((_, r) =>
    [...'abcdefgh'].map((f) => `${f}${r + 1}` as Square))
  return squares
}

function pinsAgainst(board: Chess, side: Color): (Line & { from: Square })[] {
  return pieces(board, other(side)).flatMap((p) =>
    linesThrough(board, p.square, other(side))
      .filter((l) => isPin(l) && VALUE[l.backType] > VALUE[p.type])
      .map((l) => ({ ...l, from: p.square })))
}

/** Arrows for the moves `side` wants next, numbered in order of importance. */
export function planArrows(fen: string, side: 'white' | 'black', plan: string[]): DrawShape[] {
  const colour: Color = side === 'white' ? 'w' : 'b'
  const board = withTurn(new Chess(fen), colour)
  if (!board) return []
  return plan.flatMap((san) => {
    const m = board.moves({ verbose: true }).find((x) => x.san.replace(/[+#]/, '') === san.replace(/[+#]/, ''))
    return m ? [arrow(m.from, m.to, 'blue')] : []
  })
}
