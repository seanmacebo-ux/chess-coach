import { useEffect, useState } from 'react'
import { GROUPS, PATTERNS, type PatternGroup } from '../../content/patterns'
import { loadPatterns, solvedByPattern, type PatternExample } from '../../data/patterns'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import { matePointers } from '../../coach/mates'
import type { Mark } from '../../coach/ideas'
import { MiniBoard } from '../MiniBoard'
import { PatternView } from '../PatternView'

/** Groups whose cards carry a picture. */
const PICTURED: PatternGroup[] = ['shape', 'only-move']

export function PatternLibrary({ groups }: { groups?: PatternGroup[] }) {
  const [examples, setExamples] = useState<Record<string, PatternExample[]>>({})
  const [solved, setSolved] = useState<Map<string, Set<string>>>(new Map())
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void loadPatterns().then((p) => !cancelled && setExamples(p))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void solvedByPattern().then((s) => !cancelled && setSolved(s))
    return () => {
      cancelled = true
    }
  }, [openId])

  const open = PATTERNS.find((p) => p.id === openId)
  const set = open ? examples[open.id] : undefined
  if (open && set && set.length > 0) {
    return (
      <PatternView
        key={open.id}
        pattern={open}
        examples={set}
        solved={solved.get(open.id) ?? new Set()}
        onExit={() => setOpenId(null)}
      />
    )
  }

  return (
    <>
      {GROUPS.filter((g) => !groups || groups.includes(g.id)).map((g) => (
        <div key={g.id} className="slot">
          <div className="slot-label">
            {g.name} <span className="muted">· {g.blurb}</span>
          </div>
          <div className="op-grid">
            {PATTERNS.filter((p) => p.group === g.id).map((p) => {
              const total = examples[p.id]?.length ?? 0
              const done = Math.min(solved.get(p.id)?.size ?? 0, total)
              return (
                <button key={p.id} className="op-card" onClick={() => setOpenId(p.id)}>
                  {PICTURED.includes(g.id) && examples[p.id]?.[0] && <Picture example={examples[p.id]![0]!} />}
                  <span className="op-name">{p.name}</span>
                  <span className="op-meta">{p.idea}</span>
                  <span className="op-meta">
                    {done > 0 ? `${done} of ${total} found` : `${total} ${total === 1 ? 'position' : 'positions'}`}
                  </span>
                  {total > 0 && (
                    <span className="op-bar" aria-hidden="true">
                      <i className="op-bar-known" style={{ flexGrow: done }} />
                      <i className="op-bar-rest" style={{ flexGrow: total - done }} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </>
  )
}

/** The finished mate with its arrows, or an endgame with its one move. It is the
 *  first position of the set, which shows you the answer anyway. */
function Picture({ example }: { example: PatternExample }) {
  const board = new Chess(example.f)
  const [first] = example.l
  if (example.e && first) {
    const marks: Mark[] = [{ brush: 'green', from: first.slice(0, 2) as Square, to: first.slice(2, 4) as Square, imagined: false }]
    return <MiniBoard fen={example.f} marks={marks} flipped={board.turn() === 'b'} />
  }
  const flipped = board.turn() === 'b'
  for (const u of example.l) board.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  const marks = matePointers(board.fen()).flatMap((p) => p.shapes).map((s): Mark => ({
    brush: s.brush as Mark['brush'],
    from: s.orig as Square,
    ...(s.dest ? { to: s.dest as Square } : {}),
    imagined: false,
  }))
  return <MiniBoard fen={board.fen()} marks={marks} flipped={flipped} />
}
