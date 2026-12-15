import { Chess, type Move } from 'chess.js'
import type { Evaluator } from './engine'

// Bump when the review format or thresholds change, so old cached reviews are redone.
export const REVIEW_VERSION = 1
export const REVIEW_DEPTH = 14
/** Moves 1-10 for each side count as the opening. */
export const OPENING_PLIES = 20

export type Classification = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'
export type Phase = 'opening' | 'middlegame' | 'endgame'
export type Color = 'white' | 'black'

/** A score from White's point of view. Mates are folded into `cp` as ±(10000 - plies) so they compare cleanly. */
export interface Score {
  cp: number
  mate: number | null // from White's view: +3 = White mates in 3
}

export interface MoveReview {
  ply: number // 1-based
  san: string
  uci: string
  color: Color
  phase: Phase
  before: Score
  after: Score
  /** How much the mover's winning chances dropped, 0..2 on a -1..1 scale. */
  loss: number
  classification: Classification
  bestUci: string | null
  bestSan: string | null
}

export interface GameReview {
  version: number
  depth: number
  moves: MoveReview[]
}

const MATE_CP = 10000

function toWhiteScore(cp: number | null, mate: number | null, whiteToMove: boolean): Score {
  const sign = whiteToMove ? 1 : -1
  if (mate !== null) {
    // mate 0 means the side to move is already checkmated.
    const m = mate === 0 ? -0.0001 : mate
    const whiteMate = Math.sign(m) * sign
    return { cp: whiteMate * (MATE_CP - Math.abs(mate) * 10), mate: mate === 0 ? 0 : sign * mate }
  }
  return { cp: (cp ?? 0) * sign, mate: null }
}

/** Lichess's curve: centipawns -> winning chances on a -1..1 scale. */
export function winChance(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp))
  return 2 / (1 + Math.exp(-0.00368208 * clamped)) - 1
}

export function classify(loss: number, playedBest: boolean): Classification {
  if (playedBest) return 'best'
  if (loss >= 0.3) return 'blunder'
  if (loss >= 0.2) return 'mistake'
  if (loss >= 0.1) return 'inaccuracy'
  return 'good'
}

const PIECE_VALUE: Record<string, number> = { n: 3, b: 3, r: 5, q: 9 }

/** Opening by move number, endgame by material left, middlegame in between. */
export function phaseOf(chess: Chess, ply: number): Phase {
  let material = 0
  let queens = 0
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue
      material += PIECE_VALUE[sq.type] ?? 0
      if (sq.type === 'q') queens++
    }
  }
  if (material <= 20 || (queens === 0 && material <= 26)) return 'endgame'
  if (ply <= OPENING_PLIES) return 'opening'
  return 'middlegame'
}

export function formatScore(s: Score): string {
  if (s.mate !== null) return s.mate === 0 ? '#' : `M${Math.abs(s.mate)}`
  const v = Math.round(s.cp / 10) / 10
  if (v === 0) return '0.0'
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}

function uciOf(m: Move): string {
  return m.from + m.to + (m.promotion ?? '')
}

function sanOfUci(fen: string, uci: string | null): string | null {
  if (!uci) return null
  try {
    const c = new Chess(fen)
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  } catch {
    return null
  }
}

async function scorePosition(chess: Chess, evaluate: Evaluator): Promise<{ score: Score; best: string | null }> {
  const whiteToMove = chess.turn() === 'w'
  if (chess.isCheckmate()) return { score: toWhiteScore(null, 0, whiteToMove), best: null }
  if (chess.isDraw() || chess.isStalemate()) return { score: { cp: 0, mate: null }, best: null }
  const e = await evaluate(chess.fen(), REVIEW_DEPTH)
  return { score: toWhiteScore(e.cp, e.mate, whiteToMove), best: e.bestMove }
}

/** Runs the engine over every position in a PGN and grades every move. */
export async function reviewGame(
  pgn: string,
  evaluate: Evaluator,
  onProgress?: (done: number, total: number) => void,
): Promise<GameReview> {
  const game = new Chess()
  game.loadPgn(pgn)
  const history = game.history({ verbose: true })
  const board = new Chess(history[0]?.before)

  const total = history.length + 1
  let prev = await scorePosition(board, evaluate)
  onProgress?.(1, total)

  const moves: MoveReview[] = []
  for (let i = 0; i < history.length; i++) {
    const m = history[i]
    const color: Color = m.color === 'w' ? 'white' : 'black'
    board.move(m.san)
    const next = await scorePosition(board, evaluate)
    const sign = color === 'white' ? 1 : -1
    const loss = Math.max(0, sign * (winChance(prev.score.cp) - winChance(next.score.cp)))
    const uci = uciOf(m)
    moves.push({
      ply: i + 1,
      san: m.san,
      uci,
      color,
      phase: phaseOf(board, i + 1),
      before: prev.score,
      after: next.score,
      loss,
      classification: classify(loss, uci === prev.best),
      bestUci: prev.best,
      bestSan: sanOfUci(m.before, prev.best),
    })
    prev = next
    onProgress?.(i + 2, total)
  }
  return { version: REVIEW_VERSION, depth: REVIEW_DEPTH, moves }
}

// ---- Cache ----

const KEY = (gameId: string) => `review:v${REVIEW_VERSION}:${gameId}`

export function loadReview(gameId: string): GameReview | null {
  const raw = localStorage.getItem(KEY(gameId))
  return raw ? (JSON.parse(raw) as GameReview) : null
}

export function saveReview(gameId: string, review: GameReview) {
  try {
    localStorage.setItem(KEY(gameId), JSON.stringify(review))
  } catch {
    // Storage full: the review still shows, it just is not kept.
  }
}

// ---- Summaries ----

export type ErrorCounts = Record<'inaccuracy' | 'mistake' | 'blunder', number>

export function countErrors(moves: MoveReview[]): ErrorCounts {
  const c: ErrorCounts = { inaccuracy: 0, mistake: 0, blunder: 0 }
  for (const m of moves) if (m.classification in c) c[m.classification as keyof ErrorCounts]++
  return c
}

/** Your score once the opening is over (or at the end of a short game), from your side. */
export function evalAfterOpening(review: GameReview, me: Color): Score | null {
  const m = review.moves[Math.min(OPENING_PLIES, review.moves.length) - 1]
  if (!m) return null
  const sign = me === 'white' ? 1 : -1
  return { cp: m.after.cp * sign, mate: m.after.mate === null ? null : m.after.mate * sign }
}

export function isSerious(m: MoveReview): boolean {
  return m.classification === 'mistake' || m.classification === 'blunder'
}
