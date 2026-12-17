import { Chess } from 'chess.js'
import {
  classify,
  formatScore,
  isSerious,
  loadReview,
  OPENING_PLIES,
  winChance,
  type Classification,
  type Color,
  type MoveReview,
  type Phase,
  type Score,
} from './analysis'
import type { Game } from './chesscom'
import { getEngine } from './engine'

export const CHECK_DEPTH = 12

/** The engine's view of a position, from White's side, plus its best move. */
export interface PositionEval {
  score: Score
  bestUci: string | null
  pv: string[]
}

const evalCache = new Map<string, Promise<PositionEval>>()

export function evaluatePosition(fen: string): Promise<PositionEval> {
  const cached = evalCache.get(fen)
  if (cached) return cached
  const p = (async () => {
    const chess = new Chess(fen)
    const whiteToMove = chess.turn() === 'w'
    if (chess.isCheckmate()) return { score: { cp: whiteToMove ? -10000 : 10000, mate: 0 }, bestUci: null, pv: [] }
    if (chess.isDraw()) return { score: { cp: 0, mate: null }, bestUci: null, pv: [] }
    const e = await getEngine().evaluate(fen, CHECK_DEPTH)
    const sign = whiteToMove ? 1 : -1
    const score: Score =
      e.mate !== null
        ? { cp: sign * Math.sign(e.mate || -1) * (10000 - Math.abs(e.mate) * 10), mate: sign * e.mate }
        : { cp: sign * (e.cp ?? 0), mate: null }
    return { score, bestUci: e.bestMove, pv: e.pv.length ? e.pv : e.bestMove ? [e.bestMove] : [] }
  })()
  evalCache.set(fen, p)
  return p
}

export function sanOf(fen: string, uci: string | null): string | null {
  if (!uci) return null
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  } catch {
    return null
  }
}

export interface MoveCheck {
  san: string
  loss: number
  classification: Classification
  before: Score
  after: Score
  bestUci: string | null
  bestSan: string | null
  /** The opponent's best answer to the move that was played. */
  replyUci: string | null
  replySan: string | null
  /** Why the move was bad: the line that punishes it, in plain words. Null for good moves. */
  why: Why | null
}

export interface LineStep {
  uci: string
  san: string
  label: string // e.g. "7... dxe6"
  fen: string // position after this move
}

export interface Why {
  text: string
  line: LineStep[]
}

export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

