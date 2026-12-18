import type { Color } from './analysis'

// Guided opening lessons. Each line is written like a PGN: moves, with notes
// in {braces} after the move they explain. A "?" or "!" on a move is shown but
// ignored for playing. Every move is checked for legality, and the learner's
// moves are checked with Stockfish, by scripts/check-lessons.mts.

export interface LessonLine {
  id: string
  name: string
  text: string
}

export interface Lesson {
  id: string
  title: string
  color: Color
  /** Which opponent first move this answers, for grouping. */
  against: string
  summary: string
  ideas: string[]
  lines: LessonLine[]
}

export const LESSONS: Lesson[] = [
  {
    id: 'london',
    title: 'London System',
    color: 'white',
    against: 'As White',
    summary:
      'A calm, solid setup you can play against almost anything: d4, Bf4, e3, Nf3, c3, Bd3, Nbd2 and castle. It fits your 1.d4 games and needs little memorizing.',
    ideas: [
      'Same setup every game: d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, O-O.',
      'Play Bf4 before e3. If e3 comes first, the dark-squared bishop is stuck behind your own pawn.',
      'The c3-d4-e3 pawns form a solid wedge. Your knight can jump to e5, and f4 can support it later.',
      'Once the bishop leaves c1, b2 is loose. Watch for ...Qb6 and answer with Qb3 or Qc1.',
      'Against ...g6 setups, put the bishop on e2 and play h3 so ...Nh5 can\'t trade off your f4 bishop.',
    ],
    lines: [
      {
        id: 'london-main',
        name: 'Main line against ...d5, ...e6, ...c5',
        text: `1. d4 {Claim the center with a pawn.} d5 2. Bf4 {The London move. Get this bishop out before e3 shuts it in.} Nf6
3. e3 {Now e3 is safe because the bishop is already outside the pawn chain. It also supports d4.} e6
4. Nf3 c5 {Black attacks d4, the most common plan.} 5. c3 {Back up d4 with another pawn. c3-d4-e3 is your wedge.} Nc6
6. Nbd2 {The knight goes to d2, not c3, so the c-pawn can keep supporting d4.} Bd6
7. Bg3 {Black offered a bishop trade. Bg3 keeps your bishop, and if ...Bxg3 then hxg3 opens the h-file for your rook.} O-O
8. Bd3 {Aim the bishop at Black's castled king. Next you castle, and Ne5 is a typical follow-up.}`,
      },
      {
        id: 'london-qb6',
        name: 'When Black attacks b2 with ...Qb6',
        text: `1. d4 d5 2. Bf4 c5 {Black hits d4 right away.} 3. e3 Nc6 4. c3 Qb6 {The queen attacks b2, which your bishop used to guard.}
5. Qb3 {The simplest answer: defend b2 and offer a queen trade. If ...c4, step back with Qc2, and to Qc1 if ...Bf5 chases it.}`,
      },
      {
        id: 'london-kid',
        name: 'Against a ...g6 and ...Bg7 setup',
        text: `1. d4 Nf6 2. Bf4 g6 {Black plans ...Bg7, a King's Indian setup.} 3. e3 Bg7 4. Nf3 O-O
5. Be2 {Against ...g6 the bishop goes to e2. On d3 it would only hit a solid pawn on g6.} d6
6. h3 {Make a retreat square on h2 for your bishop, so ...Nh5 can't trade it off.} Nbd7
7. O-O {Castle, then c3 or c4 depending on what Black does.}`,
      },
    ],
  },
  {
    id: 'queens-gambit',
    title: "Queen's Gambit",
    color: 'white',
    against: 'As White',
    summary:
      'A step up from the London: 1.d4 d5 2.c4 puts direct pressure on Black\'s center. Covers what to do when Black takes the pawn, defends it, or counterattacks.',
    ideas: [
      '2.c4 offers a pawn to pull Black\'s d-pawn out of the center. It isn\'t a real gambit: you almost always win the pawn back.',
      'Develop with Nc3, Nf3, a bishop to g5 or f4, e3, Bd3 and castle.',
      'If Black takes on c4, don\'t chase the pawn. Play e3 and Bxc4, and you are ahead in development.',
      'If Black tries to hold the c4 pawn with ...b5, a4 breaks it up.',
      'In the Exchange Variation the plan is the "minority attack": Rb1, b4 and b5 to leave Black with a weak pawn on c6.',
    ],
    lines: [
      {
        id: 'qg-accepted',
        name: "Queen's Gambit Accepted (2...dxc4)",
        text: `1. d4 d5 2. c4 {Offer the c-pawn to pull Black's d-pawn away from the center.} dxc4 {Black takes. This is the Queen's Gambit Accepted.}
3. e3 {Open the f1 bishop's path. It will take back on c4.} Nf6 4. Bxc4 {Pawn won back, with a bishop already developed.} e6
5. Nf3 c5 6. O-O a6 7. a4 {Stop ...b5, which would chase your bishop and grab space. Next comes Nc3 and Qe2.}`,
      },
      {
        id: 'qg-accepted-b5',
        name: 'When Black holds the pawn with ...b5',
        text: `1. d4 d5 2. c4 dxc4 3. e3 b5? {Black tries to keep the extra pawn.} 4. a4 {Hit the pawn that defends c4.} c6
5. axb5 cxb5 6. Qf3 {The queen attacks the a8 rook down the long diagonal. If ...Nc6, Qxc6 wins the knight. Black has to give material back.}`,
      },
      {
        id: 'qg-exchange',
        name: 'Exchange Variation and the minority attack',
        text: `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 {The Exchange Variation. You fix the pawn structure now, so the plan is always the same.} exd5
5. Bg5 {Pin the knight to the queen.} Be7 6. e3 O-O 7. Bd3 {Aim at Black's kingside.} c6
8. Qc2 {Queen and bishop line up on h7, and together they stop ...Bf5.} Nbd7 9. Nf3 Re8 10. O-O Nf8
11. Rab1 {The minority attack: next b4 and b5, to swap off Black's c6 pawn and leave weaknesses behind.}`,
      },
      {
        id: 'qg-slav',
        name: 'Slav Defense (2...c6)',
        text: `1. d4 d5 2. c4 c6 {The Slav. Black guards d5 with the c-pawn, so the c8 bishop isn't shut in.} 3. Nf3 Nf6
4. e3 {Quiet and safe. Now if Black takes on c4, your bishop takes back.} Bf5 {Black brings the bishop out before ...e6.}
5. Nc3 e6 6. Nh4 {Go after that bishop.} Bg6 7. Nxg6 hxg6
{You have the two bishops, a small edge that lasts. Continue with Bd3 and castling.}`,
      },
      {
        id: 'qg-albin',
        name: 'Albin Countergambit (2...e5)',
        text: `1. d4 d5 2. c4 e5 {The Albin Countergambit. Black gives a pawn for fast play.} 3. dxe5 d4 {This pawn cramps you.}
4. Nf3 {Develop. Never 4.e3? here: 4...Bb4+ 5.Bd2 dxe3! and if 6.Bxb4?? exf2+ 7.Ke2 fxg1=N+! wins for Black.} Nc6
5. g3 {Your bishop goes to g2, aiming at Black's queenside.} Be6 6. Nbd2 Qd7 7. Bg2 {You are a pawn up with a safe position. Castle next.}`,
      },
    ],
  },
  {
    id: 'd4-surprises',
    title: 'Tricky replies to 1.d4',
    color: 'white',
    against: 'As White',
    summary:
      'What to do when Black doesn\'t answer 1.d4 with ...d5 or ...Nf6. Covers the Englund Gambit trap, the Dutch, and 1...c5.',
    ideas: [
      'Odd replies often hide a trap. Develop simply, and don\'t grab with your queen early.',
      'Against the Englund (1...e5), take the pawn, then play Nc3, not Bf4, to avoid the ...Qb4+ trap.',
      'Against the Dutch (1...f5), Black\'s king is a little loose. Your London setup with Bd3 aims right at it.',
      'Against 1...c5, push past with d5. Your extra space is the advantage.',
    ],
    lines: [
      {
        id: 'd4-englund',
        name: 'Englund Gambit (1...e5)',
        text: `1. d4 e5 {The Englund Gambit. It's a dubious gambit, but it hides a trap.} 2. dxe5 Nc6 3. Nf3 Qe7 {Black plans ...Qb4+ to hit b2.}
4. Nc3 {Simple and safe. The natural 4.Bf4? walks into 4...Qb4+ 5.Bd2 Qxb2 6.Bc3? Bb4!, which can end in ...Qc1 mate.} Nxe5
5. e4 {You are ahead in development with a big center.}`,
      },
      {
        id: 'd4-dutch',
        name: 'Dutch Defense (1...f5)',
        text: `1. d4 f5 {The Dutch. Black grabs e4 and plans a kingside attack.} 2. Nf3 Nf6 3. Bf4 {Your London setup works fine here.} e6
4. e3 Be7 5. Bd3 {Point the bishop at Black's king. ...f5 loosened the squares around it.} O-O
6. Nbd2 {Next c3, castle and Qe2. Later, h3 and g4 can break open the f5 pawn.}`,
      },
      {
        id: 'd4-benoni',
        name: 'When Black plays 1...c5',
        text: `1. d4 c5 {Black hits d4 at once.} 2. d5 {Push past. The pawn on d5 gives you space and cramps Black.} e5 3. e4 d6
4. Nc3 {The center is locked. Develop with Nf3, Be2 and castle, and use your space for an attack.}`,
      },
    ],
  },
  {
    id: 'qgd',
    title: "Queen's Gambit Declined",
    color: 'black',
    against: 'As Black against 1.d4',
    summary:
      'Answer 1.d4 with ...d5 and ...e6. It\'s one of the most solid defenses there is, and it gives you a simple plan. Includes what to do against the London System, which you faced in one of your games.',
    ideas: [
      'Meet 1.d4 with 1...d5. Against 2.c4, play 2...e6 so d5 stays protected. That is "declining" the gambit pawn.',
      'Develop in this order: ...Nf6, ...Be7, ...O-O, ...Nbd7.',
      'The c8 bishop is your problem piece because ...e6 blocks it in. Free it with ...dxc4 and ...Nd5, or with ...c5 or ...e5 later.',
      'After cxd5, always recapture with the e-pawn (...exd5). That opens the c8 bishop\'s path.',
      'Against the London (2.Bf4), hit back with ...c5 and ...Qb6, because b2 is weak once the bishop has left c1.',
    ],
    lines: [
      {
        id: 'qgd-orthodox',
        name: 'Main line (Orthodox Defense)',
        text: `1. d4 d5 2. c4 e6 {Decline the gambit. d5 stays protected, and your f8 bishop can come out.} 3. Nc3 Nf6
4. Bg5 Be7 {Break the pin, so your f6 knight is free to move.} 5. e3 O-O {Castle early. Your king is safe and your rook connects.}
6. Nf3 Nbd7 {This knight supports the center and can help with ...c5 or ...e5 later.} 7. Rc1 c6 {Strengthen d5 and get ready for the freeing plan.}
8. Bd3 dxc4 {White's bishop has just moved. Take on c4 now, so it has to move again to recapture.} 9. Bxc4 Nd5
{Capablanca's freeing idea: offer trades to give your pieces room. Next comes ...Nxc3 and ...e5, which frees the c8 bishop.}`,
      },
      {
        id: 'qgd-exchange',
        name: 'Exchange Variation (4.cxd5)',
        text: `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 {Recapture with the e-pawn. This opens the path for your c8 bishop.}
5. Bg5 Be7 {Break the pin on your knight.} 6. e3 O-O 7. Bd3 c6 {Shore up d5. Your plan is ...Nbd7, ...Re8 and ...Nf8 to defend your king.}`,
      },
      {
        id: 'qgd-elephant',
        name: 'The Elephant Trap',
        text: `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 {This looks like it leaves d5 weak, but it sets a trap.}
5. cxd5 exd5 6. Nxd5? {White grabs the pawn. It looks free because your f6 knight is pinned to the queen.}
Nxd5! {Take anyway! If White takes your queen...} 7. Bxd8 Bb4+ {...this check wins it right back.} 8. Qd2 Bxd2+ 9. Kxd2 Kxd8
{Queens are traded, and you are a whole knight up.}`,
      },
      {
        id: 'qgd-london',
        name: 'Against the London System',
        text: `1. d4 d5 2. Bf4 c5 {Hit the center right away. White's bishop has left c1, so b2 has less cover.} 3. e3 Nc6 4. c3 Qb6
{Attack b2.} 5. Qb3 Bf5 {Develop the light-squared bishop outside your pawns before you play ...e6. If White trades queens on b6, recapture with ...axb6: your rook gets the open a-file.}
6. Nd2 e6 {Now ...e6 is fine because the bishop is already out. Next comes ...Nf6 and ...Be7, with a comfortable game.}`,
      },
    ],
  },
  {
    id: 'e5',
    title: '1...e5: Italian, Ruy Lopez and Scotch',
    color: 'black',
    against: 'As Black against 1.e4',
    summary:
      'Answer 1.e4 with 1...e5 and develop fast. This lesson covers the setups you\'ll meet most at your level, plus how to stop the early queen attack on f7.',
    ideas: [
      'Take your share of the center with ...e5, develop the knights, then castle quickly.',
      'Against the Italian (3.Bc4), play 3...Bc5. It avoids the sharp Fried Liver lines that come after 3...Nf6 4.Ng5.',
      'f7 is your weak spot early on, because only the king defends it. Know the Scholar\'s Mate defense.',
      'Typical plan: ...d6, ...O-O, ...a6 (so your bishop has a retreat on a7), and ...h6 to stop Bg5 or Ng5.',
      'Against the Ruy Lopez, if White trades on c6, the e5 pawn is not really lost: ...Qd4 wins it back.',
    ],
    lines: [
      {
        id: 'e5-italian',
        name: 'Italian Game (Giuoco Piano)',
        text: `1. e4 e5 2. Nf3 Nc6 {Defend e5 while developing.} 3. Bc4 Bc5 {Mirror White: your bishop aims at f2.}
4. c3 Nf6 {Attack e4 and get ready to castle.} 5. d3 d6 {Support e5, and open the c8 bishop's path.} 6. O-O O-O 7. Re1 a6
{Give your bishop a retreat on a7, so it can't be chased or traded by b4 or Na4.}`,
      },
      {
        id: 'e5-scholar',
        name: "Stopping the Scholar's Mate",
        text: `1. e4 e5 2. Qh5 {The queen comes out early. It hits e5 and eyes f7.} Nc6 {Defend e5 first.}
3. Bc4 {Now Qxf7 is mate! You must stop it. Careful: 3...Nf6?? loses to 4.Qxf7#.} g6 {Block the queen's line to f7.}
4. Qf3 {White tries again, aiming at f7 from the other side.} Nf6
{Block the f-file and develop. The threat is gone, and White's queen came out too early. You are already better.}`,
      },
      {
        id: 'e5-ruy',
        name: 'Ruy Lopez',
        text: `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 {Ask the bishop right away. If 4.Bxc6 dxc6 5.Nxe5, then 5...Qd4 wins the pawn back.}
4. Ba4 Nf6 5. O-O Be7 {Simple development. Don't grab e4 for now.} 6. Re1 b5 {Now e5 is under real pressure, so push the bishop away.}
7. Bb3 d6 {Solidly defend e5.} 8. c3 O-O {Castled with a sound position. This is the Closed Ruy Lopez.}`,
      },
      {
        id: 'e5-scotch',
        name: 'Scotch Game',
        text: `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 {Take the pawn. Holding e5 is not possible anyway.} 4. Nxd4 Bc5
{Develop with pressure on the d4 knight.} 5. Be3 Qf6 {Add your queen to the attack on d4.} 6. c3 Nge7
{This knight goes to e7 so your queen keeps the f6 square. Next you castle.}`,
      },
    ],
  },
  {
    id: 'e5-gambits',
    title: '1...e5: Gambits and sidelines',
    color: 'black',
    against: 'As Black against 1.e4',
    summary:
      'Gambits are common at your level, and they win games against players who don\'t know them. This lesson covers the King\'s Gambit, Evans Gambit, Vienna and Danish.',
    ideas: [
      'Take the pawn when it\'s safe, then catch up in development. Don\'t try to keep every pawn.',
      '...d5 is the key freeing move against most 1.e4 e5 gambits. It often gives a pawn back to stop the attack.',
      'Watch f7 and get your king castled quickly.',
      'If you\'re still a pawn up once you\'ve developed and castled, the gambit has failed.',
    ],
    lines: [
      {
        id: 'e5-kings-gambit',
        name: "King's Gambit (2.f4)",
        text: `1. e4 e5 2. f4 {The King's Gambit. White gives a pawn to open the f-file.} exf4 {Take it.} 3. Nf3 d5
{Free your pieces right away. This is the simplest answer.} 4. exd5 Nf6 5. Bc4 Nxd5 6. O-O Be7
{Develop and castle next. You're still a pawn up.}`,
      },
      {
        id: 'e5-evans',
        name: 'Evans Gambit (4.b4)',
        text: `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 {The Evans Gambit. White gives a pawn to gain time with c3 and d4.} Bxb4 {Take it.}
5. c3 Ba5 {Keep the bishop. Once d2 moves, it pins the c3 pawn to White's king.} 6. d4 d6 {Hold e5 solidly. Next comes ...Bb6, and you keep the extra pawn.}`,
      },
      {
        id: 'e5-vienna',
        name: 'Vienna Gambit (2.Nc3 and 3.f4)',
        text: `1. e4 e5 2. Nc3 Nf6 3. f4 d5 {Hit back in the center instead of taking on f4.} 4. fxe5 Nxe4 {Your knight is strong on e4.}
5. Nf3 Be7 6. d4 O-O 7. Bd3 f5 {Support the e4 knight. Next comes ...c5 or ...Nc6.}`,
      },
      {
        id: 'e5-danish',
        name: 'Danish Gambit (3.c3)',
        text: `1. e4 e5 2. d4 exd4 3. c3 {The Danish Gambit. White offers more pawns for a fast attack.} d5
{Don't grab more pawns. Hit the center and free your pieces.} 4. exd5 Qxd5 5. cxd4 Nc6 {Attack d4 and develop.}
6. Nf3 Bg4 {Pin the knight and pile up on d4.}`,
      },
    ],
  },
  {
    id: 'flank',
    title: 'Answering 1.c4 and 1.Nf3',
    color: 'black',
    against: 'As Black against 1.c4 and 1.Nf3',
    summary:
      'Simple setups against the English Opening and the Reti, two first moves that often confuse players who only prepared for 1.e4 and 1.d4.',
    ideas: [
      'Against 1.Nf3, play 1...d5. If White plays d4 and c4 later, you\'re in your Queen\'s Gambit Declined.',
      'Against 1.c4, play 1...e5: a Sicilian with colors reversed. Take the center and develop.',
      'When White fianchettoes (g3 and Bg2), that bishop aims down the long diagonal. Keep your center pawns solid so it hits nothing.',
      'After ...e6 and ...d5, castle first, then grab space with ...c5.',
    ],
    lines: [
      {
        id: 'flank-english',
        name: 'English Opening (1.c4)',
        text: `1. c4 e5 {Take central space. This is a Sicilian with colors reversed.} 2. Nc3 Nf6 3. Nf3 Nc6 {Defend e5 and develop.}
4. g3 d5 {Strike in the center while you can.} 5. cxd5 Nxd5 6. Bg2 Nb6 {The knight was attacked by Nc3, and the g2 bishop joins in as soon as the f3 knight moves. Step back to b6.}
7. O-O Be7 8. d3 O-O {Solid. Next ...Be6 and ...f6 or ...f5 to keep e5 strong.}`,
      },
      {
        id: 'flank-kia',
        name: '1.Nf3 with g3 (King\'s Indian Attack)',
        text: `1. Nf3 d5 {Claim the center.} 2. g3 Nf6 3. Bg2 e6 4. O-O Be7 5. d3 O-O 6. Nbd2 c5
{Grab queenside space. White's play is on the kingside with e4 and e5.} 7. e4 Nc6 {Develop, and if White pushes e5, your knight goes to d7 and you play ...b5.}`,
      },
      {
        id: 'flank-reti',
        name: 'Reti (1.Nf3 and 2.c4)',
        text: `1. Nf3 d5 2. c4 {The Reti. White attacks d5 from the side.} e6 {Keep d5 protected, as in the QGD.} 3. g3 Nf6 4. Bg2 Be7
5. O-O O-O 6. b3 c5 {Take space. Then ...Nc6, and ...b6 with ...Bb7 to match White's bishop.}`,
      },
    ],
  },
]

export interface ParsedMove {
  san: string // as written, without ?/! marks
  shown: string // as written, with marks
  note: string | null
}

/** Turns "1. d4 {note} d5 2. Bf4 ..." into moves with their notes. */
export function parseLine(text: string): ParsedMove[] {
  const moves: ParsedMove[] = []
  for (const token of text.match(/\{[^}]*\}|[^\s{}]+/g) ?? []) {
    if (token.startsWith('{')) {
      const last = moves[moves.length - 1]
      if (last) last.note = token.slice(1, -1).replace(/\s+/g, ' ').trim()
      continue
    }
    if (/^\d+\.+$/.test(token)) continue
    const shown = token.replace(/^\d+\.+/, '')
    if (!shown) continue
    moves.push({ san: shown.replace(/[?!]+$/, ''), shown, note: null })
  }
  return moves
}
