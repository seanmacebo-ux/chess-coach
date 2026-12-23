/**
 * Prove the sets climb and nobody gets stuck: every set runs easy to hard, a
 * player who finds everything reaches the top fast, one who misses everything is
 * never pushed up, and anyone who keeps going finishes the set.
 *
 * Usage: npm run verify:levels
 */

import own from '../src/content/patterns.json'
import polgar from '../src/content/polgar.json'
import { LEVEL_NAMES, levelOf, levelsIn, nextAt, startAt, TO_PASS } from '../src/coach/levels'
import type { PatternExample } from '../src/data/patterns'

/** Built from one trick each, so they cannot cover every level. */
const ONE_TRICK = new Set(['eg-rook-trick', 'eg-reti', 'eg-king-fork', 'eg-underpromote'])

const all: Record<string, PatternExample[]> = { ...(own as Record<string, PatternExample[]>) }
for (const [id, set] of Object.entries(polgar as Record<string, PatternExample[]>)) all[id] = [...(all[id] ?? []), ...set].sort((a, b) => levelOf(a.r!) - levelOf(b.r!))

const bad: string[] = []
/** Play a set, `finds(level)` saying whether each try is clean. Returns the tries in order. */
function play(set: PatternExample[], finds: (level: number) => boolean, max: number): { index: number; clean: boolean; move: string }[] {
  const solved = new Set<string>()
  const log: { index: number; clean: boolean; move: string }[] = []
  let index = startAt(set, solved), misses = 0, move = 'on'
  for (let n = 0; n < max; n++) {
    const guided = n === 0
    const clean = !guided && finds(levelOf(set[index]!.r!))
    if (clean) solved.add(set[index]!.i)
    if (!guided) misses = clean ? 0 : misses + 1
    log.push({ index, clean, move })
    const next = nextAt(set, index, guided ? new Set([...solved, set[index]!.i]) : solved, misses)
    if (!next) return log
    if (next.move === 'down') misses = 0
    ;({ index, move } = next)
  }
  return log
}

let seed = 7
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

for (const [id, set] of Object.entries(all)) {
  const levels = levelsIn(set)
  if (set.some((x) => !x.r)) bad.push(`${id}: a position has no rating`)
  if (levels.flatMap((l) => l.at).some((at, i) => at !== i)) bad.push(`${id}: levels are not in order`)
  if (!ONE_TRICK.has(id) && levels.length < 3) bad.push(`${id}: only ${levels.map((l) => LEVEL_NAMES[l.level]).join(', ')}`)

  const strong = play(set, () => true, 200)
  if (new Set(strong.map((s) => s.index)).size !== set.length) bad.push(`${id}: a perfect player never sees every position`)
  const top = strong.findIndex((s) => levelOf(set[s.index]!.r!) === levels.at(-1)!.level)
  if (top > 1 + (levels.length - 1) * TO_PASS) bad.push(`${id}: a perfect player needs ${top} positions to reach the top`)

  const weak = play(set, () => false, 80)
  if (weak.some((s) => s.move === 'up' && levels[0]!.at.length > 1)) bad.push(`${id}: missing everything still moves you up`)

  for (let k = 0; k < 20; k++) {
    const skill = [0.9, 0.7, 0.45, 0.25]
    const mixed = play(set, (level) => random() < skill[level]!, 3000)
    if (mixed.length === 3000) bad.push(`${id}: a normal player got stuck`)
    if (mixed.some((s, i) => i > 0 && s.index === mixed[i - 1]!.index && mixed[i - 1]!.clean)) bad.push(`${id}: a solved position came straight back`)
  }
}
for (const b of new Set(bad)) console.log('  FAIL ' + b)
const n = Object.values(all).flat()
console.log(`${Object.keys(all).length} sets, ${n.length} positions: ${LEVEL_NAMES.map((name, i) => `${n.filter((x) => levelOf(x.r!) === i).length} ${name.toLowerCase()}`).join(', ')}`)
console.log(bad.length ? `✗ ${new Set(bad).size} problems` : '✓ every set climbs and nobody gets stuck')
process.exit(bad.length ? 1 : 0)
