/**
 * One idea, shown on the board a step at a time, then tried by hand.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import type { Key } from 'chessground/types'
import { Board } from './Board'
import { buildSteps, isAnswer, parseMarks, playOut, toShapes, tryFen, turnOf, type Frame } from '../coach/ideas'
import type { IdeaBoard } from '../content/idea-boards'
import type { Lesson } from '../content/lessons'
import { markIdeaDone } from '../data/ideas'

const MOVE_MS = 900
const WRONG_MS = 900
const NONE = new Map<Key, Key[]>()

export function IdeaView({ lesson, idea, onExit }: { lesson: Lesson; idea: IdeaBoard; onExit: () => void }) {
  const steps = useMemo(() => buildSteps(idea), [idea])
  const total = steps.length + idea.tries.length
  /** 0..steps-1 are shown, then the tries, then the summary. */
  const [at, setAt] = useState(0)
  const [solved, setSolved] = useState<Set<number>>(new Set())

  useEffect(() => {
    if (at === total) markIdeaDone(idea.id)
  }, [at, total, idea.id])

  const step = steps[at]
  const attempt = idea.tries[at - steps.length]

  return (
    <div className="trainer-screen">
      <div className="view-head">
        <button className="back" onClick={onExit} aria-label="Back">
          ‹
        </button>
        <div>
          <h2 className="view-title">{lesson.title}</h2>
          <div className="view-sub">
            {step ? 'Watch' : attempt ? 'Your turn' : 'Done'}
          </div>
        </div>
      </div>

      {step && (
        <Shown
          key={at}
          frames={step.frames}
          say={step.say}
          shapes={step.shapes}
          side={idea.side ?? 'white'}
        />
      )}
      {attempt && (
        <Try
          key={at}
          attempt={attempt}
          onSolved={() => setSolved((s) => new Set(s).add(at))}
        />
      )}
      {at === total && (
        <div className="coach walk done">
          <div className="coach-role">In your next game</div>
          <div className="coach-text">{lesson.practice}</div>
        </div>
      )}
      {at === total && (
        <details className="why">
          <summary>Read more</summary>
          <div className="idea-body">
            <p>{lesson.body}</p>
            <p className="source">{lesson.source}</p>
          </div>
        </details>
      )}

      <div className="walk-bar">
        <button className="chip" onClick={() => setAt(at - 1)} disabled={at === 0} aria-label="Back one step">
          ‹
        </button>
        {at === total ? (
          <button className="chip solid walk-next" onClick={onExit}>
            Finish
          </button>
        ) : attempt && !solved.has(at) ? (
          <button className="chip walk-next" onClick={() => setAt(at + 1)}>
            Skip
          </button>
        ) : (
          <button className="chip solid walk-next" onClick={() => setAt(at + 1)}>
            {at === steps.length - 1 ? 'Now you try ▸' : 'Next ▸'}
          </button>
        )}
      </div>

      <div className="pdots" aria-label={`Step ${Math.min(at + 1, total)} of ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <button
            key={i}
            className={'pdot' + (i === at ? ' on' : '') + (i < at || solved.has(i) ? ' done' : '')}
            onClick={() => setAt(i)}
            aria-label={`Step ${i + 1}`}
          />
        ))}
      </div>
    </div>
  )
}

/** Plays frames one after another and says when the last one is up. */
function useFrames(frames: Frame[]): [Frame, boolean] {
  const [n, setN] = useState(0)
  useEffect(() => setN(0), [frames])
  useEffect(() => {
    if (n >= frames.length - 1) return
    const timer = window.setTimeout(() => setN(n + 1), MOVE_MS)
    return () => window.clearTimeout(timer)
  }, [n, frames])
  const i = Math.min(n, frames.length - 1)
  return [frames[i]!, i === frames.length - 1]
}

function Shown({ frames, say, shapes, side }: {
  frames: Frame[]
  say: string
  shapes: ReturnType<typeof toShapes>
  side: 'white' | 'black'
}) {
  const [frame, settled] = useFrames(frames)
  return (
    <>
      <Board
        fen={frame.fen}
        orientation={side}
        dests={NONE}
        turn={turnOf(frame.fen) === 'w' ? 'white' : 'black'}
        playable={null}
        lastMove={frame.lastMove}
        check={new Chess(frame.fen).isCheck()}
        shapes={settled ? shapes : []}
        onMove={() => {}}
      />
      <div className="coach walk idea-say">
        <div className="coach-text">{say}</div>
      </div>
    </>
  )
}

function Try({ attempt, onSolved }: { attempt: IdeaBoard['tries'][number]; onSolved: () => void }) {
  const start = useMemo(() => tryFen(attempt), [attempt])
  const side = turnOf(start) === 'w' ? 'white' : 'black'
  const [frames, setFrames] = useState<Frame[]>([{ fen: start }])
  const [frame, settled] = useFrames(frames)
  const [phase, setPhase] = useState<'ask' | 'wrong' | 'done'>('ask')
  const [misses, setMisses] = useState(0)
  const [wrong, setWrong] = useState<{ fen: string; square: string; stalemate: boolean } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const solve = (next: Frame[]) => {
    setFrames(next)
    setPhase('done')
    onSolved()
  }
  const miss = (fen: string, square: string, stalemate = false) => {
    setMisses((n) => n + 1)
    setWrong({ fen, square, stalemate })
    setPhase('wrong')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPhase('ask'), stalemate ? WRONG_MS * 2 : WRONG_MS)
  }

  const dests = useMemo(() => {
    if (phase !== 'ask' || attempt.tap) return NONE
    const map = new Map<Key, Key[]>()
    for (const m of new Chess(start).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [phase, attempt, start])

  const onMove = (from: Key, to: Key) => {
    const board = new Chess(start)
    const m = board.move({ from: from as Square, to: to as Square, promotion: 'q' })
    if (!isAnswer(attempt, m.san)) {
      miss(board.fen(), to, board.isStalemate())
      return
    }
    const played: Frame = { fen: board.fen(), san: m.san, lastMove: [from, to] }
    solve([played, ...playOut(board.fen(), attempt.then).slice(1)])
  }

  const onTap = (square: string) => {
    if (phase !== 'ask') return
    if (attempt.tap!.includes(square)) solve([{ fen: start }])
    else miss(start, square)
  }

  const shown = phase === 'wrong' && wrong ? wrong.fen : frame.fen
  const shapes =
    phase === 'done' && settled
      ? toShapes(parseMarks(attempt.marks))
      : phase === 'wrong' && wrong
        ? toShapes(parseMarks(`r:${wrong.square}`))
        : []

  return (
    <>
      <div className={attempt.tap ? 'tap-board' : undefined}>
        <Board
          fen={shown}
          orientation={side}
          dests={dests}
          turn={turnOf(shown) === 'w' ? 'white' : 'black'}
          playable={phase === 'ask' && !attempt.tap ? side : null}
          lastMove={phase === 'done' ? frame.lastMove : undefined}
          check={new Chess(shown).isCheck()}
          shapes={shapes}
          onMove={onMove}
        />
        {attempt.tap && <TapLayer flipped={side === 'black'} onTap={onTap} />}
      </div>
      <div className={'coach walk idea-say' + (phase === 'done' ? ' done' : phase === 'wrong' ? ' wrong' : '')}>
        <div className="coach-text">
          {phase === 'done'
            ? attempt.yes
            : phase === 'wrong'
              ? wrong?.stalemate
                ? 'Stalemate. He has no move and is not in check. Draw.'
                : 'Not that one.'
              : attempt.ask}
        </div>
        {phase === 'ask' && misses > 0 && <div className="coach-hint">{attempt.hint}</div>}
      </div>
    </>
  )
}

/** A see-through sheet over the squares, so an empty square can be an answer. */
function TapLayer({ flipped, onTap }: { flipped: boolean; onTap: (square: string) => void }) {
  const click = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const cell = (v: number, size: number) => Math.min(7, Math.max(0, Math.floor((v / size) * 8)))
    const x = cell(e.clientX - box.left, box.width)
    const y = cell(e.clientY - box.top, box.height)
    onTap(flipped ? `${'hgfedcba'[x]}${y + 1}` : `${'abcdefgh'[x]}${8 - y}`)
  }
  return <div className="tap-layer" role="button" aria-label="Tap a square" onClick={click} />
}
