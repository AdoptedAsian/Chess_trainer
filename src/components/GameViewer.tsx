import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import type { Game } from '../lib/chesscom'

interface Props {
  game: Game
  onClose: () => void
}

const RESULT_TEXT: Record<string, string> = {
  checkmated: 'by checkmate',
  resigned: 'by resignation',
  timeout: 'on time',
  abandoned: 'by abandonment',
  agreed: 'by agreement',
  repetition: 'by repetition',
  stalemate: 'by stalemate',
  insufficient: 'by insufficient material',
  '50move': 'by the 50-move rule',
  timevsinsufficient: 'on time vs insufficient material',
}

function describeResult(detail: string): string {
  return RESULT_TEXT[detail] ?? `(${detail})`
}

export function GameViewer({ game, onClose }: Props) {
  // Replay the PGN once and keep the position after every move.
  const { moves, fens } = useMemo(() => {
    const chess = new Chess()
    chess.loadPgn(game.pgn)
    const history = chess.history({ verbose: true })
    return {
      moves: history.map((m) => m.san),
      fens: [history[0]?.before ?? chess.fen(), ...history.map((m) => m.after)],
    }
  }, [game.pgn])

  const [ply, setPly] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1))
      if (e.key === 'Home') setPly(0)
      if (e.key === 'End') setPly(moves.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length])

  const date = new Date(game.endTime * 1000).toLocaleDateString()

  return (
    <section className="viewer">
      <header className="viewer-header">
        <div>
          <h2>
            vs {game.opponent} ({game.opponentRating})
          </h2>
          <p className="muted">
            {date} · {game.timeClass} · you played {game.myColor} ·{' '}
            <span className={`outcome ${game.outcome}`}>{game.outcome}</span> {describeResult(game.resultDetail)}
          </p>
          <p className="muted">{game.opening}</p>
        </div>
        <div className="viewer-actions">
          <a href={game.url} target="_blank" rel="noreferrer">
            Open on chess.com
          </a>
          <button onClick={onClose}>Back to games</button>
        </div>
      </header>

      <div className="viewer-body">
        <div className="board">
          <Chessboard
            options={{
              id: 'review-board',
              position: fens[ply],
              boardOrientation: game.myColor,
              allowDragging: false,
            }}
          />
          <div className="controls">
            <button onClick={() => setPly(0)} aria-label="Start">⏮</button>
            <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Previous move">◀</button>
            <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))} aria-label="Next move">▶</button>
            <button onClick={() => setPly(moves.length)} aria-label="End">⏭</button>
          </div>
          <p className="muted small">Tip: use the arrow keys to step through moves.</p>
        </div>

        <ol className="moves">
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => (
            <li key={i}>
              {[0, 1].map((side) => {
                const idx = i * 2 + side
                if (idx >= moves.length) return null
                return (
                  <button
                    key={side}
                    className={ply === idx + 1 ? 'move active' : 'move'}
                    onClick={() => setPly(idx + 1)}
                  >
                    {moves[idx]}
                  </button>
                )
              })}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
