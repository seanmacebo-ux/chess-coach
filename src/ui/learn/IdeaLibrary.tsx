import { useMemo, useState } from 'react'
import { buildSteps } from '../../coach/ideas'
import { IDEA_BOARDS } from '../../content/idea-boards'
import { LESSONS, type Lesson } from '../../content/lessons'
import { doneIdeas } from '../../data/ideas'
import { IdeaView } from '../IdeaView'
import { MiniBoard } from '../MiniBoard'

const boardFor = new Map(IDEA_BOARDS.map((b) => [b.id, b]))

export function IdeaLibrary({ rating }: { rating: number }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const done = useMemo(() => doneIdeas(), [openId])

  const lesson = LESSONS.find((l) => l.id === openId)
  const idea = openId ? boardFor.get(openId) : undefined
  if (lesson && idea) return <IdeaView key={lesson.id} lesson={lesson} idea={idea} onExit={() => setOpenId(null)} />

  const groups: { name: string; lessons: Lesson[] }[] = [
    { name: 'For you now', lessons: LESSONS.filter((l) => rating >= l.band[0] && rating <= l.band[1]) },
    { name: 'Further on', lessons: LESSONS.filter((l) => rating < l.band[0]) },
    { name: 'The basics', lessons: LESSONS.filter((l) => rating > l.band[1]) },
  ]

  return (
    <div className="stack">
      {groups.filter((g) => g.lessons.length > 0).map((g) => (
        <div key={g.name} className="slot">
          <div className="slot-label">{g.name}</div>
          <div className="rows">
            {g.lessons.map((l) => (
              <button key={l.id} className="idea-row" onClick={() => setOpenId(l.id)}>
                <IdeaPicture id={l.id} />
                <span className="pick-text">
                  <span className="row-title">{l.title}</span>
                  <span className="row-sub">{l.hook}</span>
                  {done.has(l.id) && <span className="idea-row-done">✓ Done</span>}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The first step of the idea that has something drawn on it. */
export function IdeaPicture({ id }: { id: string }) {
  const picture = useMemo(() => {
    const idea = boardFor.get(id)
    if (!idea) return null
    const steps = buildSteps(idea)
    const step = steps[idea.cover ?? steps.findIndex((s) => s.marks.length > 0)] ?? steps[0]!
    return { fen: step.frames[step.frames.length - 1]!.fen, marks: step.marks, flipped: idea.side === 'black' }
  }, [id])
  return picture && <MiniBoard {...picture} />
}
