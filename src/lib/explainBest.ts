import { Chess, type Square } from 'chess.js'
import { OPENING_PLIES, type Color, type MoveReview, type Score } from './analysis'
import { explain, evaluatePosition, LINE_PLIES, listPieces, NAME, plyLabel, scoreFor, VALUE, type LineStep, type Why } from './coach'

const CENTRE = new Set(['d4', 'e4', 'd5', 'e5'])

interface Hanging {
  square: Square
  type: string
}

/** Pieces of `side` (not the king) that the other side could win: attacked and undefended, or attacked by something cheaper. */
function hangingPieces(chess: Chess, side: 'w' | 'b'): Hanging[] {
  const enemy = side === 'w' ? 'b' : 'w'
  const out: Hanging[] = []
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== side || p.type === 'k') continue
      const attackers = chess.attackers(p.square, enemy)
      if (!attackers.length) continue
      const defended = chess.attackers(p.square, side).length > 0
      const cheapest = Math.min(...attackers.map((sq) => VALUE[chess.get(sq)!.type] || 100))
      if (!defended || cheapest < VALUE[p.type]) out.push({ square: p.square, type: p.type })
    }
  }
  return out
}

/** Enemy pieces the piece on `from` attacks that are worth going after. */
function threats(chess: Chess, from: Square): Hanging[] {
  const piece = chess.get(from)
  if (!piece) return []
  const enemy = piece.color === 'w' ? 'b' : 'w'
  return hangingPieces(chess, enemy).filter((h) => chess.attackers(h.square, piece.color).includes(from))
}

