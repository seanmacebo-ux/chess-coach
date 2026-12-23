/**
 * Watch a line one move at a time, with the board pointing at what each move
 * does, then see the plan that follows as arrows.
 */

import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import type { Key } from 'chessground/types'
import { Board } from './Board'
import { PointerTags, firstSentence, usePointers } from './PointerTags'
import { planArrows, pointersFor, type MovePointers } from '../coach/pointers'
import type { OpeningLine, Side } from '../content/openings'

interface Shown {
  fen: string
  lastMove?: [Key, Key]
  tookOn?: string
}

/** A real game instead of a book line: who had which side, and how it ended. */
export interface Played {
  white: string
  black: string
  over: string
  startAt: number
}

export function LineWalk({
  line,
  side,
  title,
  played,
  onExit,
  onPlay,
}: {
  line: OpeningLine
  side: Side
  title: string
  played?: Played
  onExit: () => void
  onPlay?: () => void
}) {
  const [ply, setPly] = useState(played?.startAt ?? 0)

  const frames = useMemo(() => {
    const board = new Chess()
    const out: Shown[] = [{ fen: board.fen() }]
    for (const san of line.moves) {
      const m = board.move(san)
      out.push({
        fen: board.fen(),
        lastMove: [m.from as Key, m.to as Key],
        ...(m.captured ? { tookOn: m.to } : {}),
      })
    }
    return out
  }, [line])

  const plan = line.next ?? []
  const steps = frames.length - 1 + (plan.length > 0 ? 1 : 0)
  const onPlan = ply === frames.length
  const frame = frames[Math.min(ply, frames.length - 1)]!
  const san = ply > 0 && !onPlan ? line.moves[ply - 1]! : null
  const mistake = san !== null && san === line.blunder
  // Read one move at a time: a whole game at once would stall a phone.
  const read = useMemo<MovePointers | null>(() => {
    if (ply === 0 || onPlan) return null
    const before = frames[ply - 1]!
    return pointersFor(before.fen, line.moves[ply - 1]!, { tookOn: before.tookOn })
  }, [frames, ply, onPlan, line])
  const pointers = read?.pointers ?? []
  const { shapes, only, toggle } = usePointers(pointers, `${line.id}:${ply}`)
  const planShapes = useMemo(
    () => (onPlan ? planArrows(frame.fen, side, plan) : []),
    [onPlan, frame.fen, side, plan],
  )
  const yours = (ply % 2 === 1) === (side === 'white')
  const last = ply >= steps
  const mover = played ? (ply % 2 === 1 ? played.white : played.black) : yours ? 'you' : 'them'

  return (
    <div className="trainer-screen">
      <div className="trainer-head">
        <button className="chip" onClick={onExit}>
          ‹ Back
        </button>
        <span className="trainer-prog">{title}</span>
      </div>

      <Board
        fen={frame.fen}
        orientation={side}
        dests={new Map()}
        turn={null}
        playable={null}
        lastMove={frame.lastMove}
        shapes={onPlan ? planShapes : shapes}
        onMove={() => {}}
      />

      <div className={'coach walk' + (mistake ? ' wrong' : '')}>
        <div className="coach-role">
          {ply === 0
            ? 'When'
            : onPlan
              ? 'What you want next'
              : `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '…'} ${san} · ${mover}${mistake ? ' · the mistake' : ''}`}
        </div>
        {ply === 0 && <div className="coach-text">{firstSentence(line.when)}</div>}
        {onPlan && (
          <>
            <div className="ptags">
              {plan.map((m) => (
                <span key={m} className="ptag ptag-blue">
                  {m}
                </span>
              ))}
            </div>
            <div className="coach-text small">{firstSentence(line.answer)}</div>
          </>
        )}
        {!onPlan && <PointerTags pointers={pointers} only={only} onToggle={toggle} />}
        {played && last && <div className="coach-text">{played.over}</div>}
      </div>

      <div className="walk-bar">
        <button className="chip" onClick={() => setPly(ply - 1)} disabled={ply === 0} aria-label="Back one move">
          ‹
        </button>
        {last ? (
          <button className="chip solid walk-next" onClick={onPlay ?? onExit}>
            {onPlay ? 'Now you play it ▸' : 'Back to the opening'}
          </button>
        ) : (
          <button className="chip solid walk-next" onClick={() => setPly(ply + 1)}>
            Next ▸
          </button>
        )}
      </div>

      <div className="moves">
        {line.moves.map((m, i) => (
          <span key={`${i}-${m}`}>
            {i % 2 === 0 && <b className="movenum">{i / 2 + 1}.</b>}
            <button
              className={'move' + (i < ply ? ' played' : '') + (i === ply - 1 ? ' current' : '') + (m === line.blunder ? ' blunder' : '')}
              onClick={() => setPly(i + 1)}
            >
              {m}
            </button>
          </span>
        ))}
      </div>
    </div>
  )
}
