import { useMemo } from 'react'
import type { Game } from '../lib/chesscom'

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
}

export function GameList({ games, onSelect }: Props) {
  const totals = useMemo(() => {
    const t = { win: 0, loss: 0, draw: 0 }
    for (const g of games) t[g.outcome]++
    return t
  }, [games])

  // A first look at openings; step 2 adds engine analysis on top of this.
  const openings = useMemo(() => {
    const byName = new Map<string, OpeningStats>()
    for (const g of games) {
      const key = `${g.opening} (as ${g.myColor})`
      const s = byName.get(key) ?? { name: key, played: 0, wins: 0, draws: 0, losses: 0 }
      s.played++
      if (g.outcome === 'win') s.wins++
      else if (g.outcome === 'draw') s.draws++
      else s.losses++
      byName.set(key, s)
    }
    return [...byName.values()].sort((a, b) => b.played - a.played).slice(0, 8)
  }, [games])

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

      <section>
        <h2>Your openings</h2>
        <table>
          <thead>
            <tr>
              <th>Opening</th>
              <th>Played</th>
              <th>W / D / L</th>
            </tr>
          </thead>
          <tbody>
            {openings.map((o) => (
              <tr key={o.name}>
                <td>{o.name}</td>
                <td>{o.played}</td>
                <td>
                  {o.wins} / {o.draws} / {o.losses}
                </td>
              </tr>
            ))}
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
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id} onClick={() => onSelect(g)} className="clickable">
                <td>{new Date(g.endTime * 1000).toLocaleDateString()}</td>
                <td>{g.timeClass}</td>
                <td>{g.myColor}</td>
                <td>
                  {g.opponent} ({g.opponentRating})
                </td>
                <td className={`outcome ${g.outcome}`}>{g.outcome}</td>
                <td>{g.opening}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
