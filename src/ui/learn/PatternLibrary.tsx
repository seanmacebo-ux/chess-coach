import { useEffect, useMemo, useState } from 'react'
import { GROUPS, PATTERNS, type PatternGroup } from '../../content/patterns'
import { loadPatterns, solvedByPattern, type PatternExample } from '../../data/patterns'
import { LEVEL_NAMES, levelsIn, passed } from '../../coach/levels'
import { pictureOf, type Picture } from '../../coach/picture'
import { MiniBoard } from '../MiniBoard'
import { PatternView } from '../PatternView'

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

  // The first position of a set shows you its move anyway, so its picture spoils nothing.
  const pictures = useMemo(() => {
    const out: Record<string, Picture> = {}
    for (const p of PATTERNS) {
      const first = examples[p.id]?.[0]
      if (first && (!groups || groups.includes(p.group))) out[p.id] = pictureOf(p.id, first)
    }
    return out
    // The groups are fixed for as long as this screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examples])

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
              const set = examples[p.id] ?? []
              const total = set.length
              const found = solved.get(p.id) ?? new Set<string>()
              const done = set.filter((e) => found.has(e.i)).length
              const at = levelsIn(set).find((l) => !passed(set, l.at, found))
              const picture = pictures[p.id]
              return (
                <button key={p.id} className="op-card" onClick={() => setOpenId(p.id)}>
                  {picture && <MiniBoard {...picture} />}
                  <span className="op-name">{p.name}</span>
                  <span className="op-meta">{p.idea}</span>
                  <span className="op-meta">
                    {done > 0 ? `${done} of ${total} · ${at ? LEVEL_NAMES[at.level] : 'all levels passed'}` : `${total} positions`}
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
