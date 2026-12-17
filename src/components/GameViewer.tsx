import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import {
  countErrors,
  formatScore,
  isSerious,
  winChance,
  type Classification,
  type MoveReview,
  type Phase,
  type Score,
} from '../lib/analysis'
import type { Game } from '../lib/chesscom'
import type { Why } from '../lib/coach'
import { explainReviewMove, type ReviewExplanation } from '../lib/explainBest'
import { useReview } from '../lib/useReview'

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

const SYMBOL: Partial<Record<Classification, string>> = {
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
}

const CLASS_COLOR: Record<Classification, string> = {
  best: 'rgba(90, 160, 70, 0.45)',
  good: 'rgba(150, 150, 150, 0.35)',
  inaccuracy: 'rgba(230, 190, 40, 0.55)',
  mistake: 'rgba(235, 130, 40, 0.6)',
  blunder: 'rgba(210, 50, 40, 0.6)',
}

const PHASES: Phase[] = ['opening', 'middlegame', 'endgame']

function moveLabel(m: MoveReview): string {
  const n = Math.ceil(m.ply / 2)
  return m.color === 'white' ? `${n}. ${m.san}` : `${n}... ${m.san}`
}

/** A score from the given side's point of view, e.g. "+1.5" means that side is better. */
function forSide(s: Score, side: 'white' | 'black'): string {
  const sign = side === 'white' ? 1 : -1
  return formatScore({ cp: s.cp * sign, mate: s.mate === null ? null : s.mate * sign })
}

