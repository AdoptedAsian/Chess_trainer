import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Color } from '../lib/analysis'
import type { Game } from '../lib/chesscom'
import {
  checkMove,
  evaluatePosition,
  STANDARD_START,
  startsFromGames,
  type MoveCheck,
  type StartPosition,
} from '../lib/coach'
import { getOpponent, STRENGTHS } from '../lib/engine'
import { PlayBoard } from './PlayBoard'

interface Props {
  games: Game[]
}

/** When the coach stops you before your move goes through. */
type WarnLevel = 'mistakes' | 'blunders' | 'off'

interface Setup {
  start: StartPosition
  color: Color
  strengthId: string
  warn: WarnLevel
}

interface Tally {
  moves: number
  best: number
  mistakes: number
  blunders: number
  takenBack: number
}

interface SavedGame {
  setup: Setup
  fens: string[]
  sans: string[]
  tally: Tally
}

// The game in progress is saved here, so it survives switching tabs or reloading.
const SAVE_KEY = 'coach-game:v2'

function loadSaved(): SavedGame | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? (JSON.parse(raw) as SavedGame) : null
  } catch {
    return null
  }
}

const RED = 'rgba(210, 50, 40, 0.85)'
const GREEN = 'rgba(60, 150, 60, 0.85)'
const BLUE = 'rgba(40, 110, 200, 0.85)'

const WARN_LABEL: Record<WarnLevel, string> = {
  mistakes: 'Mistakes and blunders',
  blunders: 'Blunders only',
  off: 'Never',
}

