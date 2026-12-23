/**
 * One tactic, over and over, on real positions.
 *
 * The first position draws the move for you. After that you find it, and the
 * board points at why it works once you have played it. Sets run easy to hard:
 * three clean finds moves you up, two misses in a row brings you back down.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import type { Key } from 'chessground/types'
import { Board } from './Board'
import { uciArrow } from './arrows'
import { PointerTags, usePointers } from './PointerTags'
import { pointersFor, type Pointer } from '../coach/pointers'
import { matePointers } from '../coach/mates'
import { LEVEL_NAMES, levelsIn, nextAt, passed, startAt } from '../coach/levels'
import type { Pattern } from '../content/patterns'
import { recordPattern, type PatternExample } from '../data/patterns'

const REPLY_MS = 1100
const WRONG_MS = 700

type Phase = 'yours' | 'theirs' | 'wrong' | 'done'

const moveOf = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

export function PatternView({
  pattern,
  examples,
  solved,
  onExit,
}: {
  pattern: Pattern
  examples: PatternExample[]
  solved: Set<string>
  onExit: () => void
}) {
  const [index, setIndex] = useState(() => startAt(examples, solved))
  const example = examples[index]!
  const guided = index === 0 && solved.size === 0

  const board = useRef(new Chess(example.f))
  const [fen, setFen] = useState(example.f)
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<Phase>('yours')
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>()
  const [pointers, setPointers] = useState<Pointer[]>([])
  const [played, setPlayed] = useState<string | null>(null)
  const [misses, setMisses] = useState(0)
  const [help, setHelp] = useState(false)
  const [cleanHere, setCleanHere] = useState<ReadonlySet<string>>(new Set())
  const [triedHere, setTriedHere] = useState<ReadonlySet<string>>(new Set())
  const [missRun, setMissRun] = useState(0)
  const tookOn = useRef<string | undefined>(undefined)
  const timer = useRef<number | undefined>(undefined)
  const started = useRef(Date.now())
  const screen = useRef<HTMLDivElement>(null)
  // Start each position at the top, or the board slides when the text below it shrinks.
  useEffect(() => {
    screen.current?.scrollTo(0, 0)
  }, [index])

  const side = example.f.split(' ')[1] === 'w' ? 'white' : 'black'

  const reset = useCallback(() => {
    window.clearTimeout(timer.current)
    board.current = new Chess(example.f)
    setFen(example.f)
    setStep(0)
    setPhase('yours')
    setLastMove(example.s ? [example.s.slice(0, 2) as Key, example.s.slice(2, 4) as Key] : undefined)
    setPointers([])
    setPlayed(null)
    setMisses(0)
    setHelp(false)
    tookOn.current = undefined
    started.current = Date.now()
  }, [example])

  useEffect(() => {
    reset()
    return () => window.clearTimeout(timer.current)
  }, [reset])

  const play = useCallback((uci: string) => {
    const before = board.current.fen()
    const m = board.current.move(moveOf(uci))
    const read = pointersFor(before, m.san, { tookOn: tookOn.current })
    tookOn.current = m.captured ? m.to : undefined
    setFen(board.current.fen())
    setLastMove([m.from as Key, m.to as Key])
    const mate = matePointers(board.current.fen())
    setPointers(mate.length > 0 ? mate : (read?.pointers ?? []))
    setPlayed(m.san)
  }, [])

  const showMove = guided || help || misses >= 2
  const { shapes, only, toggle } = usePointers(pointers, `${example.i}:${step}:${phase}`)
  const allShapes = useMemo(
    () => (phase === 'yours' && showMove ? [...shapes, ...uciArrow(example.l[step] ?? '')] : phase === 'yours' && step === 0 ? [] : shapes),
    [phase, showMove, shapes, example, step],
  )

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    if (phase !== 'yours') return map
    for (const m of new Chess(fen).moves({ verbose: true })) {
      map.set(m.from as Key, [...(map.get(m.from as Key) ?? []), m.to as Key])
    }
    return map
  }, [fen, phase])

  const finish = useCallback(() => {
    setPhase('done')
    // The first one is a demonstration, so it counts neither way.
    if (!guided) {
      const clean = misses === 0 && !help
      ;(clean ? setCleanHere : setTriedHere)((s) => new Set(s).add(example.i))
      setMissRun((n) => (clean ? 0 : n + 1))
      void recordPattern({
        patternId: pattern.id, example, motif: pattern.motif, misses, helped: help,
        ms: Date.now() - started.current,
      })
    }
  }, [example, guided, help, misses, pattern])

  const onMove = (from: Key, to: Key) => {
    const want = example.l[step]
    if (phase !== 'yours' || !want) return
    const right = want.slice(0, 4) === `${from}${to}`
    const probe = new Chess(board.current.fen())
    probe.move({ from: from as Square, to: to as Square, promotion: want[4] ?? 'q' })
    // Any mate is a correct answer when the line ends in mate.
    const otherMate = !right && probe.isCheckmate()

    if (!right && !otherMate) {
      setMisses((n) => n + 1)
      setPhase('wrong')
      setFen(probe.fen())
      setLastMove([from, to])
      timer.current = window.setTimeout(() => {
        setFen(board.current.fen())
        setLastMove(undefined)
        setPhase('yours')
      }, WRONG_MS)
      return
    }

    play(right ? want : `${from}${to}${want[4] ?? ''}`)
    const reply = example.l[step + 1]
    if (otherMate || !reply) {
      finish()
      return
    }
    setPhase('theirs')
    timer.current = window.setTimeout(() => {
      play(reply)
      setStep(step + 2)
      setPhase('yours')
    }, REPLY_MS)
  }

  const yourMoves = Math.ceil(example.l.length / 2)
  const found = useMemo(() => new Set([...solved, ...cleanHere]), [solved, cleanHere])
  const levels = useMemo(() => levelsIn(examples), [examples])
  const here = levels.find((l) => l.at.includes(index))!
  const next = nextAt(examples, index, guided ? new Set([...found, example.i]) : found, missRun)
  const go = (to: number, move?: 'up' | 'down' | 'on') => {
    if (move === 'down') setMissRun(0)
    if (to === index) reset()
    else setIndex(to)
  }
  const nextLevel = next && levels.find((l) => l.at.includes(next.index))!.level
  const board_ = new Chess(fen)

  return (
    <div className="trainer-screen" ref={screen}>
      <div className="view-head">
        <button className="back" onClick={onExit} aria-label="Back">
          ‹
        </button>
        <div>
          <h2 className="view-title">{pattern.name}</h2>
          <div className="view-sub">{pattern.idea}</div>
        </div>
      </div>

      <Board
        fen={fen}
        orientation={side}
        dests={dests}
        turn={board_.turn() === 'w' ? 'white' : 'black'}
        playable={phase === 'yours' ? side : null}
        lastMove={lastMove}
        check={board_.isCheck()}
        shapes={allShapes}
        onMove={onMove}
      />

      {example.g && <div className="pos-source">From {example.g}</div>}

      <div className={'coach walk' + (phase === 'wrong' ? ' wrong' : phase === 'done' ? ' done' : '') + (board_.isCheckmate() ? ' mate-why' : '')}>
        <div className="coach-role">
          {phase === 'done'
            ? `${played} · ${example.e === 'win' ? 'only this wins' : example.e === 'draw' ? 'only this saves it' : board_.isCheckmate() ? 'why it is mate' : 'that’s the pattern'}`
            : phase === 'wrong'
              ? 'Not that one'
              : phase === 'theirs'
                ? `${played} · they answer…`
                : step === 0
                  ? `${side === 'white' ? 'White' : 'Black'} to play · ${yourMoves} ${yourMoves === 1 ? 'move' : 'moves'}`
                  : `They played ${played} · finish it`}
        </div>
        {phase === 'wrong' || (phase === 'yours' && step === 0) ? (
          <div className="coach-text">
            <b>Look for:</b> {pattern.look}
          </div>
        ) : (
          <PointerTags pointers={pointers} only={only} onToggle={toggle} />
        )}
        {phase === 'yours' && !showMove && (
          <div className="coach-actions">
            <button className="chip" onClick={() => setHelp(true)}>
              Show me
            </button>
          </div>
        )}
      </div>

      <div className="walk-bar">
        <button className="chip" onClick={reset} disabled={phase === 'yours' && step === 0}>
          Again
        </button>
        {phase === 'done' && next ? (
          <button className="chip solid walk-next" onClick={() => go(next.index, next.move)}>
            {guided ? 'Now you find one ▸' : next.move === 'up' ? `Level up: ${LEVEL_NAMES[nextLevel!]} ▸` : next.move === 'down' ? 'Try an easier one ▸' : 'Next ▸'}
          </button>
        ) : phase === 'done' ? (
          <button className="chip solid walk-next" onClick={onExit}>
            Set finished ▸
          </button>
        ) : (
          <button className="chip walk-next" onClick={() => go(here.at.find((i) => i > index) ?? levels.find((l) => l.level > here.level)?.at[0] ?? 0)}>
            Skip
          </button>
        )}
      </div>

      {levels.length > 1 && (
        <div className="level-tabs" role="tablist" aria-label="Level">
          {levels.map((l) => (
            <button
              key={l.level}
              role="tab"
              aria-selected={l === here}
              className={'level-tab' + (passed(examples, l.at, found) ? ' passed' : '')}
              onClick={() => go(l.at.find((i) => !found.has(examples[i]!.i)) ?? l.at[0]!)}
            >
              {LEVEL_NAMES[l.level]}
            </button>
          ))}
        </div>
      )}
      <div className="pdots" aria-label={`Position ${here.at.indexOf(index) + 1} of ${here.at.length}`}>
        {here.at.map((i, n) => {
          const id = examples[i]!.i
          return (
            <button
              key={id}
              className={'pdot' + (i === index ? ' on' : '') + (found.has(id) ? ' done' : triedHere.has(id) ? ' tried' : '')}
              onClick={() => go(i)}
              aria-label={`Position ${n + 1}`}
            />
          )
        })}
      </div>
    </div>
  )
}
