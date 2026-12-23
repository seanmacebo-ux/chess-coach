import { useEffect, useState } from 'react'
import { GROUPS, PATTERNS, type PatternGroup } from '../../content/patterns'
import { loadPatterns, solvedByPattern, type PatternExample } from '../../data/patterns'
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
