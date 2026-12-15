// Client for chess.com's free, read-only public API (PubAPI).
// Docs: https://www.chess.com/news/view/published-data-api
// No sign-in is needed. Past months never change, so they are cached
// for good; only the current month is fetched again.

const API = 'https://api.chess.com/pub'

export type Outcome = 'win' | 'loss' | 'draw'

export interface Game {
  id: string
  url: string
  pgn: string
  endTime: number // unix seconds
  timeClass: string // bullet, blitz, rapid, daily
  timeControl: string
  myColor: 'white' | 'black'
  outcome: Outcome
  resultDetail: string // e.g. checkmated, resigned, timeout
  myRating: number
  opponent: string
  opponentRating: number
  opening: string
}

interface RawPlayer {
  username: string
  rating: number
  result: string
}

interface RawGame {
  url: string
  uuid?: string
  pgn?: string
  end_time: number
  time_class: string
  time_control: string
  rules: string
  eco?: string
  white: RawPlayer
  black: RawPlayer
}

const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

function outcomeOf(result: string): Outcome {
  if (result === 'win') return 'win'
  if (DRAW_RESULTS.has(result)) return 'draw'
  return 'loss'
}

/** "https://www.chess.com/openings/Queens-Pawn-Opening-Chigorin-Variation" -> "Queens Pawn Opening Chigorin Variation" */
export function openingName(ecoUrl?: string): string {
  if (!ecoUrl) return 'Unknown opening'
  const slug = ecoUrl.split('/').pop() ?? ''
  return decodeURIComponent(slug).replace(/-/g, ' ').trim() || 'Unknown opening'
}

export function normalize(raw: RawGame, username: string): Game | null {
  if (raw.rules !== 'chess' || !raw.pgn) return null
  const me = username.toLowerCase()
  const isWhite = raw.white.username.toLowerCase() === me
  const mine = isWhite ? raw.white : raw.black
  const theirs = isWhite ? raw.black : raw.white
  return {
    id: raw.uuid ?? raw.url,
    url: raw.url,
    pgn: raw.pgn,
    endTime: raw.end_time,
    timeClass: raw.time_class,
    timeControl: raw.time_control,
    myColor: isWhite ? 'white' : 'black',
    outcome: outcomeOf(mine.result),
    // For a win, the reason is on the loser's side (checkmated, resigned...).
    resultDetail: mine.result === 'win' ? theirs.result : mine.result,
    myRating: mine.rating,
    opponent: theirs.username,
    opponentRating: theirs.rating,
    opening: openingName(raw.eco),
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (res.status === 404) throw new Error('No chess.com player with that username.')
  if (!res.ok) throw new Error(`chess.com returned ${res.status}. Try again in a minute.`)
  return res.json() as Promise<T>
}

const CACHE_PREFIX = 'chesscom-archive:'

function isCurrentMonth(archiveUrl: string): boolean {
  const [year, month] = archiveUrl.split('/').slice(-2).map(Number)
  const now = new Date()
  return year === now.getUTCFullYear() && month === now.getUTCMonth() + 1
}

async function fetchArchive(archiveUrl: string): Promise<RawGame[]> {
  const key = CACHE_PREFIX + archiveUrl.toLowerCase()
  if (!isCurrentMonth(archiveUrl)) {
    const cached = localStorage.getItem(key)
    if (cached) return JSON.parse(cached) as RawGame[]
  }
  const { games } = await getJson<{ games: RawGame[] }>(archiveUrl)
  try {
    localStorage.setItem(key, JSON.stringify(games))
  } catch {
    // Storage full: skip caching, the app still works.
  }
  return games
}

/** Loads every standard chess game the player has, newest first. */
export async function loadGames(
  username: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Game[]> {
  const user = encodeURIComponent(username.trim().toLowerCase())
  const { archives } = await getJson<{ archives: string[] }>(`${API}/player/${user}/games/archives`)
  const games: Game[] = []
  let done = 0
  onProgress?.(0, archives.length)
  // One month at a time: chess.com asks clients not to make parallel requests.
  for (const archiveUrl of [...archives].reverse()) {
    for (const raw of await fetchArchive(archiveUrl)) {
      const game = normalize(raw, username)
      if (game) games.push(game)
    }
    onProgress?.(++done, archives.length)
  }
  return games.sort((a, b) => b.endTime - a.endTime)
}
