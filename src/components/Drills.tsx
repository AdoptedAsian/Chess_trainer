import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { loadReview, type Phase } from '../lib/analysis'
import type { Game } from '../lib/chesscom'
import { checkMove, drillsFromGames, dueDrills, loadDrillStats, recordAttempt, type Drill, type MoveCheck } from '../lib/coach'
import { PlayBoard } from './PlayBoard'

interface Props {
  games: Game[]
}

type Result = { solved: boolean; check: MoveCheck; uci: string }

/** A move within this much of the best move's winning chances also counts as solved. */
const ALSO_GOOD = 0.06

export function Drills({ games }: Props) {
  const drills = useMemo(() => drillsFromGames(games), [games])
  const [stats, setStats] = useState(loadDrillStats)
  const [phase, setPhase] = useState<Phase | 'all'>('all')
  const [current, setCurrent] = useState<Drill | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [checking, setChecking] = useState(false)
  const [session, setSession] = useState({ solved: 0, tried: 0 })

  const queue = useMemo(() => dueDrills(drills, stats, phase), [drills, stats, phase])
  const reviewedCount = games.filter((g) => drills.some((d) => d.id.startsWith(g.id))).length
  const anyReviewed = drills.length > 0 || games.some((g) => loadReview(g.id))

  function next() {
    setResult(null)
    setCurrent(queue.find((d) => d.id !== current?.id) ?? queue[0] ?? null)
  }

  async function onMove(uci: string) {
    if (!current) return
    setChecking(true)
    const check = await checkMove(current.fen, uci)
    // Solved if it is the engine's move, or close enough to it.
    const solved = uci === current.bestUci || check.loss < ALSO_GOOD
    setStats(recordAttempt(current.id, solved))
    setSession((s) => ({ solved: s.solved + (solved ? 1 : 0), tried: s.tried + 1 }))
    setResult({ solved, check, uci })
    setChecking(false)
  }

  if (!anyReviewed) {
    return (
      <section className="card">
        <h2>Drills</h2>
        <p>
          Drills come from the mistakes and blunders in your own games. Go to <strong>Games</strong> and press{' '}
          <strong>Review all games</strong> first.
        </p>
      </section>
    )
  }

  const counts = { opening: 0, middlegame: 0, endgame: 0 } as Record<Phase, number>
  for (const d of drills) counts[d.phase]++

  if (!current) {
    return (
      <section className="card setup">
        <h2>Drills from your mistakes</h2>
        <p className="muted">
          Each drill is a position from one of your games where you made a mistake or blunder. Find a better move.
          Positions you miss come back right away, and ones you solve come back after 1, 3, 7, 14 and 30 days.
        </p>
        <p>
          {drills.length} drills from {reviewedCount} games: {counts.opening} opening, {counts.middlegame} middlegame,{' '}
          {counts.endgame} endgame.
        </p>
        <label>
          Practice
          <select value={phase} onChange={(e) => setPhase(e.target.value as Phase | 'all')}>
            <option value="all">All phases</option>
            <option value="opening">Opening</option>
            <option value="middlegame">Middlegame</option>
            <option value="endgame">Endgame</option>
          </select>
        </label>
        {queue.length > 0 ? (
          <button className="primary" onClick={next}>
            Start ({queue.length} due)
          </button>
        ) : (
          <p className="muted">Nothing due right now. Play and review more games, or come back tomorrow.</p>
        )}
      </section>
    )
  }

  const chess = new Chess(current.fen)
  const arrows = []
  if (result) {
    const color = result.solved ? 'rgba(60, 150, 60, 0.85)' : 'rgba(210, 50, 40, 0.85)'
    arrows.push({ startSquare: result.uci.slice(0, 2), endSquare: result.uci.slice(2, 4), color })
    if (!result.solved) {
      arrows.push({ startSquare: current.bestUci.slice(0, 2), endSquare: current.bestUci.slice(2, 4), color: 'rgba(60, 150, 60, 0.85)' })
    }
  }

  return (
    <section className="viewer">
      <header className="viewer-header">
        <div>
          <h2>Find a better move</h2>
          <p className="muted">
            <span className="cap">{current.phase}</span> · you play {current.color} · from your game {current.source} ·{' '}
            <a href={current.gameUrl} target="_blank" rel="noreferrer">
              game
            </a>
          </p>
        </div>
        <div className="viewer-actions">
          <span className="muted">
            This session: {session.solved} / {session.tried}
          </span>
          <button onClick={() => setCurrent(null)}>Done</button>
        </div>
      </header>

      <div className="viewer-body">
        <div>
          <PlayBoard
            id="drill-board"
            fen={current.fen}
            orientation={current.color}
            enabled={!result && !checking}
            onMove={(uci) => void onMove(uci)}
            arrows={arrows}
          />
        </div>
        <div className="side">
          <div className={`card feedback ${result ? (result.solved ? 'best' : 'blunder') : ''}`}>
            {!result && (
              <>
                <p>
                  <strong>{chess.turn() === 'w' ? 'White' : 'Black'} to move.</strong> In the game you played{' '}
                  <strong>{current.played}</strong>. Find something better.
                </p>
                {checking && <p className="muted">Checking…</p>}
              </>
            )}
            {result?.solved && (
              <p>
                <strong>Solved!</strong> {result.check.san}
                {result.check.san === current.bestSan ? ' is the best move.' : ` works too. The engine's top move was ${current.bestSan}.`}
              </p>
            )}
            {result && !result.solved && (
              <>
                <p>
                  <strong>Not quite.</strong> {result.check.san} (red arrow) still gives up too much. The best move is <strong>{current.bestSan}</strong> (green arrow).
                </p>
                {result.check.why ? (
                  <p className="small">
                    <strong>Why:</strong> {result.check.why.text}
                  </p>
                ) : (
                  result.check.replySan && (
                    <p className="muted small">After {result.check.san}, your opponent would answer {result.check.replySan}.</p>
                  )
                )}
              </>
            )}
            {result && (
              <button className="primary" onClick={next} disabled={queue.length === 0}>
                {queue.length === 0 ? 'All done for now' : 'Next drill'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