function joinWords(parts: string[]): string {
  return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/**
 * Says in words what the engine's best move does: what it threatens, saves,
 * wins or prepares, and how the line plays out compared with the move played.
 */
export function explainBest(
  fenBefore: string,
  pv: string[],
  me: Color,
  bestScore: Score,
  playedScore: Score | null,
  ply: number,
  /** The move played was only slightly worse. */
  closeEnough = false,
): Why & { wins: boolean } {
  const meShort = me[0] as 'w' | 'b'
  const chess = new Chess(fenBefore)
  const hangingBefore = hangingPieces(chess, meShort)

  const line: LineStep[] = []
  const lost: string[] = []
  const won: string[] = []
  for (const uci of pv) {
    // Play at least LINE_PLIES, then finish any trade that is still going on.
    const last = line[line.length - 1]
    if (line.length >= LINE_PLIES && !(last && /x/.test(last.san) && line.length < LINE_PLIES + 4)) break
    const fen = chess.fen()
    let m
    try {
      m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      break
    }
    if (m.captured) (m.color === meShort ? won : lost).push(m.captured)
    line.push({ uci, san: m.san, label: plyLabel(fen, m.san), fen: chess.fen() })
    if (chess.isGameOver()) break
  }
  const first = line[0]
  if (!first) return { text: '', line, wins: false }

  // What the move itself does, looking only at the position right after it.
  const after = new Chess(fenBefore)
  const move = after.move(first.san)
  const does: string[] = []
  if (after.isCheckmate()) {
    return { text: `${first.san} is checkmate.`, line, wins: true }
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) does.push('castles, getting your king to safety and bringing a rook toward the centre')
  if (move.captured) does.push(`takes the ${NAME[move.captured]} on ${move.to}`)
  if (move.promotion) does.push(`promotes to a ${NAME[move.promotion]}`)
  const hangingAfter = new Set(hangingPieces(after, meShort).map((h) => h.square))
  const saved = hangingBefore.filter((h) => h.square === move.from || !hangingAfter.has(h.square))
  if (saved.length && !move.captured) {
    const h = saved.find((x) => x.square === move.from) ?? saved[0]
    does.push(
      h.square === move.from
        ? `moves your ${NAME[h.type]} out of danger`
        : `protects your ${NAME[h.type]} on ${h.square}, which was hanging`,
    )
  }
  const check = move.san.includes('+')
  const hits = threats(after, move.to).map((h) => `the ${NAME[h.type]} on ${h.square}`)
  if (check && hits.length) does.push(`gives check and attacks ${joinWords(hits)} at the same time (a fork)`)
  else if (check) does.push('gives check')
  else if (hits.length >= 2) does.push(`attacks ${joinWords(hits)} at once (a fork)`)
  else if (hits.length === 1 && !move.captured) does.push(`attacks ${hits[0]}`)
  if (!does.length && ply <= OPENING_PLIES) {
    const backRank = meShort === 'w' ? '1' : '8'
    if ((move.piece === 'n' || move.piece === 'b') && move.from[1] === backRank) does.push(`develops your ${NAME[move.piece]}`)
    else if (move.piece === 'p' && CENTRE.has(move.to)) does.push('claims the centre with a pawn')
  }

  const parts: string[] = [does.length ? `${first.san} ${joinWords(does)}.` : `${first.san} is the engine's top choice here.`]

  // How the line plays out.
  const net = won.reduce((a, t) => a + VALUE[t], 0) - lost.reduce((a, t) => a + VALUE[t], 0)
  const sign = me === 'white' ? 1 : -1
  const netWon: string[] = []
  const netLost: string[] = []
  for (const t of Object.keys(VALUE)) {
    const d = won.filter((x) => x === t).length - lost.filter((x) => x === t).length
    for (let i = 0; i < Math.abs(d); i++) (d > 0 ? netWon : netLost).push(t)
  }
  const mates = (chess.isCheckmate() && chess.turn() !== meShort) || (bestScore.mate !== null && bestScore.mate * sign > 0)
  if (chess.isCheckmate() && chess.turn() !== meShort) parts.push('The line ends in checkmate for you.')
  else if (bestScore.mate !== null && bestScore.mate * sign > 0) parts.push(`It leads to a forced checkmate in ${Math.abs(bestScore.mate)}.`)
  else if (net >= 1 && netWon.length) parts.push(
      netLost.length
        ? `Over the next few moves you win ${listPieces(netWon)} for ${listPieces(netLost)}.`
        : `Over the next few moves you come out ${listPieces(netWon)} up.`,
    )
  else if (net <= -1) parts.push('You give up some material in the line, but get more than enough play for it.')

  if (playedScore && closeEnough) {
    const same = (playedScore.cp - bestScore.cp) * sign >= 0
    parts.push(
      `The engine rates it ${scoreFor(bestScore, me)} for you. The move you played was ${same ? 'just as good' : 'nearly as good'} (${scoreFor(playedScore, me)}).`,
    )
  } else if (playedScore) {
    parts.push(`The engine rates it ${scoreFor(bestScore, me)} for you, compared with ${scoreFor(playedScore, me)} after the move you played.`)
  } else {
    parts.push(`The engine rates it ${scoreFor(bestScore, me)} for you.`)
  }
  return { text: parts.join(' '), line, wins: mates || (net >= 1 && netWon.length > 0) }
}

export interface ReviewExplanation {
  /** Why the engine's best move is best. */
  best: Why | null
  /** Why the move that was played falls short. Null when it was the best move. */
  played: Why | null
}

/** Works out both explanations for one move of a reviewed game. */
export async function explainReviewMove(
  fenBefore: string,
  move: Pick<MoveReview, 'uci' | 'bestUci' | 'color' | 'ply' | 'before' | 'after' | 'classification'>,
): Promise<ReviewExplanation> {
  const playedBest = !move.bestUci || move.classification === 'best'
  const bad = move.classification === 'inaccuracy' || move.classification === 'mistake' || move.classification === 'blunder'

  let best: (Why & { wins: boolean }) | null = null
  if (move.bestUci) {
    const c = new Chess(fenBefore)
    c.move({ from: move.bestUci.slice(0, 2), to: move.bestUci.slice(2, 4), promotion: move.bestUci[4] })
    const evalAfterBest = await evaluatePosition(c.fen())
    best = explainBest(
      fenBefore,
      [move.bestUci, ...evalAfterBest.pv],
      move.color,
      playedBest ? move.after : move.before,
      playedBest ? null : move.after,
      move.ply,
      !bad,
    )
  }

  let played: Why | null = null
  if (bad) {
    const c = new Chess(fenBefore)
    c.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] })
    const fenAfter = c.fen()
    const evalAfterPlayed = await evaluatePosition(fenAfter)
    played = explain(fenAfter, evalAfterPlayed.pv, move.color, move.before, move.after, 'Your opponent', best?.wins ?? false)
  }
  return { best, played }
}
