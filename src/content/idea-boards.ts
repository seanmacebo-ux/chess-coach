/**
 * The ideas, shown on a board instead of explained in a paragraph.
 *
 * Each step is a position, some arrows and one short line. `is` states the fact
 * the line rests on so scripts/verify-ideas.ts can check it: a picture that is
 * wrong teaches faster than a paragraph that is wrong.
 *
 * Marks: `r:` danger or attack, `b:` helping or guarding, `y:` a square to look
 * at, `g:` the good move. `d1-d5` is an arrow, `d5` a ring. A `~` before an
 * arrow means "imagine this": no piece there can make that move right now.
 */

export interface IdeaStep {
  /** Set the board. Left out, the step carries on from the one before. */
  fen?: string
  /** Moves from the start position, for ideas about openings. */
  line?: string
  /** Moves played out on the board during this step. */
  play?: string
  say: string
  marks?: string
  /** Ring every square this piece reaches. `{n}` in `say` becomes the count. */
  reach?: string
  is?: string
}

export interface IdeaTry {
  fen?: string
  line?: string
  ask: string
  /** Squares to tap. Any one of them is right. */
  tap?: string[]
  /** Moves to play. Any one of them is right. `mate` accepts every mate. */
  move?: string[]
  /** Moves that follow a right answer, to show the point of it. */
  then?: string
  yes: string
  marks?: string
  /** One nudge after a miss. */
  hint: string
  is?: string
}

export interface IdeaBoard {
  /** The lesson this belongs to. */
  id: string
  side?: 'white' | 'black'
  /** Which step is the picture in the list. Left out: the first with marks. */
  cover?: number
  steps: IdeaStep[]
  tries: IdeaTry[]
}