export function listPieces(types: string[]): string {
  const counts = new Map<string, number>()
  for (const t of types) counts.set(t, (counts.get(t) ?? 0) + 1)
  const parts = [...counts.entries()]
    .sort((a, b) => VALUE[b[0]] - VALUE[a[0]])
    .map(([t, n]) => (n === 1 ? `a ${NAME[t]}` : `${n} ${NAME[t]}s`))
  return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export function plyLabel(fenBefore: string, san: string): string {
  const [, turn, , , , moveNo] = fenBefore.split(' ')
  return turn === 'w' ? `${moveNo}. ${san}` : `${moveNo}... ${san}`
}

export const LINE_PLIES = 6

/**
 * Plays out the engine's best line after your move and says, in words, what
 * goes wrong: a checkmate, the material you lose, or just a worse position.
 */
export function explain(
  fenAfter: string,
  pv: string[],
  me: Color,
  before: Score,
  after: Score,
  opponent = 'The coach',
  /** Set when a better move would have won material or mated, so "nothing lost" is not the whole story. */
  missedWin = false,
): Why {
  const chess = new Chess(fenAfter)
  const meShort = me[0]
  const line: LineStep[] = []
  const lost: string[] = []
  const won: string[] = []
  for (const uci of pv) {
    // Play at least LINE_PLIES, then finish any trade that is still going on.
    const last = line[line.length - 1]
    if (line.length >= LINE_PLIES && !(last && last.san.includes('x') && line.length < LINE_PLIES + 4)) break
    const fenBefore = chess.fen()
    let m
    try {
      m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      break
    }
    if (m.captured) (m.color === meShort ? won : lost).push(m.captured)
    line.push({ uci, san: m.san, label: plyLabel(fenBefore, m.san), fen: chess.fen() })
    if (chess.isGameOver()) break
  }

  const sign = me === 'white' ? 1 : -1
  const reply = line[0]
  const parts: string[] = []
  if (reply) {
    const replyMove = new Chess(fenAfter).move(reply.san)
    let first = `${opponent} can answer ${reply.label}`
    if (replyMove.captured) first += `, taking your ${NAME[replyMove.captured]}`
    if (replyMove.san.includes('+')) first += replyMove.captured ? ' with check' : ', with check'
    parts.push(first + '.')
  }

  const mateForThem = after.mate !== null && after.mate * sign < 0
  // Cancel out even trades (a queen for a queen) so only the real losses are named.
  const netLostPieces: string[] = []
  const netWonPieces: string[] = []
  for (const t of Object.keys(VALUE)) {
    const d = lost.filter((x) => x === t).length - won.filter((x) => x === t).length
    for (let i = 0; i < Math.abs(d); i++) (d > 0 ? netLostPieces : netWonPieces).push(t)
  }
  const netLost = lost.reduce((a, t) => a + VALUE[t], 0) - won.reduce((a, t) => a + VALUE[t], 0)
  if (chess.isCheckmate() && chess.turn() === meShort) {
    parts.push('That line ends in checkmate.')
  } else if (mateForThem) {
    parts.push(`${opponent} now has a forced checkmate in ${Math.abs(after.mate!)}.`)
  } else if (netLost >= 1) {
    parts.push(
      netWonPieces.length
        ? `Over the next few moves you lose ${listPieces(netLostPieces)} and only win back ${listPieces(netWonPieces)}.`
        : `Over the next few moves you end up ${listPieces(netLostPieces)} down.`,
    )
  } else {
    parts.push(
      missedWin
        ? `You don't lose material, but you miss the chance the better move gives you: the engine's score for you drops from ${scoreFor(before, me)} to ${scoreFor(after, me)}.`
        : `You don't lose material right away, but your position gets worse: the engine's score for you drops from ${scoreFor(before, me)} to ${scoreFor(after, me)}.`,
    )
  }
  return { text: parts.join(' '), line }
}

/** Grades a move the same way the game review does. */
export async function checkMove(fenBefore: string, uci: string): Promise<MoveCheck> {
  const chess = new Chess(fenBefore)
  const mover: Color = chess.turn() === 'w' ? 'white' : 'black'
  const san = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  const fenAfter = chess.fen()
  const [before, after] = await Promise.all([evaluatePosition(fenBefore), evaluatePosition(fenAfter)])
  const sign = mover === 'white' ? 1 : -1
  const loss = Math.max(0, sign * (winChance(before.score.cp) - winChance(after.score.cp)))
  const classification = classify(loss, uci === before.bestUci)
  const bad = classification === 'inaccuracy' || classification === 'mistake' || classification === 'blunder'
  return {
    san,
    loss,
    classification,
    why: bad ? explain(fenAfter, after.pv, mover, before.score, after.score) : null,
    before: before.score,
    after: after.score,
    bestUci: before.bestUci,
    bestSan: sanOf(fenBefore, before.bestUci),
    replyUci: after.bestUci,
    replySan: sanOf(fenAfter, after.bestUci),
  }
}

export function scoreFor(s: Score, side: Color): string {
  const sign = side === 'white' ? 1 : -1
  return formatScore({ cp: s.cp * sign, mate: s.mate === null ? null : s.mate * sign })
}

// ---- Starting positions from your own openings ----

export interface StartPosition {
  id: string
  label: string
  detail: string
  color: Color
  moves: string[] // SAN moves from the initial position
}

export const STANDARD_START: StartPosition = {
  id: 'standard',
  label: 'Normal starting position',
  detail: '',
  color: 'white',
  moves: [],
}

/**
 * One start per opening you play, taken from your most recent game in it.
 * The game is replayed up to just before your first opening mistake, so you
 * get to try that moment again. Unreviewed games stop after 8 moves each.
 */
export function startsFromGames(games: Game[]): StartPosition[] {
  const seen = new Set<string>()
  const starts: StartPosition[] = []
  for (const g of games) {
    const key = `${g.opening}|${g.myColor}`
    if (seen.has(key)) continue
    seen.add(key)
    const chess = new Chess()
    chess.loadPgn(g.pgn)
    const history = chess.history()
    const review = loadReview(g.id)
    const slip = review?.moves.find((m) => m.color === g.myColor && m.phase === 'opening' && isSerious(m))
    const cut = slip ? slip.ply - 1 : Math.min(16, history.length)
    if (cut < 2) continue
    starts.push({
      id: `${g.id}:${cut}`,
      label: `${g.opening} (as ${g.myColor})`,
      detail: slip
        ? `From your game vs ${g.opponent}, just before ${moveLabel(slip)}${slip.classification === 'blunder' ? '??' : '?'}`
        : `From your game vs ${g.opponent}, after move ${Math.ceil(cut / 2)}`,
      color: g.myColor,
      moves: history.slice(0, cut),
    })
  }
  return starts
}

export function moveLabel(m: Pick<MoveReview, 'ply' | 'san' | 'color'>): string {
  const n = Math.ceil(m.ply / 2)
  return m.color === 'white' ? `${n}. ${m.san}` : `${n}... ${m.san}`
}

// ---- Drills from your own mistakes ----

export interface Drill {
  id: string
  fen: string
  color: Color
  phase: Phase
  bestUci: string
  bestSan: string
  played: string // what you played in the game, e.g. "21. Bc4??"
  source: string // e.g. "vs Yshwarma, 12/15/2026"
  gameUrl: string
}

export function drillsFromGames(games: Game[]): Drill[] {
  const drills: Drill[] = []
  for (const g of games) {
    const review = loadReview(g.id)
    if (!review) continue
    const chess = new Chess()
    chess.loadPgn(g.pgn)
    const history = chess.history({ verbose: true })
    for (const m of review.moves) {
      if (m.color !== g.myColor || !isSerious(m) || !m.bestUci || !m.bestSan) continue
      drills.push({
        id: `${g.id}:${m.ply}`,
        fen: history[m.ply - 1].before,
        color: m.color,
        phase: m.phase,
        bestUci: m.bestUci,
        bestSan: m.bestSan,
        played: moveLabel(m) + (m.classification === 'blunder' ? '??' : '?'),
        source: `vs ${g.opponent}, ${new Date(g.endTime * 1000).toLocaleDateString()}`,
        gameUrl: g.url,
      })
    }
  }
  return drills
}

export interface DrillStats {
  attempts: number
  solved: number
  box: number // 0 = new or just missed; each solve moves it up one box
  due: number // ms timestamp
}

const STATS_KEY = 'drill-stats:v1'
const DAY = 24 * 60 * 60 * 1000
/** Days until a drill comes back, by box. */
const INTERVALS = [0, 1, 3, 7, 14, 30]

export function loadDrillStats(): Record<string, DrillStats> {
  try {
    return JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') as Record<string, DrillStats>
  } catch {
    return {}
  }
}

export function recordAttempt(id: string, solved: boolean): Record<string, DrillStats> {
  const all = loadDrillStats()
  const s = all[id] ?? { attempts: 0, solved: 0, box: 0, due: 0 }
  s.attempts++
  if (solved) {
    s.solved++
    s.box = Math.min(s.box + 1, INTERVALS.length - 1)
  } else {
    s.box = 0
  }
  s.due = Date.now() + INTERVALS[s.box] * DAY
  all[id] = s
  localStorage.setItem(STATS_KEY, JSON.stringify(all))
  return all
}

/** Drills that are due now: missed ones first, then new ones, then reviews. */
export function dueDrills(drills: Drill[], stats: Record<string, DrillStats>, phase: Phase | 'all'): Drill[] {
  const now = Date.now()
  return drills
    .filter((d) => phase === 'all' || d.phase === phase)
    .filter((d) => (stats[d.id]?.due ?? 0) <= now)
    .sort((a, b) => {
      const sa = stats[a.id]
      const sb = stats[b.id]
      const rank = (s?: DrillStats) => (!s ? 1 : s.box === 0 ? 0 : 2)
      return rank(sa) - rank(sb)
    })
}

export { OPENING_PLIES }
