import { useCallback, useEffect, useState } from 'react'
import { GameList } from './components/GameList'
import { GameViewer } from './components/GameViewer'
import { loadGames, type Game } from './lib/chesscom'

const USERNAME_KEY = 'chess-trainer:username'

export default function App() {
  const [username, setUsername] = useState(() => localStorage.getItem(USERNAME_KEY) ?? '')
  const [games, setGames] = useState<Game[] | null>(null)
  const [selected, setSelected] = useState<Game | null>(null)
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

      {selected ? (
        <GameViewer key={selected.id} game={selected} onClose={() => setSelected(null)} />
      ) : (
        games && <GameList games={games} onSelect={setSelected} />
      )}

      {!games && !loading && !error && (
        <p className="muted">Enter your chess.com username to pull in your games.</p>
      )}
    </main>
  )
}
