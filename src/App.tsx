import { useCallback, useEffect, useState } from 'react'
import { CoachGame } from './components/CoachGame'
import { Drills } from './components/Drills'
import { GameList } from './components/GameList'
import { GameViewer } from './components/GameViewer'
import { Learn } from './components/Learn'
import { Repertoire } from './components/Repertoire'
import { loadGames, type Game } from './lib/chesscom'

const USERNAME_KEY = 'chess-trainer:username'

type Tab = 'games' | 'learn' | 'repertoire' | 'coach' | 'drills'

export default function App() {
  const [username, setUsername] = useState(() => localStorage.getItem(USERNAME_KEY) ?? '')
  const [games, setGames] = useState<Game[] | null>(null)
  const [selected, setSelected] = useState<Game | null>(null)
  const [tab, setTab] = useState<Tab>('games')
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async (name: string) => {
    if (!name.trim()) return
    setLoading(true)
    setError('')
    setSelected(null)
    try {
      const result = await loadGames(name, (done, total) => setProgress(`Loading month ${done} of ${total}…`))
      localStorage.setItem(USERNAME_KEY, name.trim())
      setGames(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setGames(null)
    } finally {
      setLoading(false)
      setProgress('')
    }
  }, [])

  // Pull in new games automatically when the app opens.
  useEffect(() => {
    const saved = localStorage.getItem(USERNAME_KEY)
    if (saved) void load(saved)
  }, [load])

  return (
    <main>
      <header className="app-header">
        <h1>Chess Trainer</h1>
        {games && (
          <nav className="tabs">
            {(
              [
                ['games', 'Games'],
                ['learn', 'Learn'],
                ['repertoire', 'Repertoire'],
                ['coach', 'Play the coach'],
                ['drills', 'Drills'],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                className={tab === id ? 'tab active' : 'tab'}
                onClick={() => {
                  setTab(id)
                  setSelected(null)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void load(username)
          }}
        >
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="chess.com username"
            aria-label="chess.com username"
          />
          <button type="submit" disabled={loading || !username.trim()}>
            {loading ? 'Loading…' : games ? 'Refresh games' : 'Load games'}
          </button>
        </form>
      </header>

      {progress && <p className="muted">{progress}</p>}
      {error && <p className="error">{error}</p>}

      {games && tab === 'games' &&
        (selected ? (
          <GameViewer key={selected.id} game={selected} onClose={() => setSelected(null)} />
        ) : (
          <GameList games={games} onSelect={setSelected} />
        ))}
      {games && tab === 'learn' && <Learn />}
      {games && tab === 'repertoire' && <Repertoire games={games} onOpenLearn={() => setTab('learn')} />}
      {games && tab === 'coach' && <CoachGame games={games} />}
      {games && tab === 'drills' && <Drills games={games} />}

      {!games && !loading && !error && (
        <p className="muted">Enter your chess.com username to pull in your games.</p>
      )}
    </main>
  )
}
