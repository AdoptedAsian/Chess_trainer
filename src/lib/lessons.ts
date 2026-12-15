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