export function CoachGame({ games }: Props) {
  const starts = useMemo(() => [STANDARD_START, ...startsFromGames(games)], [games])
  const [saved, setSaved] = useState<SavedGame | null>(loadSaved)
  const [draft, setDraft] = useState({
    startId: starts[1]?.id ?? 'standard',
    color: (starts[1]?.color ?? 'white') as Color,
    strengthId: '1320',
    warn: 'mistakes' as WarnLevel,
  })

  function newGame() {
    localStorage.removeItem(SAVE_KEY)
    setSaved(null)
  }

  if (saved) return <CoachBoard key={JSON.stringify(saved.setup)} saved={saved} onNewGame={newGame} />

  const chosen = starts.find((s) => s.id === draft.startId) ?? STANDARD_START
  return (
    <section className="card setup">
      <h2>Play the coach</h2>
      <p className="muted">
        Play a full game against Stockfish set to your level. The coach checks each of your moves, explains what goes
        wrong, and lets you take moves back.
      </p>
      <label>
        Start from
        <select
          value={draft.startId}
          onChange={(e) => {
            const s = starts.find((x) => x.id === e.target.value) ?? STANDARD_START
            setDraft({ ...draft, startId: s.id, color: s.id === 'standard' ? draft.color : s.color })
          }}
        >
          {starts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      {chosen.detail && <p className="muted small">{chosen.detail}</p>}
      <label>
        You play
        <select value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value as Color })}>
          <option value="white">White</option>
          <option value="black">Black</option>
        </select>
      </label>
      <label>
        Coach strength
        <select value={draft.strengthId} onChange={(e) => setDraft({ ...draft, strengthId: e.target.value })}>
          {STRENGTHS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Stop me and explain before
        <select value={draft.warn} onChange={(e) => setDraft({ ...draft, warn: e.target.value as WarnLevel })}>
          {(Object.keys(WARN_LABEL) as WarnLevel[]).map((w) => (
            <option key={w} value={w}>
              {WARN_LABEL[w]}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary"
        onClick={() => {
          const setup: Setup = { start: chosen, color: draft.color, strengthId: draft.strengthId, warn: draft.warn }
          const c = new Chess()
          const fens = [c.fen()]
          for (const san of chosen.moves) {
            c.move(san)
            fens.push(c.fen())
          }
          const game: SavedGame = {
            setup,
            fens,
            sans: [...chosen.moves],
            tally: { moves: 0, best: 0, mistakes: 0, blunders: 0, takenBack: 0 },
          }
          localStorage.setItem(SAVE_KEY, JSON.stringify(game))
          setSaved(game)
        }}
      >
        Start game
      </button>
    </section>
  )
}

function CoachBoard({ saved, onNewGame }: { saved: SavedGame; onNewGame: () => void }) {
  const { setup } = saved
  const strength = STRENGTHS.find((s) => s.id === setup.strengthId) ?? STRENGTHS[1]
  const me = setup.color
  const startPly = setup.start.moves.length

  const [fens, setFens] = useState<string[]>(saved.fens)
  const [sans, setSans] = useState<string[]>(saved.sans)
  const [tally, setTally] = useState<Tally>(saved.tally)
  const [thinking, setThinking] = useState(false)
  const [checking, setChecking] = useState(false)
  /** A move the coach stopped. It is on the board but not final until you choose. */
  const [paused, setPaused] = useState<MoveCheck | null>(null)
  /** Feedback on your last move. */
  const [note, setNote] = useState<MoveCheck | null>(null)
  const [hint, setHint] = useState<{ level: number; uci: string | null }>({ level: 0, uci: null })
  /** Which move of the "why" line is shown on the board, or null for the game itself. */
  const [preview, setPreview] = useState<number | null>(null)
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])

  const fen = fens[fens.length - 1]
  const chess = useMemo(() => new Chess(fen), [fen])
  const myTurn = chess.turn() === me[0]
  const over = chess.isGameOver()

  // Save the game whenever it settles.
  useEffect(() => {
    if (paused || checking) return
    localStorage.setItem(SAVE_KEY, JSON.stringify({ setup, fens, sans, tally } satisfies SavedGame))
  }, [setup, fens, sans, tally, paused, checking])

  // The coach moves whenever it is its turn.
  useEffect(() => {
    if (over || myTurn || paused || checking) return
    let cancelled = false
    void (async () => {
      setThinking(true)
      const engine = await getOpponent(strength)
      const uci = await engine.playMove(fen, 500)
      if (cancelled || !alive.current || !uci) return
      const c = new Chess(fen)
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      setFens((f) => [...f, c.fen()])
      setSans((s) => [...s, m.san])
      setThinking(false)
    })()
    return () => {
      cancelled = true
      setThinking(false)
    }
  }, [fen, myTurn, over, paused, checking, strength])

  // Start checking your position early, so feedback and hints are quick.
  useEffect(() => {
    if (myTurn && !over) void evaluatePosition(fen)
  }, [fen, myTurn, over])

  function shouldPause(check: MoveCheck): boolean {
    if (setup.warn === 'off') return false
    if (check.classification === 'blunder') return true
    return setup.warn === 'mistakes' && check.classification === 'mistake'
  }

  async function onMove(uci: string) {
    const before = fen
    const c = new Chess(before)
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    setFens((f) => [...f, c.fen()])
    setSans((s) => [...s, m.san])
    setHint({ level: 0, uci: null })
    setNote(null)
    setPreview(null)
    setChecking(true)
    const check = await checkMove(before, uci)
    if (!alive.current) return
    setChecking(false)
    if (shouldPause(check)) {
      setPaused(check)
      return
    }
    record(check)
    setNote(check)
  }

  function record(check: MoveCheck) {
    setTally((t) => ({
      ...t,
      moves: t.moves + 1,
      best: t.best + (check.classification === 'best' ? 1 : 0),
      mistakes: t.mistakes + (check.classification === 'mistake' ? 1 : 0),
      blunders: t.blunders + (check.classification === 'blunder' ? 1 : 0),
    }))
  }

  /** Undo the paused move. */
  function retry() {
    setFens((f) => f.slice(0, -1))
    setSans((s) => s.slice(0, -1))
    setTally((t) => ({ ...t, takenBack: t.takenBack + 1 }))
    setPaused(null)
    setPreview(null)
  }

  function playAnyway() {
    if (!paused) return
    record(paused)
    setNote(paused)
    setPaused(null)
    setPreview(null)
  }

  /** Undo your last move (and the coach's reply to it), any time it is your turn or the game is over. */
  const canTakeBack = !thinking && !checking && !paused && fens.length - 1 > startPly && (myTurn || over)
  function takeBack() {
    if (!canTakeBack) return
    let drop = 0
    // Remove plies from the end until one of your moves has been removed.
    for (let i = fens.length - 1; i > startPly; i--) {
      drop++
      const moverWasMe = new Chess(fens[i - 1]).turn() === me[0]
      if (moverWasMe) break
    }
    // Only undo if one of your moves is actually in range.
    if (new Chess(fens[fens.length - 1 - drop]).turn() !== me[0]) return
    setFens((f) => f.slice(0, -drop))
    setSans((s) => s.slice(0, -drop))
    setTally((t) => ({ ...t, takenBack: t.takenBack + 1 }))
    setNote(null)
    setHint({ level: 0, uci: null })
    setPreview(null)
  }

  async function showHint() {
    const level = Math.min(hint.level + 1, 2)
    const { bestUci } = await evaluatePosition(fen)
    setHint({ level, uci: bestUci })
  }

  // What the "why" panel is about: the paused move, or your last move if it was bad.
  const explained = paused ?? (note?.why ? note : null)
  const line = explained?.why?.line ?? []

  // Board position and decorations
  let boardFen = fen
  const arrows = []
  const squareStyles: Record<string, React.CSSProperties> = {}
  if (preview !== null && line[preview]) {
    boardFen = line[preview].fen
    const step = line[preview]
    arrows.push({ startSquare: step.uci.slice(0, 2), endSquare: step.uci.slice(2, 4), color: BLUE })
  } else if (paused?.replyUci) {
    arrows.push({ startSquare: paused.replyUci.slice(0, 2), endSquare: paused.replyUci.slice(2, 4), color: RED })
  } else if (hint.uci && myTurn) {
    if (hint.level === 1) squareStyles[hint.uci.slice(0, 2)] = { background: 'rgba(60, 150, 60, 0.55)' }
    if (hint.level === 2) arrows.push({ startSquare: hint.uci.slice(0, 2), endSquare: hint.uci.slice(2, 4), color: GREEN })
  }

  let status: string
  if (chess.isCheckmate()) status = chess.turn() === me[0] ? 'Checkmate. The coach wins this one.' : 'Checkmate. You win!'
  else if (chess.isDraw()) status = 'The game is a draw.'
  else if (paused) status = 'Hold on.'
  else if (thinking) status = 'Coach is thinking…'
  else if (checking) status = 'Checking your move…'
  else status = chess.inCheck() ? 'Your move. You are in check!' : 'Your move.'

  return (
    <section className="viewer">
      <header className="viewer-header">
        <div>
          <h2>Coach game</h2>
          <p className="muted">
            {setup.start.label} · you play {me} · coach {strength.label.toLowerCase()}
          </p>
        </div>
        <div className="viewer-actions">
          <button onClick={onNewGame}>New game</button>
        </div>
      </header>

      <div className="viewer-body">
        <div>
          <PlayBoard
            id="coach-board"
            fen={boardFen}
            orientation={me}
            enabled={preview === null && myTurn && !thinking && !checking && !paused && !over}
            onMove={(uci) => void onMove(uci)}
            arrows={arrows}
            squareStyles={squareStyles}
          />
          <div className="controls">
            <button onClick={takeBack} disabled={!canTakeBack}>
              Take back
            </button>
            <button onClick={() => void showHint()} disabled={!myTurn || over || !!paused || checking || hint.level === 2}>
              {hint.level === 0 ? 'Hint' : hint.level === 1 ? 'Show the move' : 'Hint shown'}
            </button>
          </div>
        </div>

        <div className="side">
          <div className={`card feedback ${paused ? paused.classification : (note?.classification ?? '')}`}>
            <p>
              <strong>{status}</strong>
            </p>
            {paused && (
              <p>
                <strong>{paused.san}</strong> is {paused.classification === 'blunder' ? 'a blunder' : 'a mistake'}.
                {paused.bestSan && (
                  <>
                    {' '}
                    Better was <strong>{paused.bestSan}</strong>.
                  </>
                )}
              </p>
            )}
            {!paused && note && <Feedback note={note} />}

            {explained?.why && (
              <div className="why">
                <p>
                  <strong>Why:</strong> {explained.why.text}
                </p>
                {line.length > 0 && (
                  <>
                    <p className="line">
                      {line.map((step, i) => (
                        <button key={i} className={`move ${preview === i ? 'active' : ''}`} onClick={() => setPreview(i)}>
                          {step.label}
                        </button>
                      ))}
                    </p>
                    <div className="row">
                      <button onClick={() => setPreview((p) => (p === null ? 0 : Math.max(0, p - 1)))} disabled={preview === null || preview === 0}>
                        ◀
                      </button>
                      <button onClick={() => setPreview((p) => (p === null ? 0 : Math.min(line.length - 1, p + 1)))} disabled={preview === line.length - 1}>
                        {preview === null ? 'Play out the line ▶' : '▶'}
                      </button>
                      {preview !== null && <button onClick={() => setPreview(null)}>Back to the game</button>}
                    </div>
                  </>
                )}
              </div>
            )}

            {paused && (
              <div className="row">
                <button className="primary" onClick={retry}>
                  Take it back
                </button>
                <button onClick={playAnyway}>Play it anyway</button>
              </div>
            )}
            {over && (
              <p className="muted">
                Your moves: {tally.moves} · best {tally.best} · mistakes {tally.mistakes} · blunders {tally.blunders} ·
                taken back {tally.takenBack}
              </p>
            )}
          </div>

          <div className="card">
            <h3>This game</h3>
            <p className="muted small">
              Best moves {tally.best} · mistakes {tally.mistakes} · blunders {tally.blunders} · taken back {tally.takenBack}
            </p>
          </div>

          <ol className="moves">
            {Array.from({ length: Math.ceil(sans.length / 2) }, (_, i) => (
              <li key={i}>
                {[0, 1].map((side) => {
                  const idx = i * 2 + side
                  if (idx >= sans.length) return null
                  return (
                    <span key={side} className={`move ${idx < startPly ? 'muted' : ''} ${idx === sans.length - 1 ? 'active' : ''}`}>
                      {sans[idx]}
                    </span>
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

const PRAISE: Record<string, string> = {
  best: 'Best move!',
  good: 'Good move.',
}

function Feedback({ note }: { note: MoveCheck }) {
  if (note.classification === 'best' || note.classification === 'good') {
    return (
      <p className="muted">
        Last move {note.san}: {PRAISE[note.classification]}
      </p>
    )
  }
  return (
    <p>
      Last move <strong>{note.san}</strong> was {note.classification === 'inaccuracy' ? 'an inaccuracy' : `a ${note.classification}`}.
      {note.bestSan && (
        <>
          {' '}
          Better was <strong>{note.bestSan}</strong>. You can still take it back.
        </>
      )}
    </p>
  )
}
