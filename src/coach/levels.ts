/** Easy to hard inside one set, and when to move you up or back down. */

/** Ratings where each level starts. */
export const LEVEL_FROM = [0, 780, 1050, 1400] as const
export const LEVEL_NAMES = ['Easy', 'Medium', 'Hard', 'Very hard'] as const
/** This many found without help and the next level opens. */
export const TO_PASS = 3

export const levelOf = (rating: number): number => LEVEL_FROM.reduce<number>((n, from, i) => (rating >= from ? i : n), 0)

export interface Graded { i: string; r?: number }
const level = (e: Graded) => levelOf(e.r ?? 0)

/** The levels this set really has, easiest first, as positions in the set. */
export function levelsIn(set: Graded[]): { level: number; at: number[] }[] {
  return LEVEL_NAMES.map((_, n) => ({ level: n, at: set.flatMap((e, i) => (level(e) === n ? [i] : [])) })).filter((l) => l.at.length > 0)
}

export function passed(set: Graded[], at: number[], solved: ReadonlySet<string>): boolean {
  return at.filter((i) => solved.has(set[i]!.i)).length >= Math.min(TO_PASS, at.length)
}

/** Where to start: the first level not passed yet, or whatever is left over. */
export function startAt(set: Graded[], solved: ReadonlySet<string>): number {
  if (solved.size === 0) return 0
  const open = levelsIn(set).find((l) => !passed(set, l.at, solved))
  const from = open?.at ?? set.map((_, i) => i)
  return from.find((i) => !solved.has(set[i]!.i)) ?? 0
}

/**
 * What comes after `index`. Three clean finds moves you up. Two misses in a row
 * drops you to something easier if there is anything easier left. Null when
 * every position has been found.
 */
export function nextAt(set: Graded[], index: number, solved: ReadonlySet<string>, missesInARow: number): { index: number; move: 'up' | 'down' | 'on' } | null {
  const levels = levelsIn(set)
  const here = levels.findIndex((l) => l.at.includes(index))
  const left = (at: number[]) => at.filter((i) => i !== index && !solved.has(set[i]!.i))
  const after = (at: number[]) => at.find((i) => i > index) ?? at[0]
  if (missesInARow >= 2) {
    for (let n = here - 1; n >= 0; n--) {
      const easier = left(levels[n]!.at)
      if (easier.length > 0) return { index: easier[easier.length - 1]!, move: 'down' }
    }
  }
  if (!passed(set, levels[here]!.at, solved)) {
    const more = after(left(levels[here]!.at))
    if (more !== undefined) return { index: more, move: 'on' }
  }
  const up = levels.find((l, n) => n > here && !passed(set, l.at, solved) && left(l.at).length > 0)
  if (up) return { index: left(up.at)[0]!, move: 'up' }
  const rest = after(left(set.map((_, i) => i)))
  if (rest !== undefined) return { index: rest, move: 'on' }
  return solved.has(set[index]!.i) ? null : { index, move: 'on' }
}
