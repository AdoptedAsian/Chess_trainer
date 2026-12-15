import { useCallback, useState } from 'react'
import { loadReview, reviewGame, saveReview, type GameReview } from './analysis'
import type { Game } from './chesscom'
import { getEngine } from './engine'

const evaluate = (fen: string, depth: number) => getEngine().evaluate(fen, depth)

/** Reviews one game with the engine and caches the result. */
export async function runReview(game: Game, onProgress?: (done: number, total: number) => void): Promise<GameReview> {
  const cached = loadReview(game.id)
  if (cached) return cached
  getEngine().newGame()
  const review = await reviewGame(game.pgn, evaluate, onProgress)
  saveReview(game.id, review)
  return review
}

export function useReview(game: Game) {
  const [review, setReview] = useState<GameReview | null>(() => loadReview(game.id))
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')

  const start = useCallback(async () => {
    setError('')
    setProgress(0)
    try {
      setReview(await runReview(game, (done, total) => setProgress(done / total)))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setProgress(null)
    }
  }, [game])

  return { review, progress, error, start }
}