export function GameViewer({ game, onClose }: Props) {
  // Replay the PGN once and keep the position after every move.
  const { moves, fens } = useMemo(() => {
    const chess = new Chess()
    chess.loadPgn(game.pgn)
    const history = chess.history({ verbose: true })
    return {
      moves: history,
      fens: [history[0]?.before ?? chess.fen(), ...history.map((m) => m.after)],
    }
  }, [game.pgn])

  const [ply, setPly] = useState(0)
  const { review, progress, error, start } = useReview(game)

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

  const current = ply > 0 ? review?.moves[ply - 1] : undefined

  // "Why" explanations for your own moves, worked out a moment after you stop on one.
  const [explanations, setExplanations] = useState<Record<number, ReviewExplanation | 'loading' | 'error'>>({})
  /** Which line is being played out on the board, and how far. */
  const [previewAt, setPreviewAt] = useState<{ ply: number; which: 'best' | 'played'; step: number } | null>(null)
  const preview = previewAt?.ply === ply ? previewAt : null
  const setPreview = (p: Preview) => setPreviewAt(p && { ...p, ply })
  const mineNow = current && current.color === game.myColor ? current : undefined
  const explanation = mineNow ? explanations[mineNow.ply] : undefined
  useEffect(() => {
    if (!mineNow || explanations[mineNow.ply]) return
    const m = mineNow
    const timer = setTimeout(() => {
      setExplanations((x) => ({ ...x, [m.ply]: 'loading' }))
      explainReviewMove(fens[m.ply - 1], m).then(
        (r) => setExplanations((x) => ({ ...x, [m.ply]: r })),
        () => setExplanations((x) => ({ ...x, [m.ply]: 'error' })),
      )
    }, 400)
    return () => clearTimeout(timer)
  }, [mineNow, explanations, fens])
  const previewLine =
    preview && explanation && typeof explanation === 'object' ? explanation[preview.which]?.line ?? [] : []
  const previewStep = preview ? previewLine[preview.step] : undefined
  const score = review ? (ply === 0 ? review.moves[0]?.before : review.moves[ply - 1]?.after) : undefined

  const myMoves = useMemo(() => review?.moves.filter((m) => m.color === game.myColor) ?? [], [review, game.myColor])
  const myErrors = useMemo(() => myMoves.filter(isSerious), [myMoves])

  const squareStyles: Record<string, React.CSSProperties> = {}
  const arrows = []
  if (previewStep) {
    arrows.push({ startSquare: previewStep.uci.slice(0, 2), endSquare: previewStep.uci.slice(2, 4), color: 'rgba(40, 110, 200, 0.85)' })
  } else if (ply > 0) {
    const played = moves[ply - 1]
    const color = current ? CLASS_COLOR[current.classification] : 'rgba(255, 210, 60, 0.45)'
    squareStyles[played.from] = { background: color }
    squareStyles[played.to] = { background: color }
  }
  if (!previewStep && current?.bestUci && current.classification !== 'best' && current.classification !== 'good') {
    arrows.push({ startSquare: current.bestUci.slice(0, 2), endSquare: current.bestUci.slice(2, 4), color: 'rgba(60, 150, 60, 0.85)' })
  }

  const date = new Date(game.endTime * 1000).toLocaleDateString()
  // Eval bar: share of the bar that belongs to White.
  const whiteShare = score ? (winChance(score.cp) + 1) / 2 : 0.5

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
        <div>
          <div className="board-row">
            <div className={`eval-bar ${game.myColor === 'black' ? 'flipped' : ''}`} title={score ? formatScore(score) : ''}>
              <div className="eval-white" style={{ height: `${whiteShare * 100}%` }} />
            </div>
            <div className="board">
              <Chessboard
                options={{
                  id: 'review-board',
                  position: previewStep?.fen ?? fens[ply],
                  boardOrientation: game.myColor,
                  allowDragging: false,
                  squareStyles,
                  arrows,
                }}
              />
            </div>
          </div>
          <div className="controls">
            <button onClick={() => setPly(0)} aria-label="Start">⏮</button>
            <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Previous move">◀</button>
            <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))} aria-label="Next move">▶</button>
            <button onClick={() => setPly(moves.length)} aria-label="End">⏭</button>
          </div>
          <p className="muted small">Tip: use the arrow keys to step through moves.</p>
        </div>

        <div className="side">
          {!review && (
            <div className="card">
              <h3>Engine review</h3>
              <p className="muted">Stockfish checks every move and marks your inaccuracies, mistakes and blunders.</p>
              {progress === null ? (
                <button className="primary" onClick={() => void start()}>
                  Review this game
                </button>
              ) : (
                <div className="progress">
                  <div style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
              )}
              {error && <p className="error">{error}</p>}
            </div>
          )}

          {review && (
            <>
              <div className={`card feedback ${current?.classification ?? ''}`}>
                {current ? (
                  <>
                    <MoveFeedback move={current} mine={current.color === game.myColor} />
                    {mineNow && (
                      <Explanation
                        move={mineNow}
                        explanation={explanation}
                        preview={preview}
                        setPreview={setPreview}
                      />
                    )}
                  </>
                ) : (
                  <p className="muted">Step through the game, or jump to one of your mistakes below.</p>
                )}
              </div>

              <div className="card">
                <h3>Your errors by phase</h3>
                <table className="compact">
                  <thead>
                    <tr>
                      <th />
                      <th>Inaccuracies</th>
                      <th>Mistakes</th>
                      <th>Blunders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PHASES.map((phase) => {
                      const c = countErrors(myMoves.filter((m) => m.phase === phase))
                      return (
                        <tr key={phase}>
                          <td className="cap">{phase}</td>
                          <td>{c.inaccuracy}</td>
                          <td>{c.mistake}</td>
                          <td>{c.blunder}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {myErrors.length > 0 && (
                  <>
                    <h3>Your mistakes and blunders</h3>
                    <div className="jump-list">
                      {myErrors.map((m) => (
                        <button key={m.ply} className={`chip ${m.classification}`} onClick={() => setPly(m.ply)}>
                          {moveLabel(m)}
                          {SYMBOL[m.classification]}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          <ol className="moves">
            {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => (
              <li key={i}>
                {[0, 1].map((side) => {
                  const idx = i * 2 + side
                  if (idx >= moves.length) return null
                  const r = review?.moves[idx]
                  return (
                    <button
                      key={side}
                      className={`move ${ply === idx + 1 ? 'active' : ''} ${r?.classification ?? ''}`}
                      onClick={() => setPly(idx + 1)}
                    >
                      {moves[idx].san}
                      {r && SYMBOL[r.classification]}
                    </button>
                  )
                })}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

const VERDICT: Record<Classification, string> = {
  best: 'the best move',
  good: 'a good move',
  inaccuracy: 'an inaccuracy',
  mistake: 'a mistake',
  blunder: 'a blunder',
}

function MoveFeedback({ move, mine }: { move: MoveReview; mine: boolean }) {
  const who = mine ? 'You' : 'Your opponent'
  const bad = move.classification !== 'best' && move.classification !== 'good'
  return (
    <>
      <p>
        <strong>{moveLabel(move)}</strong>
        {SYMBOL[move.classification]} · <span className="cap">{move.phase}</span>
      </p>
      <p>
        {who} played {VERDICT[move.classification]}.
        {bad && move.bestSan && (
          <>
            {' '}
            Better was <strong>{move.bestSan}</strong> (green arrow).
          </>
        )}
      </p>
      {bad && (
        <p className="muted small">
          Evaluation for {mine ? 'you' : 'them'}: {forSide(move.before, move.color)} → {forSide(move.after, move.color)}
        </p>
      )}
    </>
  )
}

type Preview = { which: 'best' | 'played'; step: number } | null

function Explanation({
  move,
  explanation,
  preview,
  setPreview,
}: {
  move: MoveReview
  explanation: ReviewExplanation | 'loading' | 'error' | undefined
  preview: Preview
  setPreview: (p: Preview) => void
}) {
  if (explanation === 'error') return <p className="muted small">Couldn't work out an explanation for this move.</p>
  if (!explanation || explanation === 'loading') return <p className="muted small">Working out why…</p>
  const playedBest = move.classification === 'best'
  return (
    <>
      {explanation.best && (
        <WhyBlock
          title={playedBest ? `Why ${move.san} is best:` : `Why ${move.bestSan ?? 'the engine move'} is best:`}
          why={explanation.best}
          which="best"
          preview={preview}
          setPreview={setPreview}
        />
      )}
      {explanation.played && (
        <WhyBlock
          title={`What's wrong with ${move.san}:`}
          why={explanation.played}
          which="played"
          preview={preview}
          setPreview={setPreview}
          startsAfterMove
        />
      )}
    </>
  )
}

function WhyBlock({
  title,
  why,
  which,
  preview,
  setPreview,
  startsAfterMove,
}: {
  title: string
  why: Why
  which: 'best' | 'played'
  preview: Preview
  setPreview: (p: Preview) => void
  startsAfterMove?: boolean
}) {
  const step = preview?.which === which ? preview.step : null
  const line = why.line
  return (
    <div className="why">
      <p>
        <strong>{title}</strong> {why.text}
      </p>
      {line.length > 0 && (
        <>
          <p className="line">
            {startsAfterMove && <span className="muted small">After your move: </span>}
            {line.map((s, i) => (
              <button key={i} className={`move ${step === i ? 'active' : ''}`} onClick={() => setPreview({ which, step: i })}>
                {s.label}
              </button>
            ))}
          </p>
          <div className="row">
            <button onClick={() => setPreview({ which, step: Math.max(0, (step ?? 1) - 1) })} disabled={step === null || step === 0}>
              ◀
            </button>
            <button
              onClick={() => setPreview({ which, step: step === null ? 0 : Math.min(line.length - 1, step + 1) })}
              disabled={step === line.length - 1}
            >
              {step === null ? 'Play out the line ▶' : '▶'}
            </button>
            {step !== null && <button onClick={() => setPreview(null)}>Back to the game</button>}
          </div>
        </>
      )}
    </div>
  )
}
