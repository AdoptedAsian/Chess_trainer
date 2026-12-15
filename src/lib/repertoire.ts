import { Chess } from 'chess.js'
import { isSerious, loadReview, OPENING_PLIES, type Color } from './analysis'
import type { Book } from './book'
import { leftBookAt } from './book'
import type { Game } from './chesscom'
import { moveLabel } from './coach'
import { LESSONS, parseLine } from './lessons'

/** One line of moves you want to know by heart. You play `color`'s moves. */
export interface RepLine {
  id: string
  name: string
  color: Color
  moves: string[] // SAN from the start position
  notes: (string | null)[] // note after each move, same length as moves
  source: 'lesson' | 'game'
  lessonId?: string
  /** For game lines: the ply (1-based) that fixes your mistake. */
  fixPly?: number
  /** Moves played for you before the quiz starts (game lines start at the mistake). */
  quizFrom?: number
  /** Shown when the quiz reaches your first move. */
  prompt?: string
  detail?: string
}

// ---- Lines from lessons ----

export function lessonLines(lessonId: string): RepLine[] {
  const lesson = LESSONS.find((l) => l.id === lessonId)
  if (!lesson) return []
  return lesson.lines.map((line) => {
    const parsed = parseLine(line.text)
    return {
      id: `lesson:${line.id}`,
      name: `${lesson.title}: ${line.name}`,
      color: lesson.color,
      moves: parsed.map((m) => m.san),
      notes: parsed.map((m) => m.note),
      source: 'lesson',
      lessonId: lesson.id,
    }
  })
}

// ---- Lines from your own games ----

/**
 * For each reviewed game where you went wrong in the opening, a line that
 * replays the game up to that point and then plays the engine's better move.
 * Lines that end the same way are merged.
 */
export function gameLines(games: Game[], book: Book | null): RepLine[] {
  const lines = new Map<string, RepLine>()
  for (const g of games) {
    const review = loadReview(g.id)
    if (!review) continue
    const slip = review.moves.find(
      (m) => m.color === g.myColor && m.ply <= OPENING_PLIES && (isSerious(m) || m.classification === 'inaccuracy'),
    )
    if (!slip?.bestSan) continue
    const chess = new Chess()
    chess.loadPgn(g.pgn)
    const sans = chess.history().slice(0, slip.ply - 1)
    const moves = [...sans, slip.bestSan]
    const key = moves.join(' ')
    if (lines.has(key)) continue

    const leftAt = book ? leftBookAt(book, chess.history().slice(0, slip.ply)) : null
    const leftNote =
      leftAt !== null && leftAt <= slip.ply
        ? ` Known theory ended at ${moveLabel({ ply: leftAt, san: chess.history()[leftAt - 1], color: leftAt % 2 ? 'white' : 'black' })}${leftAt % 2 === (g.myColor === 'white' ? 1 : 0) ? ' (your move)' : ''}.`
        : ''
    const notes: (string | null)[] = moves.map(() => null)
    const mark = slip.classification === 'blunder' ? '??' : slip.classification === 'mistake' ? '?' : '?!'
    notes[moves.length - 1] =
      `In your game vs ${g.opponent} you played ${slip.san}${mark} here. ${slip.bestSan} is the engine's choice.${leftNote}`
    lines.set(key, {
      id: `game:${g.id}:${slip.ply}`,
      name: `Fix ${moveLabel(slip)}${mark} (vs ${g.opponent})`,
      color: g.myColor,
      moves,
      notes,
      source: 'game',
      fixPly: moves.length,
      quizFrom: moves.length - 1,
      prompt: `This position is from your game vs ${g.opponent}. You played ${slip.san}${mark} here. Find a better move.`,
      detail: `${g.opening} · ${new Date(g.endTime * 1000).toLocaleDateString()}`,
    })
  }
  return [...lines.values()]
}

// ---- Saved choices and practice stats ----

interface RepState {
  lessons: string[] // lesson ids added to the repertoire
  hidden: string[] // game line ids you removed
  stats: Record<string, LineStats>
}

export interface LineStats {
  attempts: number
  clean: number // runs with no wrong moves
  box: number
  due: number
}

const KEY = 'repertoire:v1'
const DAY = 24 * 60 * 60 * 1000
const INTERVALS = [0, 1, 3, 7, 14, 30]

export function loadRep(): RepState {
  try {
    return { lessons: [], hidden: [], stats: {}, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<RepState>) }
  } catch {
    return { lessons: [], hidden: [], stats: {} }
  }
}

function saveRep(s: RepState): RepState {
  localStorage.setItem(KEY, JSON.stringify(s))
  return s
}

export function addLesson(id: string): RepState {
  const s = loadRep()
  if (!s.lessons.includes(id)) s.lessons.push(id)
  return saveRep(s)
}

export function removeLesson(id: string): RepState {
  const s = loadRep()
  s.lessons = s.lessons.filter((x) => x !== id)
  return saveRep(s)
}

export function hideLine(id: string): RepState {
  const s = loadRep()
  if (!s.hidden.includes(id)) s.hidden.push(id)
  return saveRep(s)
}

export function recordRun(id: string, clean: boolean): RepState {
  const s = loadRep()
  const st = s.stats[id] ?? { attempts: 0, clean: 0, box: 0, due: 0 }
  st.attempts++
  if (clean) {
    st.clean++
    st.box = Math.min(st.box + 1, INTERVALS.length - 1)
  } else {
    st.box = 0
  }
  st.due = Date.now() + INTERVALS[st.box] * DAY
  s.stats[id] = st
  return saveRep(s)
}

/** Everything in your repertoire right now. */
export function allLines(state: RepState, games: Game[], book: Book | null): RepLine[] {
  const fromLessons = state.lessons.flatMap(lessonLines)
  const fromGames = gameLines(games, book).filter((l) => !state.hidden.includes(l.id))
  return [...fromGames, ...fromLessons]
}

export function isDue(state: RepState, id: string): boolean {
  return (state.stats[id]?.due ?? 0) <= Date.now()
}

export function nextDueLabel(state: RepState, id: string): string {
  const st = state.stats[id]
  if (!st) return 'new'
  if (st.due <= Date.now()) return 'due now'
  const days = Math.ceil((st.due - Date.now()) / DAY)
  return `in ${days} day${days === 1 ? '' : 's'}`
}
