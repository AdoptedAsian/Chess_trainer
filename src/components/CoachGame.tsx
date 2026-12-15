import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Color } from '../lib/analysis'
import type { Game } from '../lib/chesscom'
import {
  checkMove,
  evaluatePosition,
  scoreFor,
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

interface Setup {
  start: StartPosition
  color: Color
  strengthId: string
  warn: boolean
}

interface Warning {
  check: MoveCheck
  fenBefore: string
}

const RED = 'rgba(210, 50, 40, 0.85)'
const GREEN = 'rgba(60, 150, 60, 0.85)'

export function CoachGame({ games }: Props) {
  const starts = useMemo(() => [STANDARD_START, ...startsFromGames(games)], [games])
  const [setup, setSetup] = useState<Setup | null>(null)
  const [draft, setDraft] = useState({ startId: starts[1]?.id ?? 'standard', color: (starts[1]?.color ?? 'white') as Color, strengthId: '1320', warn: true })

  if (!setup) {
    const chosen = starts.find((s) => s.id === draft.startId) ?? STANDARD_START
    return (
      <section className="card setup">
        <h2>Play the coach</h2>
        <p className="muted">
          Play a full game against Stockfish set to your level. The coach checks each of your moves, stops you before a
          blunder, and gives hints when you ask.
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
        <label className="inline">
          <input type="checkbox" checked={draft.warn} onChange={(e) => setDraft({ ...draft, warn: e.target.checked })} />
          Warn me before I blunder
        </label>
        <button className="primary" onClick={() => setSetup({ start: chosen, color: draft.color, strengthId: draft.strengthId, warn: draft.warn })}>
          Start game
        </button>
      </section>
    )
  }

  return <CoachBoard key={JSON.stringify(setup)} setup={setup} onExit={() => setSetup(null)} />
}

function CoachBoard({ setup, onExit }: { setup: Setup; onExit: () => void }) {
  const strength = STRENGTHS.find((s) => s.id === setup.strengthId) ?? STRENGTHS[1]
  const me = setup.color

  // Positions and moves so far. fens[0] is the start of the game.
  const [fens, setFens] = useState<string[]>(() => {
    const c = new Chess()
    const list = [c.fen()]
    for (const san of setup.start.moves) {
      c.move(san)
      list.push(c.fen())
    }
    return list
  })
  const [sans, setSans] = useState<string[]>(() => [...setup.start.moves])
  const [thinking, setThinking] = useState(false)
  const [checking, setChecking] = useState(false)
  const [warning, setWarning] = useState<Warning | null>(null)
  const [note, setNote] = useState<MoveCheck | null>(null)
  const [hint, setHint] = useState<{ level: number; uci: string | null }>({ level: 0, uci: null })
  const [tally, setTally] = useState({ saved: 0, mistakes: 0, blunders: 0, best: 0, moves: 0 })
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])

  const fen = fens[fens.length - 1]
  const chess = useMemo(() => new Chess(fen), [fen])
  const myTurn = chess.turn() === me[0]
  const over = chess.isGameOver()

  // The coach moves whenever it is its turn.
  useEffect(() => {
    if (over || myTurn || warning || checking) return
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
  }, [fen, myTurn, over, warning, checking, strength])

  // Start checking your position early, so feedback and hints are quick.
  useEffect(() => {
    if (myTurn && !over) void evaluatePosition(fen)
  }, [fen, myTurn, over])

  async function onMove(uci: string) {
    const before = fen
    const c = new Chess(before)
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    setFens((f) => [...f, c.fen()])
    setSans((s) => [...s, m.san])
    setHint({ level: 0, uci: null })
    setNote(null)
    setChecking(true)
    const check = await checkMove(before, uci)
    if (!alive.current) return
    setChecking(false)
    if (setup.warn && check.classification === 'blunder') {
      setWarning({ check, fenBefore: before })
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

  function takeBack() {
    setFens((f) => f.slice(0, -1))
    setSans((s) => s.slice(0, -1))
    setTally((t) => ({ ...t, saved: t.saved + 1 }))
    setWarning(null)
  }

  function playAnyway() {
    if (!warning) return
    record(warning.check)
    setNote(warning.check)
    setWarning(null)
  }

  async function showHint() {
    const level = Math.min(hint.level + 1, 2)
    const { bestUci } = await evaluatePosition(fen)
    setHint({ level, uci: bestUci })
  }

  // Board decorations
  const arrows = []
  const squareStyles: Record<string, React.CSSProperties> = {}
  if (warning?.check.replyUci) {
    arrows.push({ startSquare: warning.check.replyUci.slice(0, 2), endSquare: warning.check.replyUci.slice(2, 4), color: RED })
  } else if (hint.uci && myTurn) {
    if (hint.level === 1) squareStyles[hint.uci.slice(0, 2)] = { background: 'rgba(60, 150, 60, 0.55)' }
    if (hint.level === 2) arrows.push({ startSquare: hint.uci.slice(0, 2), endSquare: hint.uci.slice(2, 4), color: GREEN })
  }

  const startPly = setup.start.moves.length
  let status: string
  if (chess.isCheckmate()) status = chess.turn() === me[0] ? 'Checkmate. The coach wins this one.' : 'Checkmate. You win!'
  else if (chess.isDraw()) status = 'The game is a draw.'
  else if (warning) status = 'Hold on.'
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
          <button onClick={onExit}>New game</button>
        </div>
      </header>

      <div className="viewer-body">
        <div>
          <PlayBoard
            id="coach-board"
            fen={fen}
            orientation={me}
            enabled={myTurn && !thinking && !checking && !warning && !over}
            onMove={(uci) => void onMove(uci)}
            arrows={arrows}
            squareStyles={squareStyles}
          />
          <div className="controls">
            <button onClick={() => void showHint()} disabled={!myTurn || over || !!warning || checking}>
              {hint.level === 0 ? 'Hint' : hint.level === 1 ? 'Show the move' : 'Hint shown'}
            </button>
          </div>
        </div>

        <div className="side">
          <div className={`card feedback ${warning ? 'blunder' : (note?.classification ?? '')}`}>
            <p>
              <strong>{status}</strong>
            </p>
            {warning && (
              <>
                <p>
                  <strong>{warning.check.san}</strong> is a blunder. Your opponent can answer with{' '}
                  <strong>{warning.check.replySan ?? 'a strong reply'}</strong> (red arrow). It would take you from{' '}
                  {scoreFor(warning.check.before, me)} to {scoreFor(warning.check.after, me)}.
                </p>
                <p className="muted small">Before you move, check what each of your opponent's captures and checks would do.</p>
                <div className="row">
                  <button className="primary" onClick={takeBack}>
                    Take it back
                  </button>
                  <button onClick={playAnyway}>Play it anyway</button>
                </div>
              </>
            )}
            {!warning && note && <Feedback note={note} />}
            {over && (
              <p className="muted">
                Your moves: {tally.moves} · best {tally.best} · mistakes {tally.mistakes} · blunders {tally.blunders} ·
                blunders caught and taken back {tally.saved}
              </p>
            )}
          </div>

          <div className="card">
            <h3>This game</h3>
            <p className="muted small">
              Best moves {tally.best} · mistakes {tally.mistakes} · blunders {tally.blunders} · taken back {tally.saved}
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
    return <p className="muted">Last move {note.san}: {PRAISE[note.classification]}</p>
  }
  const best = note.bestSan
  return (
    <p>
      Last move <strong>{note.san}</strong> was {note.classification === 'inaccuracy' ? 'an inaccuracy' : `a ${note.classification}`}.
      {best && (
        <>
          {' '}
          Better was <strong>{best}</strong>.
        </>
      )}
    </p>
  )
}
