import { Chess } from 'chess.js'
import { positionKey } from './bookHash'

// Known opening theory: every position on the ~3,800 named lines in the
// Lichess opening list (CC0). Built by scripts/build-openings.mts.

interface BookData {
  names: string[]
  positions: Record<string, number>
}

export interface Book {
  /** Whether a position is on a known opening line. */
  has(fen: string): boolean
  /** The opening's name for a position, like "D37 Queen's Gambit Declined: ...", if it has one. */
  name(fen: string): string | null
}

let loading: Promise<Book> | null = null

export function loadBook(): Promise<Book> {
  loading ??= fetch(`${import.meta.env.BASE_URL}openings.json`)
    .then((r) => r.json() as Promise<BookData>)
    .then((data) => ({
      has: (fen) => positionKey(fen) in data.positions,
      name: (fen) => {
        const i = data.positions[positionKey(fen)]
        return i === undefined || i < 0 ? null : data.names[i]
      },
    }))
  return loading
}

/** The deepest opening name reached along a list of moves. */
export function deepestName(book: Book, sans: string[]): string | null {
  const chess = new Chess()
  let found: string | null = null
  for (const san of sans) {
    chess.move(san)
    found = book.name(chess.fen()) ?? found
  }
  return found
}

/**
 * The first ply (1-based) whose move leaves known theory, or null if the
 * moves never leave it. A move "leaves" theory when the position before it
 * is in the book and the position after it is not.
 */
export function leftBookAt(book: Book, sans: string[]): number | null {
  const chess = new Chess()
  for (let i = 0; i < sans.length; i++) {
    chess.move(sans[i])
    if (!book.has(chess.fen())) return i + 1
  }
  return null
}
