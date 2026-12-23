/** Turning the idea boards into positions and marks a board can draw. */

import { Chess, SQUARES } from 'chess.js'
import type { Color, Square } from 'chess.js'
import type { DrawShape } from 'chessground/draw'
import type { Key } from 'chessground/types'
import type { IdeaBoard, IdeaStep, IdeaTry } from '../content/idea-boards'

export interface Mark {
  brush: 'red' | 'blue' | 'yellow' | 'green'
  from: Square
  to?: Square
  /** Drawn to imagine, not a move the piece can make. */
  imagined: boolean
}

export interface Frame {
  fen: string
  san?: string
  lastMove?: [Key, Key]
}

export interface ShownStep {
  /** The position before, then one per move played. The last one is the point. */
  frames: Frame[]
  say: string
  marks: Mark[]
  shapes: DrawShape[]
}

const BRUSH = { r: 'red', b: 'blue', y: 'yellow', g: 'green' } as const

export function parseMarks(text: string | undefined): Mark[] {
  const out: Mark[] = []
  for (const group of (text ?? '').split(' ').filter(Boolean)) {
    const [key, rest] = group.split(':')
    const brush = BRUSH[key as keyof typeof BRUSH]
    if (!brush || !rest) throw new Error(`bad mark "${group}"`)
    for (const item of rest.split(',')) {
      const imagined = item.startsWith('~')
      const [from, to] = item.replace('~', '').split('-') as [Square, Square | undefined]
      out.push({ brush, from, ...(to ? { to } : {}), imagined })
    }
  }
  return out
}

export const toShapes = (marks: Mark[]): DrawShape[] =>
  marks.map((m) => ({ orig: m.from as Key, ...(m.to ? { dest: m.to as Key } : {}), brush: m.brush }))

/** Squares the piece can go to: its own pieces block it, enemy ones do not. */
export function reachOf(fen: string, from: Square): Square[] {
  const board = new Chess(fen)
  const piece = board.get(from)
  if (!piece) return []
  return SQUARES.filter(
    (sq) => board.get(sq)?.color !== piece.color && board.attackers(sq, piece.color).includes(from),
  )
}

function fromLine(line: string): string {
  const board = new Chess()
  for (const san of line.split(' ').filter(Boolean)) board.move(san)
  return board.fen()
}

export function playOut(fen: string, moves: string | undefined): Frame[] {
  const board = new Chess(fen)
  const out: Frame[] = [{ fen }]
  for (const san of (moves ?? '').split(' ').filter(Boolean)) {
    const m = board.move(san)
    out.push({ fen: board.fen(), san: m.san, lastMove: [m.from as Key, m.to as Key] })
  }
  return out
}

export function buildSteps(idea: IdeaBoard): ShownStep[] {
  const out: ShownStep[] = []
  let fen = new Chess().fen()
  for (const step of idea.steps as IdeaStep[]) {
    if (step.fen !== undefined) fen = step.fen
    else if (step.line !== undefined) fen = fromLine(step.line)
    const frames = playOut(fen, step.play)
    fen = frames[frames.length - 1]!.fen
    const marks = parseMarks(step.marks)
    let say = step.say
    if (step.reach) {
      const squares = reachOf(fen, step.reach as Square)
      say = say.replace('{n}', String(squares.length))
      marks.push(...squares.map((from) => ({ brush: 'green' as const, from, imagined: false })))
    }
    out.push({ frames, say, marks, shapes: toShapes(marks) })
  }
  return out
}

export const tryFen = (t: IdeaTry): string => t.fen ?? fromLine(t.line ?? '')

export const turnOf = (fen: string): Color => (fen.split(' ')[1] === 'b' ? 'b' : 'w')

/** Is this move one of the answers? `mate` in the list accepts any mate. */
export function isAnswer(t: IdeaTry, san: string): boolean {
  const bare = (s: string) => s.replace(/[+#]/g, '')
  return (t.move ?? []).some((m) => (m === 'mate' ? san.endsWith('#') : bare(m) === bare(san)))
}
