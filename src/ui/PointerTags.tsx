import { useEffect, useState } from 'react'
import type { DrawShape } from 'chessground/draw'
import type { Pointer } from '../coach/pointers'

/** Tap a tag to see only its arrows; tap again for all of them. */
export function usePointers(pointers: Pointer[], key: string) {
  const [only, setOnly] = useState<number | null>(null)
  useEffect(() => setOnly(null), [key])
  const shown = only === null ? pointers : pointers.filter((_, i) => i === only)
  const shapes: DrawShape[] = shown.flatMap((p) => p.shapes)
  return { shapes, only, toggle: (i: number) => setOnly(only === i ? null : i) }
}

export function PointerTags({
  pointers,
  only,
  onToggle,
}: {
  pointers: Pointer[]
  only: number | null
  onToggle: (i: number) => void
}) {
  if (pointers.length === 0) return null
  return (
    <div className="ptags">
      {pointers.map((p, i) => (
        <button
          key={`${p.kind}-${i}`}
          className={`ptag ptag-${p.tone}` + (only !== null && only !== i ? ' dim' : '')}
          onClick={() => onToggle(i)}
          aria-pressed={only === i}
        >
          {p.text}
        </button>
      ))}
    </div>
  )
}

/** Long notes get their first sentence on screen; the board carries the rest. */
export function firstSentence(text: string): string {
  const m = /^.*?[.!?](?=\s+[A-Z.]|$)/.exec(text)
  return m ? m[0] : text
}
