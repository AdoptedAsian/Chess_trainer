import { useMemo, useState } from 'react'
import {
  countErrors,
  evalAfterOpening,
  formatScore,
  isSerious,
  loadReview,
  type GameReview,
  type MoveReview,
  type Phase,
} from '../lib/analysis'
import type { Game } from '../lib/chesscom'
import { runReview } from '../lib/useReview'

interface Props {
  games: Game[]
  onSelect: (game: Game) => void
}

interface OpeningStats {
  name: string
  played: number
  wins: number
  draws: number
  losses: number
  reviewed: number
  evalSum: number // centipawns from your side, capped at ±10 pawns per game
  openingErrors: number
  slips: Map<string, number>
}

const PHASES: Phase[] = ['opening', 'middlegame', 'endgame']

function moveLabel(m: MoveReview): string {
  const n = Math.ceil(m.ply / 2)
  return m.color === 'white' ? `${n}. ${m.san}` : `${n}... ${m.san}`
}

export function GameList({ games, onSelect }: Props) {
  const [reviews, setReviews] = useState<Record<string, GameReview>>(() => {
    const r: Record<string, GameReview> = {}
    for (const g of games) {
      const cached = loadReview(g.id)
      if (cached) r[g.id] = cached
    }
    return r
  })
  const [batch, setBatch] = useState<string | null>(null)

  const unreviewed = games.filter((g) => !reviews[g.id])

  async function reviewAll() {
    for (let i = 0; i < unreviewed.length; i++) {
      const g = unreviewed[i]
      setBatch(`Reviewing game ${i + 1} of ${unreviewed.length}…`)
      const review = await runReview(g)
      setReviews((r) => ({ ...r, [g.id]: review }))
    }
    setBatch(null)
  }

  const totals = useMemo(() => {
    const t = { win: 0, loss: 0, draw: 0 }
    for (const g of games) t[g.outcome]++
    return t
  }, [games])

  // Your mistakes + blunders per reviewed game, split by phase.
  const phaseErrors = useMemo(() => {
    const reviewed = games.filter((g) => reviews[g.id])
    const sums: Record<Phase, number> = { opening: 0, middlegame: 0, endgame: 0 }
    for (const g of reviewed) {
      for (const m of reviews[g.id].moves) if (m.color === g.myColor && isSerious(m)) sums[m.phase]++
    }
    return { count: reviewed.length, sums }
  }, [games, reviews])

  const openings = useMemo(() => {
    const byName = new Map<string, OpeningStats>()
    for (const g of games) {
      const key = `${g.opening} (as ${g.myColor})`
      const s =
        byName.get(key) ??
        { name: key, played: 0, wins: 0, draws: 0, losses: 0, reviewed: 0, evalSum: 0, openingErrors: 0, slips: new Map() }
      s.played++
      if (g.outcome === 'win') s.wins++
      else if (g.outcome === 'draw') s.draws++
      else s.losses++
      const review = reviews[g.id]
      if (review) {
        s.reviewed++
        const score = evalAfterOpening(review, g.myColor)
        if (score) s.evalSum += Math.max(-1000, Math.min(1000, score.cp))
        const errors = review.moves.filter((m) => m.color === g.myColor && m.phase === 'opening' && isSerious(m))
        s.openingErrors += errors.length
        if (errors[0]) {
          const label = moveLabel(errors[0])
          s.slips.set(label, (s.slips.get(label) ?? 0) + 1)
        }
      }
      byName.set(key, s)
    }
    return [...byName.values()].sort((a, b) => b.played - a.played)
  }, [games, reviews])

  if (games.length === 0) return <p>No games found yet. Play a game on chess.com, then reload.</p>

  return (
    <>
      <section className="summary">
        <div className="stat">
          <span className="big">{games.length}</span> games
        </div>
        <div className="stat win">
          <span className="big">{totals.win}</span> wins
        </div>
        <div className="stat loss">
          <span className="big">{totals.loss}</span> losses
        </div>
        <div className="stat draw">
          <span className="big">{totals.draw}</span> draws
        </div>
      </section>

      <section className="card review-all">
        {unreviewed.length > 0 ? (
          <>
            <p>
              {unreviewed.length} of {games.length} games have no engine review yet. The openings report below fills in as
              games are reviewed.
            </p>
            {batch ? <p className="muted">{batch}</p> : <button className="primary" onClick={() => void reviewAll()}>Review all games</button>}
          </>
        ) : (
          <p>All {games.length} games are reviewed.</p>
        )}
      </section>

      {phaseErrors.count > 0 && (
        <section>
          <h2>Where your games go wrong</h2>
          <p className="muted small">Your mistakes and blunders per game, across {phaseErrors.count} reviewed games.</p>
          <div className="summary">
            {PHASES.map((p) => (
              <div className="stat" key={p}>
                <span className="big">{(phaseErrors.sums[p] / phaseErrors.count).toFixed(1)}</span>{' '}
                <span className="cap">{p}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>Your openings</h2>
        <p className="muted small">
          "Eval after move 10" is the engine's score from your side once the opening is over: above 0 means you came out
          ahead. "First slip" is your first opening mistake or blunder in those games.
        </p>
        <table>
          <thead>
            <tr>
              <th>Opening</th>
              <th>Played</th>
              <th>W / D / L</th>
              <th>Eval after move 10</th>
              <th>Opening errors</th>
              <th>First slip</th>
            </tr>
          </thead>
          <tbody>
            {openings.map((o) => {
              const avg = o.reviewed ? o.evalSum / o.reviewed : null
              const slip = [...o.slips.entries()].sort((a, b) => b[1] - a[1])[0]
              return (
                <tr key={o.name} className={avg !== null && avg < -100 ? 'costly' : ''}>
                  <td>{o.name}</td>
                  <td>{o.played}</td>
                  <td>
                    {o.wins} / {o.draws} / {o.losses}
                  </td>
                  <td className={avg === null ? 'muted' : avg >= 0 ? 'good-eval' : 'bad-eval'}>
                    {avg === null ? 'not reviewed' : formatScore({ cp: avg, mate: null })}
                  </td>
                  <td>{o.reviewed ? (o.openingErrors / o.reviewed).toFixed(1) + ' / game' : ''}</td>
                  <td>{slip ? `${slip[0]}${slip[1] > 1 ? ` (×${slip[1]})` : ''}` : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Games</h2>
        <table className="games">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Color</th>
              <th>Opponent</th>
              <th>Result</th>
              <th>Opening</th>
              <th>Your errors</th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => {
              const r = reviews[g.id]
              const c = r ? countErrors(r.moves.filter((m) => m.color === g.myColor)) : null
              return (
                <tr key={g.id} onClick={() => onSelect(g)} className="clickable">
                  <td>{new Date(g.endTime * 1000).toLocaleDateString()}</td>
                  <td>{g.timeClass}</td>
                  <td>{g.myColor}</td>
                  <td>
                    {g.opponent} ({g.opponentRating})
                  </td>
                  <td className={`outcome ${g.outcome}`}>{g.outcome}</td>
                  <td>{g.opening}</td>
                  <td className="small">
                    {c ? (
                      <>
                        <span className="sym blunder">{c.blunder}??</span> <span className="sym mistake">{c.mistake}?</span>{' '}
                        <span className="sym inaccuracy">{c.inaccuracy}?!</span>
                      </>
                    ) : (
                      <span className="muted">not reviewed</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}
