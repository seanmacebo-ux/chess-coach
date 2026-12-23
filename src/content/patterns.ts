/**
 * Tactics by pattern: one idea, one thing to look for, then real positions.
 *
 * Examples live in patterns.json, picked from the puzzle corpus by
 * scripts/build-patterns.ts, which only accepts a position when the pattern can
 * be detected on the board.
 */

export type PatternGroup = 'material' | 'endgame' | 'mate' | 'force' | 'defence'

export interface Pattern {
  id: string
  name: string
  group: PatternGroup
  /** What happens, in one short sentence. */
  idea: string
  /** The sign to look for in your own games. */
  look: string
  /** The Lichess motif it counts towards in your stats. */
  motif: string
}

export const GROUPS: { id: PatternGroup; name: string; blurb: string }[] = [
  { id: 'material', name: 'Win material', blurb: 'One move, two problems.' },
  { id: 'endgame', name: 'Endgame tactics', blurb: 'Few pieces left, tricks everywhere.' },
  { id: 'force', name: 'Give to get', blurb: 'Spend something, get more back.' },
  { id: 'mate', name: 'Checkmates', blurb: 'Learn the shape, stop calculating.' },
  { id: 'defence', name: 'Quiet and defence', blurb: 'No check, no capture, still wins.' },
]

