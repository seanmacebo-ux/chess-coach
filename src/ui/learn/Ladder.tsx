/**
 * The wall: every level in a section, where you are on it, and what is left.
 *
 * RECONSTRUCTED — see coach/rating.ts for why these files had to be rebuilt.
 *
 * A primary element of a section page rather than a footnote under the drills,
 * because it is the answer to "what have I done and what is left". State is
 * carried on a left edge so the whole ladder reads as one vertical scan rather
 * than fifteen separate boxes competing for attention.
 *
 * Everything at or below your level is shown, and so is everything above it,
 * marked. Hiding cleared material makes the ladder feel shorter than it is and
 * removes the thing you go back to when a weakness resurfaces; hiding what is
 * coming removes half of why a ladder works at all.
 */

import type { TierStatus } from '../../coach/profile'
import { puzzleThemes, type Tier } from '../../coach/tiers'

export interface LadderProps {
  tiers: Tier[]
  byId: Map<string, TierStatus>
  rating: number
  onTrain: (tier: Tier) => void
}

export function Ladder({ tiers, byId, rating, onTrain }: LadderProps) {
  const cleared = tiers.filter((t) => byId.get(t.id)?.cleared).length

  return (
    <div className="wall">
      <div className="wall-head">
        <span className="wall-title">The ladder</span>
        <span className="wall-count">
          {cleared} of {tiers.length} cleared
        </span>
      </div>

      {/*
        The rules, stated where the levels live. Sean asked "how do I move on"
        — which means every number below was showing without saying what makes
        it move. Three sentences, because there are exactly three mechanics:
        clearing (solving), unlocking (rating), and rating (games).
      */}
      <p className="wall-how small muted">
        Only your latest puzzles count, so an old bad run never holds you back. Harder levels unlock
        when your <b>rating</b> goes up, and that moves by playing games.
      </p>

      <div className="wall-rows">
        {tiers.map((t) => {
          const s = byId.get(t.id)
          const state = s?.cleared
            ? 'done'
            : s?.inBand
              ? 'now'
              : t.band[0] > rating
                ? 'later'
                : 'past'

          const playable = state !== 'later' && t.kind === 'puzzle' && puzzleThemes(t).length > 0
          const body = (
            <>
              <div className="wall-row-top">
                <span className="wall-name">{t.name}</span>
                <span className="wall-state">
                  {state === 'done'
                    ? 'cleared'
                    : state === 'now'
                      ? `${s?.recentCorrect ?? 0} of ${s?.need ?? t.clear.solved} right`
                      : state === 'later'
                        ? `unlocks at ${t.band[0]}`
                        : 'revisit any time'}
                </span>
              </div>
              <div className="wall-blurb">{t.blurb}</div>
              {state === 'now' && s && (
                <>
                  <div className="wall-prog">
                    <span className="wall-prog-fill" style={{ width: `${s.progress * 100}%` }} />
                  </div>
                  <div className="wall-foot">
                    <span>
                      {s.recentTotal < t.clear.solved
                        ? `${s.recentTotal} of ${t.clear.solved} puzzles done, ${s.need} must be right`
                        : `Out of your last ${t.clear.solved}`}
                    </span>
                    {playable && <span className="wall-go">Train ▸</span>}
                  </div>
                </>
              )}
            </>
          )
          return playable ? (
            <button key={t.id} className={`wall-row ${state}`} onClick={() => onTrain(t)}>
              {body}
            </button>
          ) : (
            <div key={t.id} className={`wall-row ${state}`}>
              {body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