export const IDEA_BOARDS: IdeaBoard[] = [
  /* ---------------------------------------------------------- basics */
  {
    id: 'what-pieces-are-worth',
    steps: [
      { fen: '6k1/5ppp/4p3/3b4/8/8/5PPP/3R2K1 w - - 0 1', say: 'Your rook can take this bishop. Should it?', marks: 'r:d1-d5 b:e6-d5' },
      { play: 'Rxd5 exd5', say: 'You got 3 points. They got 5. Bad trade.', marks: 'r:d5' },
      { fen: '6k1/1p3ppp/2r5/4N3/8/8/5PPP/6K1 w - - 0 1', say: 'Now your knight can take a guarded rook.', marks: 'r:e5-c6 b:b7-c6' },
      { play: 'Nxc6 bxc6', say: 'You gave 3 and got 5. Good trade.', marks: 'g:c6' },
    ],
    tries: [
      { fen: '2b3k1/3n1ppp/5r2/8/8/8/1B3PPP/3R2K1 w - - 0 1', ask: 'You can take the rook or the knight. Which?', move: ['Bxf6'], yes: 'Bishop (3) for rook (5). You win the trade.', marks: 'g:f6', hint: 'Small piece takes big piece.' },
    ],
  },
  {
    id: 'count-the-defenders',
    steps: [
      { fen: '6k1/5ppp/5n2/3n4/8/2N5/5PPP/3R2K1 w - - 0 1', say: 'You hit this knight twice.', marks: 'r:c3-d5,d1-d5', is: 'hits d5 w2 b1' },
      { say: 'They guard it once. 2 beats 1, so take.', marks: 'b:f6-d5 y:d5', is: 'hits d5 w2 b1' },
      { play: 'Nxd5 Nxd5 Rxd5', say: 'You took two knights and lost one.', marks: 'g:d5' },
      { fen: '6k1/5ppp/4pn2/3p4/8/2N5/5PPP/3R2K1 w - - 0 1', say: 'Here they guard it twice. 2 against 2: leave it.', marks: 'r:c3-d5,d1-d5 b:e6-d5,f6-d5', is: 'hits d5 w2 b2' },
      { play: 'Nxd5 Nxd5 Rxd5 exd5', say: 'If you take anyway, you lose a rook for a pawn.', marks: 'r:d5' },
    ],
    tries: [
      { fen: '6k1/3n1ppp/2p2n2/3pb3/8/2N2N2/5PPP/3RR1K1 w - - 0 1', ask: 'Count both targets, d5 and e5. Take the safe one.', move: ['Nxe5'], then: 'Nxe5 Rxe5', yes: 'Hit twice, guarded once.', marks: 'g:e5', hint: 'One of them is guarded only once.', is: 'start hits e5 w2 b1; start hits d5 w2 b2' },
    ],
  },
  {
    id: 'castle-early',
    cover: 1,
    steps: [
      { line: 'e4 e5 Nf3 Nc6 Bc4 Bc5', say: 'Your king is in the middle. That is where the fight will be.', marks: 'y:e1' },
      { play: 'O-O', say: 'One move: king behind a wall, rook in the game.', marks: 'b:f2,g2,h2 g:g1' },
      { fen: 'r1bqk2r/ppp2ppp/2n5/3pb3/8/3P1N2/PPP2PPP/RNBQR1K1 w kq - 0 1', say: 'Black did not castle. His king and bishop share your line.', marks: 'r:e1-e5,f3-e5 y:e8' },
      { play: 'Nxe5 Nxe5 Rxe5+', say: 'You win a piece, with check.', marks: 'r:e5-e8' },
    ],
    tries: [
      { line: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7', ask: 'Do both jobs in one move.', move: ['O-O'], yes: 'King safe, rook out.', marks: 'b:f2,g2,h2', hint: 'Move the king two squares towards the rook.' },
    ],
  },
  {
    id: 'one-move-each',
    cover: 2,
    steps: [
      { line: 'e4 e5 Nf3 Nf6 Nc3', say: 'You have two pieces out. Black has one.', marks: 'g:f3,c3 y:f6' },
      { play: 'Ng4 h3', say: 'Black moves the same knight again, and you kick it.', marks: 'r:h3-g4' },
      { play: 'Nf6 Bc4', say: 'It goes back. You have three out, Black still has one.', marks: 'g:f3,c3,c4 r:f6' },
    ],
    tries: [
      { line: 'e4 e5 Nf3 Nc6', ask: 'Bring out a new piece.', move: ['Bb5', 'Bc4', 'Nc3', 'Be2'], yes: 'A new piece, not the same one twice.', hint: 'Leave the f3 knight alone. Who is still at home?' },
    ],
  },
  {
    id: 'what-checkmate-needs',
    steps: [
      { fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', play: 'Re8#', say: 'Check. Now ask three things.', marks: 'r:e8-g8', is: 'mate' },
      { say: '1. Can he move? No. His own pawns are in the way.', marks: 'y:f7,g7,h7 r:e8-f8', is: 'mate' },
      { say: '2. Can he block? 3. Can he take the rook? No and no. Mate.', marks: 'y:f8 r:e8', is: 'mate' },
      { fen: '6k1/5pp1/7p/8/8/8/5PPP/4R1K1 w - - 0 1', play: 'Re8+', say: 'Same check, but one pawn moved. He has a way out.', marks: 'g:g8-h7', is: 'check' },
    ],
    tries: [
      { fen: '3r2k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', ask: 'Take, and see if he has any way out.', move: ['Rxd8+'], yes: 'No move, no block, no capture. Mate.', marks: 'y:f7,g7,h7', hint: 'Look at the back row.', is: 'mate' },
      { fen: '4R1k1/5ppp/8/8/1b6/8/5PPP/6K1 b - - 0 1', ask: 'You are Black, in check. Find a way out.', move: ['Bf8'], yes: 'The king could not move, so you blocked.', marks: 'b:f8', hint: 'The king is stuck. Put something in between.' },
    ],
  },
  {
    id: 'stalemate-trap',
    cover: 1,
    steps: [
      { fen: '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', say: 'You are winning easily. Be careful with the queen.', marks: 'y:h8' },
      { play: 'Qf7', say: 'Oops. No check, and he has no square to go to. Draw.', marks: 'r:f7-g8,f7-g7,f7-h7', is: 'stalemate' },
      { fen: '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', play: 'Qf8#', say: 'One square further: the same trap, but with check. Mate.', marks: 'r:f8-h8', is: 'mate' },
    ],
    tries: [
      { fen: 'k7/8/1K6/8/8/8/2Q5/8 w - - 0 1', ask: 'Mate him. Do not stalemate him.', move: ['mate'], yes: 'Check, and nowhere to go.', hint: 'Your last move has to be a check.', is: 'mate' },
      { fen: '8/8/8/8/8/5K2/1Q6/7k w - - 0 1', ask: 'And here.', move: ['mate'], yes: 'That is a full point, not half.', hint: 'Your king guards g2.', is: 'mate' },
    ],
  },
  {
    id: 'the-box-mate',
    steps: [
      { fen: '8/8/8/3k4/8/8/7Q/K7 w - - 0 1', play: 'Qf4', say: 'Queen a knight-jump away. She draws a box round him.', marks: 'y:a4,b4,c4,d4,e4,f5,f6,f7,f8' },
      { play: 'Kc5 Qe4', say: 'He steps, you follow with the same jump. Smaller box.', marks: 'y:a4,b4,c4,d4,e5,e6,e7,e8' },
      { fen: '1k6/3Q4/8/8/8/8/8/K7 w - - 0 1', say: 'He is stuck on the edge. Stop the queen, bring your king.', marks: 'y:a8,b8 g:~a1-b6' },
      { fen: '1k6/3Q4/1K6/8/8/8/8/8 w - - 0 1', play: 'Qb7#', say: 'King next to him, queen finishes.', marks: 'b:b6-b7 r:b7-b8', is: 'mate' },
    ],
    tries: [
      { fen: '8/8/8/2k5/5Q2/8/8/K7 w - - 0 1', ask: 'Make the box smaller. One knight-jump from him.', move: ['Qe4'], yes: 'The wall moved in by one.', marks: 'y:a4,b4,c4,d4,e5,e6,e7,e8', hint: 'Slide the queen one square towards him.' },
      { fen: 'k7/3Q4/1K6/8/8/8/8/8 w - - 0 1', ask: 'He is on the edge and your king is here. Finish it.', move: ['mate'], yes: 'Box, king, mate.', hint: 'Check him along the back row, or right in front of him.', is: 'mate' },
    ],
  },
  {
    id: 'centre-pawns',
    steps: [
      { fen: '4k3/8/8/8/4N3/8/8/4K3 w - - 0 1', say: 'A knight in the middle sees {n} squares.', reach: 'e4' },
      { fen: '4k3/8/8/8/8/8/8/4K2N w - - 0 1', say: 'In the corner it sees {n}. Same piece.', reach: 'h1' },
      { line: 'e4 a6 d4', say: 'Pawns in the middle keep his pieces off these squares.', marks: 'g:e4-d5,e4-f5,d4-c5,d4-e5' },
    ],
    tries: [
      { fen: '4k3/pppppppp/8/8/8/2N5/PPPPPPPP/4K3 w - - 0 1', ask: 'Put this knight where it sees the most.', move: ['Nd5', 'Ne4'], yes: 'Right in the middle.', marks: 'y:d4,e4,d5,e5', hint: 'Towards the middle, not the edge.' },
      { line: '', ask: 'First move of the game. Take the middle.', move: ['e4', 'd4'], yes: 'A pawn in the middle, and a door open for a bishop.', marks: 'y:d4,e4,d5,e5', hint: 'One of the two middle pawns, two squares.' },
    ],
  },

  /* ---------------------------------------------------------- safety */
  {
    id: 'loose-pieces',
    cover: 1,
    steps: [
      { fen: '1r4k1/6pp/5p2/b7/8/8/PP3PPP/3Q2K1 w - - 0 1', say: 'Who guards this bishop? Nobody. It is loose.', marks: 'r:a5', is: 'loose a5' },
      { play: 'Qd5+', say: 'One move hits the king and the loose bishop.', marks: 'r:d5-g8,d5-a5', is: 'check' },
      { play: 'Kh8 Qxa5', say: 'He saves the king. You take the bishop for free.', marks: 'g:a5' },
      { fen: '1r4k1/6pp/1p3p2/b7/8/8/PP3PPP/3Q2K1 w - - 0 1', play: 'Qd5+ Kh8', say: 'Same check, but a pawn guards it. Now you win nothing.', marks: 'b:b6-a5' },
    ],
    tries: [
      { fen: '5rk1/pp3pp1/2p2n1p/8/1b6/2N2N2/PP3PPP/3QR1K1 w - - 0 1', ask: 'Tap the black piece nobody guards.', tap: ['b4'], yes: 'The bishop is loose.', marks: 'r:b4', hint: 'Go piece by piece. Who protects it?', is: 'only loose b4' },
      { fen: '6k1/1n4pp/5p2/8/8/8/5PPP/3Q2K1 w - - 0 1', ask: 'The knight is loose. Hit it and the king together.', move: ['Qd5+', 'Qb3+'], yes: 'He moves the king, you take the knight.', marks: 'r:b7,g8', hint: 'Queens hit in every direction. Find the square that sees both.' },
    ],
  },
  {
    id: 'checks-captures-threats',
    cover: 1,
    steps: [
      { fen: 'r4rk1/ppb2ppp/3q4/8/8/2P5/PP1N1PPP/R2Q1RK1 w - - 0 1', say: 'You want to play your queen here, to hit a pawn.', marks: 'b:d1-b3' },
      { say: 'Stop. What can he CHECK? What can he TAKE?', marks: 'r:d6-h2,d6-d2' },
      { play: 'Qb3 Qxh2#', say: 'You did not look. Mate.', marks: 'b:c7-h2 r:h2-g1', is: 'mate' },
      { fen: 'r4rk1/ppb2ppp/3q4/8/8/2P5/PP1N1PPP/R2Q1RK1 w - - 0 1', play: 'Nf3', say: 'You looked. The knight guards h2, and nothing happens.', marks: 'g:f3-h2' },
    ],
    tries: [
      { fen: '3r2k1/R4ppp/8/8/8/8/5PPP/6K1 b - - 0 1', ask: 'You just took a free pawn. Now be Black: what is his check?', move: ['Rd1#'], yes: 'The pawn was a trap. Your rook had to guard this row.', marks: 'y:f2,g2,h2', hint: 'Look at the back row.', is: 'mate' },
      { fen: '3r2k1/p4ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', ask: 'So before you take, make your king a way out.', move: ['h3', 'g3', 'h4', 'g4', 'f3', 'f4'], yes: 'Now that check is only a check.', hint: 'Push one of the pawns in front of your king.' },
    ],
  },

  /* --------------------------------------------------------- opening */
  {
    id: 'opening-purpose',
    cover: 1,
    steps: [
      { line: '', play: 'e4', say: 'Job 1: the middle. This pawn holds two squares there.', marks: 'g:e4-d5,e4-f5' },
      { play: 'e5 Nf3 Nc6 Bc4', say: 'Job 2: pieces out, pointing at something.', marks: 'g:f3-e5,c4-f7' },
      { play: 'Bc5 O-O', say: 'Job 3: king safe. Three jobs, four moves.', marks: 'b:f2,g2,h2 g:g1' },
      { line: 'e4 e5 a4', say: 'This move does none of the three. A wasted turn.', marks: 'r:a4' },
    ],
    tries: [
      { line: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5', ask: 'Middle: done. Pieces: coming. Which job is left?', move: ['O-O'], yes: 'All three jobs done.', marks: 'b:f2,g2,h2', hint: 'Look at your king.' },
      { line: 'd4 d5 c4 e6', ask: 'Do job 2: bring a piece out.', move: ['Nc3', 'Nf3'], yes: 'Out, and pointing at the middle.', marks: 'y:d5,e5', hint: 'A knight, towards the middle.' },
    ],
  },
  {
    id: 'early-queen',
    cover: 2,
    side: 'black',
    steps: [
      { line: 'e4 e5 Qh5', say: 'White brings the queen out. She hits your pawn.', marks: 'r:h5-e5' },
      { play: 'Nc6 Bc4', say: 'You guard it with a knight. Now she wants mate on f7.', marks: 'r:h5-f7,c4-f7' },
      { play: 'g6 Qf3', say: 'A pawn chases her. She has to move again.', marks: 'g:g6-h5' },
      { play: 'Nf6', say: 'You block with another knight. Two pieces out for you.', marks: 'g:c6,f6 r:f3' },
      { play: 'g4 Nd4 Qd1', say: 'Hit again, and she goes home. Every hit was a free move for you.', marks: 'g:d4 y:d1' },
    ],
    tries: [
      { line: 'e4 e5 Qh5 Nc6 Bc4', ask: 'You are Black. Stop the mate and chase her.', move: ['g6'], yes: 'She has to run.', marks: 'g:g6-h5', hint: 'A small pawn can chase a queen.' },
      { line: 'e4 d5 exd5 Qxd5', ask: 'Now you are White. Bring a piece out AND hit her.', move: ['Nc3'], yes: 'A piece out, and she must move again.', marks: 'g:c3-d5', hint: 'Which knight can reach her?' },
    ],
  },

  /* --------------------------------------------------------- endgame */
  {
    id: 'endgame-first',
    cover: 2,
    steps: [
      { fen: '4k3/8/4K3/8/8/8/8/Q7 w - - 0 1', play: 'Qa8#', say: '1st: mate with the queen. You need this the most.', marks: 'r:a8-e8 b:e6', is: 'mate' },
      { fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1', play: 'Ra8#', say: '2nd: mate with the rook. Kings face each other, rook cuts.', marks: 'r:a8-e8 b:e6', is: 'mate' },
      { fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', say: '3rd: king and pawn. King goes first, pawn follows. This wins.', marks: 'g:e6 y:d7,e7,f7', is: 'white wins' },
      { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', say: '4th: rook endings. Only after the first three are easy.', marks: 'y:b8,b7', is: 'white wins' },
    ],
    tries: [
      { fen: '7k/5K2/8/8/8/8/8/1Q6 w - - 0 1', ask: '1st: mate with the queen.', move: ['mate'], yes: 'Next one.', hint: 'Check him on the edge. Your king guards the rest.', is: 'mate' },
      { fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', ask: '2nd: mate with the rook.', move: ['mate'], yes: 'Next one.', hint: 'Kings face each other. Cut the row.', is: 'mate' },
      { fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', ask: '3rd: keep your king ahead of the pawn.', move: ['Kc6', 'Ke6'], yes: 'The king clears the road, the pawn follows.', marks: 'g:~d5-d8', hint: 'Step sideways, not back.', is: 'white wins' },
    ],
  },
  {
    id: 'opposition',
    steps: [
      { fen: '8/4k3/8/4K3/4P3/8/8/8 b - - 0 1', say: 'Two kings, one square between. Whoever must move loses this fight.', marks: 'y:e6' },
      { play: 'Kd7', say: 'Black has to move, so he steps aside.', marks: 'r:d7', is: 'white wins' },
      { play: 'Kf6', say: 'You walk past him on the other side. This wins.', marks: 'g:f6 y:e7,f7,g7', is: 'white wins' },
      { fen: '8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', say: 'Exactly the same, but now YOU must move.', marks: 'y:e6', is: 'draw' },
      { play: 'Kd5 Kd7', say: 'You step aside, he steps in front again. Draw.', marks: 'r:d7 y:d6', is: 'draw' },
    ],
    tries: [
      { fen: '8/4k3/8/8/3KP3/8/8/8 w - - 0 1', ask: 'Face him with one square between.', move: ['Ke5'], yes: 'Now he has to give way.', marks: 'y:e6', hint: 'Same line as his king, one empty square between you.', is: 'white wins' },
      { fen: '3k4/8/8/3K4/3P4/8/8/8 b - - 0 1', ask: 'You are Black, a pawn down. Save the draw.', move: ['Kd7'], yes: 'You face him. He cannot get past.', marks: 'y:d6', hint: 'Get straight in front of him.', is: 'draw' },
    ],
  },
  {
    id: 'lucena-philidor',
    cover: 4,
    steps: [
      { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', say: 'Winning: your king is in front of the pawn, but he is stuck.', marks: 'y:b8 r:~a2-a8', is: 'white wins' },
      { play: 'Rd1+ Ke7 Rd4', say: 'Push his king away, then rook to the 4th row. Remember this.', marks: 'g:d4', is: 'white wins' },
      { play: 'Ra1 Kc7 Rc1+ Kb6 Rb1+ Kc6 Rc1+ Kb5 Rb1+', say: 'You come out. He checks and checks.', marks: 'r:b1-b5', is: 'white wins' },
      { play: 'Rb4', say: 'Your rook blocks the last check. The pawn queens.', marks: 'g:b4 y:b8', is: 'white wins' },
      { fen: '4k3/R7/7r/3KP3/8/8/8/8 b - - 0 1', say: 'Drawing: you are Black. Your rook holds this row. His king cannot cross.', marks: 'b:h6-a6', is: 'draw' },
      { play: 'Rb6 e6 Rb1', say: 'Once the pawn steps up, run to the far end.', marks: 'g:b1', is: 'draw' },
      { play: 'Kd6 Rd1+', say: 'Now check him from behind. He has nowhere to hide. Draw.', marks: 'r:d1-d6', is: 'draw' },
    ],
    tries: [
      { fen: '1K6/1P2k3/8/8/8/8/r7/3R4 w - - 0 1', ask: 'You are winning. Get ready to block the checks.', move: ['Rd4'], yes: '4th row. The rook will come back to b4.', marks: 'g:~d4-b4', hint: 'Which row did the rook go to?', is: 'white wins' },
      { fen: '4k3/R7/4P2r/3K4/8/8/8/8 b - - 0 1', ask: 'You are Black. The pawn just stepped up. Save the draw.', move: ['Rh1', 'Rh2', 'Rh3'], yes: 'Far away, ready to check from behind.', hint: 'Get the rook far from his king.', is: 'draw' },
    ],
  },

  /* ------------------------------------------------------ positional */
  {
    id: 'imbalances',
    cover: 4,
    steps: [
      { fen: '5rk1/1p1b1ppp/4p3/3p4/3N4/4P3/PP3PPP/R5K1 w - - 0 1', say: 'Same points each. So what is different?', is: 'equal points' },
      { say: 'His pawns stand on his bishop\'s colour. They get in its way.', marks: 'y:d5,e6,f7 r:d7' },
      { say: 'Your knight sits in the middle and sees {n} squares.', reach: 'd4' },
      { say: 'Nobody owns this open line yet.', marks: 'y:c1,c2,c3,c4,c5,c6,c7,c8' },
      { play: 'Rc1', say: 'So the plan is easy: take the line, then go in.', marks: 'g:c1-c7' },
    ],
    tries: [
      { fen: '5rk1/1p1b1ppp/4p3/3p4/3N4/4P3/PP3PPP/R5K1 w - - 0 1', ask: 'Tap the piece Black is least happy with.', tap: ['d7'], yes: 'Its own pawns block it.', marks: 'y:d5,e6,f7', hint: 'Which piece has its own pawns in the way?' },
      { fen: '3r2k1/pp3ppp/2p1b3/8/8/4N3/PP3PPP/4R1K1 b - - 0 1', ask: 'You are Black. Use what is yours: the open line.', move: ['Rd2'], yes: 'Down the open line, hitting pawns.', marks: 'r:d2-b2', hint: 'Your rook already owns a line. Go down it.' },
    ],
  },
  {
    id: 'outposts',
    cover: 2,
    steps: [
      { fen: 'r1b2rk1/pp3ppp/8/4p3/4P3/2N5/PPP2PPP/3R1RK1 w - - 0 1', say: 'Look at this square.', marks: 'y:d5' },
      { say: 'Only a pawn here or here could chase you off. He has neither.', marks: 'r:~c6-d5,~e6-d5', is: 'outpost d5' },
      { play: 'Nd5', say: 'So your knight can live there. It sees {n} squares.', reach: 'd5' },
      { fen: '3r1r1k/pppb1ppp/8/3Np3/4P3/8/PPP2PPP/3R1RK1 b - - 0 1', play: 'c6', say: 'Here he still has the c-pawn. One push and you must leave.', marks: 'r:c6-d5' },
    ],
    tries: [
      { fen: 'r1b2rk1/pp4pp/2n1p3/3p1p2/3P4/2P2N2/P3BPPP/R4RK1 w - - 0 1', ask: 'Tap the square your pawn guards and his pawns can never hit.', tap: ['e5'], yes: 'His d and f pawns have already gone past it.', marks: 'b:d4-e5 y:e5', hint: 'Your d4 pawn guards two squares. His b-pawn can hit one of them.', is: 'outpost e5' },
      { fen: 'r1b2rk1/pp4pp/2n1p3/3p1p2/3P4/2P2N2/P3BPPP/R4RK1 w - - 0 1', ask: 'Now go and live there.', move: ['Ne5'], yes: 'No pawn can ever move it.', marks: 'b:d4-e5', hint: 'Which piece loves an outpost?' },
    ],
  },
  {
    id: 'bad-bishop',
    steps: [
      { fen: '6k1/1b3p2/p1p1p1p1/1p1p3p/3B4/4P3/PP3PPP/6K1 w - - 0 1', say: 'His bishop sees {n} squares. His own pawns are the wall.', reach: 'b7' },
      { say: 'Every one of these pawns stands on its colour.', marks: 'y:a6,b5,c6,d5,e6,g6,h5,f7 r:b7' },
      { say: 'Yours is worth the same 3 points. It sees {n}.', reach: 'd4' },
    ],
    tries: [
      { fen: '6k1/1b3p2/pp2p1p1/2bp3p/8/3B4/PP3PPP/2B3K1 w - - 0 1', ask: 'Black has two bishops. Tap the bad one.', tap: ['b7'], yes: 'Stuck behind its own pawns.', marks: 'y:a6,d5', hint: 'Which one runs into its own pawns?' },
      { fen: 'r4rk1/1p1b1ppp/pn2p3/3pP3/3P4/3B1N2/PP3PPP/R4RK1 b - - 0 1', ask: 'You are Black. Swap your bad bishop for his good one.', move: ['Bb5'], then: 'Bxb5 axb5', yes: 'Your worst piece for his best one.', marks: 'g:b5', hint: 'Offer the trade.' },
    ],
  },
  {
    id: 'prophylaxis',
    cover: 1,
    steps: [
      { fen: 'r1bq1rk1/ppp1bppp/2np1n2/4p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 0 1', say: 'Before your plan, ask: what does HE want?', marks: 'y:g4' },
      { say: 'He wants g4. Knight to hit your bishop, or bishop to pin your knight.', marks: 'r:f6-g4,c8-g4' },
      { play: 'h3', say: 'One small pawn move. Both ideas are gone.', marks: 'g:h3-g4' },
    ],
    tries: [
      { fen: 'r1bq1rk1/ppp1bppp/2n2n2/3p4/3P4/2NB1N2/PPP2PPP/R1BQ1RK1 b - - 0 1', ask: 'Be Black. Which knight jump hits the d3 bishop?', move: ['Nb4'], yes: 'That is what he wants.', marks: 'r:b4-d3', hint: 'The c6 knight has a jump.' },
      { fen: 'r1bq1rk1/ppp1bppp/2n2n2/3p4/3P4/2NB1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', ask: 'You are White again. Take that away with a pawn.', move: ['a3'], yes: 'The knight has nowhere to jump.', marks: 'g:a3-b4', hint: 'Which pawn can guard b4?' },
    ],
  },
  {
    id: 'seventh-rank',
    cover: 1,
    steps: [
      { fen: 'r5k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', say: 'His pawns all start on this row.', marks: 'y:a7,b7,f7,g7,h7' },
      { play: 'Rd7', say: 'Your rook gets in and hits them from the side.', marks: 'r:d7-b7,d7-f7' },
      { fen: 'r4rk1/1R1R2pp/8/8/8/8/5PPP/6K1 w - - 0 1', say: 'Two rooks there is usually the end.', marks: 'r:d7-g7' },
      { play: 'Rxg7+ Kh8 Rxh7+ Kg8 Rbg7#', say: 'They eat along the row until it is mate.', marks: 'r:g7-g8 b:h7-g7', is: 'mate' },
    ],
    tries: [
      { fen: '2r3k1/p4ppp/1p6/8/8/7P/PP3PP1/4R1K1 w - - 0 1', ask: 'Get your rook in among his pawns.', move: ['Re7'], yes: 'Now he has to babysit.', marks: 'r:e7-a7,e7-f7', hint: 'Second row from his side.' },
      { fen: 'r4rk1/1R5R/8/8/8/8/5PPP/6K1 w - - 0 1', ask: 'Two rooks on the row. Finish it.', move: ['mate'], yes: 'One rook guards the other.', marks: 'b:h7-g7', hint: 'One rook protects, the other checks.', is: 'mate' },
    ],
  },

  /* -------------------------------------------------------- strategy */
  {
    id: 'candidate-moves',
    cover: 1,
    steps: [
      { fen: '6k1/1p3ppp/8/n7/4Q3/2q5/5PPP/6K1 w - - 0 1', say: 'First idea: grab this pawn. Do not play it yet.', marks: 'y:e4-b7' },
      { say: 'First, find two more ideas.', marks: 'y:e4-b7 b:h2-h3 g:e4-e8' },
      { say: 'Now check each one. The pawn? A knight guards it. You lose the queen.', marks: 'b:a5-b7 r:b7' },
      { play: 'Qe8#', say: 'The third idea is mate. You only see it if you keep looking.', marks: 'r:e8-g8', is: 'mate' },
    ],
    tries: [
      { fen: 'r5k1/5ppp/8/3b4/8/2N5/5PPP/R2R2K1 w - - 0 1', ask: 'You can take the bishop two ways, or take the rook. Which is best?', move: ['Rxa8+'], then: 'Bxa8 Rd8#', yes: 'He takes back, and the back row is empty.', marks: 'r:d8-g8', hint: 'Check all three. One of them is a check.', is: 'mate' },
    ],
  },
  {
    id: 'attack-requires-count',
    steps: [
      { fen: '3q1rk1/5ppp/5n2/8/7Q/3B4/5PPP/6K1 w - - 0 1', say: 'You aim at h7 with two pieces.', marks: 'r:d3-h7,h4-h7', is: 'hits h7 w2 b2' },
      { say: 'He guards it with two. Not enough.', marks: 'b:g8-h7,f6-h7', is: 'hits h7 w2 b2' },
      { play: 'Bxh7+ Nxh7', say: 'You go anyway. The bishop is gone and there is no mate.', marks: 'b:h7' },
      { fen: '3q1rk1/5ppp/5n2/6N1/7Q/3B4/5PPP/6K1 w - - 0 1', say: 'Same attack with one more piece. 3 against 2.', marks: 'r:d3-h7,h4-h7,g5-h7', is: 'hits h7 w3 b2' },
      { play: 'Bxh7+ Nxh7 Qxh7#', say: 'Now it works. Mate.', marks: 'b:g5-h7 r:h7-g8', is: 'mate' },
    ],
    tries: [
      { fen: '2r2rk1/5ppp/5n2/8/7Q/3B1N1P/5PP1/6K1 w - - 0 1', ask: 'Two against two on h7. Bring one more.', move: ['Ng5'], yes: 'Three against two. Now it is a real threat.', marks: 'r:d3-h7,h4-h7,g5-h7', hint: 'Who is not helping yet?', is: 'hits h7 w3 b2' },
      { fen: '3q1rk1/5ppn/8/6N1/7Q/8/5PPP/6K1 w - - 0 1', ask: 'He took your bishop on h7. Finish.', move: ['mate'], yes: 'The third attacker made the difference.', marks: 'b:g5-h7', hint: 'The knight protects your queen on h7.', is: 'mate' },
    ],
  },
  {
    id: 'initiative',
    cover: 4,
    steps: [
      { line: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5', say: 'Paul Morphy, 1858. Black\'s king is still in the middle.', marks: 'y:e8 r:b5-c4' },
      { play: 'Nxb5 cxb5 Bxb5+', say: 'He gives a knight so he can keep checking.', marks: 'r:b5-e8', is: 'check' },
      { play: 'Nbd7 O-O-O Rd8 Rxd7 Rxd7', say: 'Now a rook too. Black only ever has time to answer.', marks: 'y:d7' },
      { play: 'Rd1 Qe6 Bxd7+ Nxd7', say: 'Everything points at one square.', marks: 'r:d1-d7 y:d8' },
      { play: 'Qb8+ Nxb8 Rd8#', say: 'He even gives the queen. Mate with what is left.', marks: 'r:d8-e8 b:g5-d8', is: 'mate' },
    ],
    tries: [
      { line: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7', ask: 'Be Morphy. Force him to open d8.', move: ['Qb8+'], then: 'Nxb8 Rd8#', yes: 'He had to take. The queen was not the point.', marks: 'r:d8-e8 b:g5-d8', hint: 'The d7 knight blocks your rook. Make it move.', is: 'mate' },
    ],
  },
  {
    id: 'small-advantages',
    cover: 1,
    steps: [
      { fen: '2r2rk1/pp2bppp/3p4/4p3/4P3/3P4/PPP2PPP/RN3RK1 w - - 0 1', say: 'No tactic here. So find your laziest piece. This one sees {n}.', reach: 'b1' },
      { say: 'And find it a better home.', marks: 'g:b1-c3,~c3-d5 y:d5' },
      { play: 'Nc3', say: 'One step. It sees {n}.', reach: 'c3' },
      { play: 'a6 Nd5', say: 'Another step. {n} squares, and it hits his bishop.', reach: 'd5' },
    ],
    tries: [
      { fen: '3r2k1/pbp2ppp/1p3n2/8/2B5/2N5/PPP2PPP/R5K1 w - - 0 1', ask: 'Tap your laziest piece.', tap: ['a1'], yes: 'The rook is still at home.', marks: 'y:a1', hint: 'Who is still in the corner?' },
      { fen: '3r2k1/pbp2ppp/1p3n2/8/2B5/2N5/PPP2PPP/R5K1 w - - 0 1', ask: 'Now give it a job on an open line.', move: ['Re1', 'Rd1'], yes: 'Every piece is working now.', hint: 'Slide it to a line with no pawns.' },
    ],
  },
  {
    id: 'convert-by-simplifying',
    cover: 2,
    steps: [
      { fen: '6k1/pp3ppp/4q3/8/4Q3/5N2/PP3PPP/6K1 w - - 0 1', say: 'You are a knight up. The only thing that can hurt you is his queen.', marks: 'g:f3 r:e6' },
      { play: 'Qxe6 fxe6', say: 'So swap queens. Same points, but his tricks are gone.', marks: 'y:e6', is: 'white wins' },
      { play: 'Nd4', say: 'Now your extra knight just eats pawns.', marks: 'r:d4-e6', is: 'white wins' },
      { fen: '6k1/8/8/8/8/8/5N2/6K1 w - - 0 1', say: 'But keep YOUR pawns. A knight and no pawns is a draw.', marks: 'y:f2', is: 'draw' },
    ],
    tries: [
      { fen: '3r2k1/pp3ppp/8/8/8/5N2/PP3PPP/3R2K1 w - - 0 1', ask: 'You are a knight up. Make it simple.', move: ['Rxd8+'], yes: 'One less piece that can trouble you.', hint: 'Swap the rooks.', is: 'mate' },
      { fen: '8/8/8/8/3n4/5k2/p7/1K6 w - - 0 1', ask: 'Now you are behind. Take his last hope.', move: ['Kxa2'], yes: 'No pawns left. He cannot win.', marks: 'y:a2', hint: 'One pawn left on the board.', is: 'draw' },
    ],
  },

  /* --------------------------------------------------------- tactics */
  {
    id: 'pattern-volume',
    steps: [
      { fen: 'r3k3/8/8/1N6/8/8/8/6K1 w - - 0 1', play: 'Nc7+', say: 'A fork. Remember the shape: a V from the knight.', marks: 'r:c7-e8,c7-a8', is: 'check' },
      { fen: '2q3k1/8/8/3N4/8/8/8/6K1 w - - 0 1', play: 'Ne7+', say: 'Different board, different pieces. Same V.', marks: 'r:e7-g8,e7-c8', is: 'check' },
      { fen: '8/8/1k3r2/8/8/4N3/8/6K1 w - - 0 1', play: 'Nd5+', say: 'And again. You are not working it out now, you are seeing it.', marks: 'r:d5-b6,d5-f6', is: 'check' },
    ],
    tries: [
      { fen: '2k3q1/8/8/5N2/8/8/8/7K w - - 0 1', ask: 'Find the V.', move: ['Ne7+'], yes: 'King and queen. That is the shape.', marks: 'r:e7-c8,e7-g8', hint: 'Which square touches both the king and the queen?' },
      { fen: '8/3r1k2/8/8/2N5/8/8/6K1 w - - 0 1', ask: 'This V is narrower. Find it.', move: ['Ne5+'], yes: 'Same fork, tighter shape.', marks: 'r:e5-d7,e5-f7', hint: 'Jump in below the two of them.' },
    ],
  },
  {
    id: 'quiet-move',
    cover: 1,
    steps: [
      { fen: '4r1k1/pp3p1p/5Bp1/8/8/7P/PP1Q1PP1/6K1 w - - 0 1', say: 'You have no good check. Most people stop looking here.', marks: 'y:g8' },
      { play: 'Qh6', say: 'No check, no capture. But look where she points.', marks: 'r:h6-g7 b:f6-g7' },
      { play: 'Re1+ Kh2', say: 'He has one check. It changes nothing.', marks: 'g:h2' },
      { play: 'a5 Qg7#', say: 'He could not stop it. That is a quiet move.', marks: 'r:g7-g8 b:f6-g7', is: 'mate' },
    ],
    tries: [
      { fen: 'r4rk1/pp3p1p/5Pp1/8/8/7P/PP1Q2P1/6K1 w - - 0 1', ask: 'Your pawn guards g7. Make a threat he cannot stop.', move: ['Qh6'], yes: 'Mate on g7 is coming.', marks: 'r:h6-g7 b:f6-g7', hint: 'No check. Get the queen next to g7.' },
    ],
  },
]
