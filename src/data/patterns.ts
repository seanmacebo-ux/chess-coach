import { levelOf } from '../coach/levels'
import { db } from './db'

export interface PatternExample {
  /** Puzzle id, or a classic-* id for positions added by hand. */
  i: string
  /** Position with you to move. */
  f: string
  /** The line in UCI, you first, replies in between. */
  l: string[]
  /** How hard: the puzzle's own rating, or our estimate when nobody rated it. */
  r?: number
  /** The move that led here, so the board can show what just happened. */
  s?: string
  /** Set when only one move works: what that move saves. */
  e?: 'win' | 'draw'
  /** The game or book it came from. */
  g?: string
}

export async function loadPatterns(): Promise<Record<string, PatternExample[]>> {
  const [own, polgar] = (await Promise.all([import('../content/patterns.json'), import('../content/polgar.json')]))
    .map((m) => m.default as Record<string, PatternExample[]>) as [Record<string, PatternExample[]>, Record<string, PatternExample[]>]
  const all = { ...own }
  for (const [id, set] of Object.entries(polgar)) {
    all[id] = [...(all[id] ?? []), ...set].sort((a, b) => levelOf(a.r ?? 0) - levelOf(b.r ?? 0))
  }
  return all
}

const PREFIX = 'pattern:'

/** Example ids solved without help, by pattern. */
export async function solvedByPattern(): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>()
  const rows = await db.puzzleAttempts.where('puzzleId').startsWith(PREFIX).toArray()
  for (const row of rows) {
    if (!row.correct) continue
    const [pattern, example] = row.puzzleId.slice(PREFIX.length).split(':')
    if (!pattern || !example) continue
    const set = out.get(pattern) ?? new Set<string>()
    set.add(example)
    out.set(pattern, set)
  }
  return out
}

export async function recordPattern(opts: {
  patternId: string
  example: PatternExample
  motif: string
  misses: number
  helped: boolean
  ms: number
}): Promise<void> {
  const clean = opts.misses === 0 && !opts.helped
  await db.puzzleAttempts.add({
    puzzleId: `${PREFIX}${opts.patternId}:${opts.example.i}`,
    themes: opts.motif,
    rating: opts.example.r ?? 1000,
    correct: clean,
    ms: opts.ms,
    tierId: null,
    at: new Date().toISOString(),
    attempts: opts.misses + 1,
    hintUsed: opts.helped,
    points: clean ? 10 : 4,
  })
}