export const PATTERNS: Pattern[] = [
  /* ---- win material ---- */
  { id: 'knight-fork', group: 'material', name: 'Knight fork', idea: 'The knight hits two pieces and only one can move.', look: 'Two of their pieces on the same colour squares.', motif: 'fork' },
  { id: 'queen-fork', group: 'material', name: 'Queen fork', idea: 'Check with the queen and pick up a loose piece.', look: 'Anything unguarded plus an open king.', motif: 'fork' },
  { id: 'pawn-fork', group: 'material', name: 'Pawn fork', idea: 'A pawn attacks two pieces worth more than it.', look: 'Two pieces side by side, one file between them.', motif: 'fork' },
  { id: 'other-fork', group: 'material', name: 'Rook and bishop forks', idea: 'Rooks and bishops can hit two things too.', look: 'Two targets on one line, or on crossing lines.', motif: 'fork' },
  { id: 'pin', group: 'material', name: 'Pin', idea: 'The piece in front cannot move, so attack it again.', look: 'A piece standing in front of its king or queen.', motif: 'pin' },
  { id: 'skewer', group: 'material', name: 'Skewer', idea: 'The big piece must move, and the one behind falls.', look: 'King and rook, or king and queen, on one line.', motif: 'skewer' },
  { id: 'discovered', group: 'material', name: 'Discovered attack', idea: 'Move one piece and the one behind it attacks.', look: 'Your own piece blocking your own bishop, rook or queen.', motif: 'discoveredAttack' },
  { id: 'double-check', group: 'material', name: 'Double check', idea: 'Two checks at once. Only the king can move.', look: 'A discovered check where the moving piece checks too.', motif: 'doubleCheck' },
  { id: 'hanging', group: 'material', name: 'Free piece', idea: 'Nobody guards it. Take it.', look: 'After every move, scan for pieces with no defender.', motif: 'hangingPiece' },
  { id: 'trapped', group: 'material', name: 'Trapped piece', idea: 'It has no safe square left, so go and get it.', look: 'A piece deep in your half with few squares.', motif: 'trappedPiece' },
  { id: 'remove-guard', group: 'material', name: 'Remove the guard', idea: 'Take the defender, then take what it was defending.', look: 'One piece doing all the guarding.', motif: 'capturingDefender' },
  { id: 'xray', group: 'material', name: 'X-ray', idea: 'You attack or defend straight through a piece.', look: 'Your rooks or queen lined up behind an enemy piece.', motif: 'xRayAttack' },

  /* ---- endgame tactics ---- */
  { id: 'eg-skewer', group: 'endgame', name: 'Rook skewer', idea: 'Check from the side. The king steps off and the rook drops.', look: 'Their king and rook on the same row or file.', motif: 'rookEndgame' },
  { id: 'eg-rook-trick', group: 'endgame', name: 'The h8 trick', idea: 'Let them take your pawn, then skewer them on the seventh.', look: 'Your rook stuck in front of your own pawn on the seventh.', motif: 'rookEndgame' },
  { id: 'eg-knight-fork', group: 'endgame', name: 'Knight fork, endgame', idea: 'With few pieces left, one fork wins the game.', look: 'King and any piece a knight jump apart.', motif: 'knightEndgame' },
  { id: 'eg-king-fork', group: 'endgame', name: 'King fork', idea: 'Your king attacks two things at once. It is a fighter now.', look: 'Two loose pieces or pawns near your king.', motif: 'pawnEndgame' },
  { id: 'eg-pin', group: 'endgame', name: 'Endgame pin', idea: 'A pinned defender is not a defender.', look: 'The last guard standing in front of its king.', motif: 'rookEndgame' },
  { id: 'eg-discovered', group: 'endgame', name: 'Discovered check, endgame', idea: 'Step aside with check and take something with the same move.', look: 'Your rook or bishop behind your own king or pawn.', motif: 'rookEndgame' },
  { id: 'eg-queen-fork', group: 'endgame', name: 'Queen checks to a fork', idea: 'Keep checking until a check also hits something.', look: 'A loose pawn or piece and a king in the open.', motif: 'queenEndgame' },
  { id: 'eg-promote-check', group: 'endgame', name: 'Clear the way, then queen', idea: 'A check or a capture wins the one move your pawn needs.', look: 'Your pawn is one or two steps away.', motif: 'promotion' },
  { id: 'eg-breakthrough', group: 'endgame', name: 'Pawn breakthrough', idea: 'Give one or two pawns so the last one runs free.', look: 'Your pawns level with theirs, and their king far away.', motif: 'pawnEndgame' },
  { id: 'eg-race', group: 'endgame', name: 'Pawn race', idea: 'Count the moves. First to queen usually wins.', look: 'Can their king step into the square of the pawn?', motif: 'pawnEndgame' },
  { id: 'eg-deflect', group: 'endgame', name: 'Drag the blocker away', idea: 'Give a piece so the last guard leaves your pawn.', look: 'One piece is stopping your pawn all alone.', motif: 'promotion' },
  { id: 'eg-simplify', group: 'endgame', name: 'Trade into a win', idea: 'Swap the last pieces and the pawn ending wins itself.', look: 'You have the extra pawn or the better king.', motif: 'pawnEndgame' },
  { id: 'eg-zugzwang', group: 'endgame', name: 'Zugzwang', idea: 'They would be fine if they could pass. They cannot.', look: 'Every move they have makes things worse.', motif: 'zugzwang' },
  { id: 'eg-underpromote', group: 'endgame', name: 'Promote to a knight', idea: 'A knight can fork or check where a queen cannot.', look: 'A queen would stalemate, or get skewered.', motif: 'underPromotion' },
  { id: 'eg-mate', group: 'endgame', name: 'Mate with few pieces', idea: 'King on the edge, your king close, one check.', look: 'Their king on the side of the board.', motif: 'rookEndgame' },
  { id: 'eg-reti', group: 'endgame', name: 'King does two jobs', idea: 'Walk diagonally. You chase their pawn and help yours.', look: 'It looks too far, but one path helps both ways.', motif: 'pawnEndgame' },

  /* ---- give to get ---- */
  { id: 'deflection', group: 'force', name: 'Deflection', idea: 'Force a defender to leave its job.', look: 'A piece guarding two things at once.', motif: 'deflection' },
  { id: 'decoy', group: 'force', name: 'Decoy', idea: 'Drag a piece onto a bad square, then punish it.', look: 'If the king stood there, I would have a fork or mate.', motif: 'attraction' },
  { id: 'clearance', group: 'force', name: 'Clearance', idea: 'Your own piece is in the way. Move it with a threat.', look: 'A perfect square already taken by your own piece.', motif: 'clearance' },
  { id: 'interference', group: 'force', name: 'Interference', idea: 'Drop a piece between two of theirs so they lose touch.', look: 'A rook or queen guarding something from far away.', motif: 'interference' },
  { id: 'f7-attack', group: 'force', name: 'Hit f7 and f2', idea: 'The weakest square before castling. Everything goes there.', look: 'King still in the middle, your bishop on the diagonal.', motif: 'attackingF2F7' },
  { id: 'king-hunt', group: 'force', name: 'Open king', idea: 'No pawn cover means every check costs them something.', look: 'Missing pawns in front of a king.', motif: 'exposedKing' },

  /* ---- checkmates ---- */
  { id: 'mate-1', group: 'mate', name: 'Mate in one', idea: 'Check every check first.', look: 'A king with no squares.', motif: 'mateIn1' },
  { id: 'mate-2', group: 'mate', name: 'Mate in two', idea: 'The first move forces, the second finishes.', look: 'A check with only one answer.', motif: 'mateIn2' },
  { id: 'back-rank', group: 'mate', name: 'Back rank', idea: 'Their own pawns lock the king in.', look: 'No little hole for the king, and a rook or queen near.', motif: 'backRankMate' },
  { id: 'smothered', group: 'mate', name: 'Smothered mate', idea: 'The king is buried by its own pieces. A knight ends it.', look: 'King in the corner, knight near f7 or c7.', motif: 'smotheredMate' },
  { id: 'two-bishops', group: 'mate', name: 'Two bishops', idea: 'Two diagonals next to each other, no way through.', look: 'Open lines and an uncastled king.', motif: 'doubleBishopMate' },
  { id: 'arabian', group: 'mate', name: 'Arabian mate', idea: 'Knight guards the rook, rook gives mate on the side.', look: 'King in the corner, your knight on f6.', motif: 'arabianMate' },
  { id: 'anastasia', group: 'mate', name: 'Anastasia’s mate', idea: 'Knight takes the middle squares, rook mates on the edge.', look: 'Knight on e7 and an open h-file.', motif: 'anastasiaMate' },
  { id: 'hook', group: 'mate', name: 'Hook mate', idea: 'Pawn guards knight, knight guards rook, rook mates.', look: 'Your pieces holding each other near the king.', motif: 'hookMate' },
  { id: 'queen-support', group: 'mate', name: 'Queen with a helper', idea: 'The queen lands next to the king and something guards her.', look: 'Who can back the queen up?', motif: 'kingsideAttack' },

  /* ---- quiet and defence ---- */
  { id: 'quiet', group: 'defence', name: 'Quiet move', idea: 'No check, no capture. The threat is unstoppable.', look: 'When the checks run out, improve one piece.', motif: 'quietMove' },
  { id: 'in-between', group: 'defence', name: 'In-between move', idea: 'Do not take back yet. Something better comes first.', look: 'Before every recapture, look for a check.', motif: 'intermezzo' },
  { id: 'save-it', group: 'defence', name: 'Save the game', idea: 'One move holds everything together. Find it.', look: 'What is their threat, and what stops it with gain?', motif: 'defensiveMove' },
]
