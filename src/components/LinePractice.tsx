import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RepLine } from '../lib/repertoire'
import { PlayBoard } from './PlayBoard'

interface Props {
  line: RepLine
  /** Called once when the line is finished. `clean` means no wrong moves. */
  onDone: (clean: boolean) => void
  /** Whether this run counts for spaced repetition (lesson quizzes don't). */
  scheduled?: boolean
}

const RED = 'rgba(210, 50, 40, 0.85)'
const GREEN = 'rgba(60, 150, 60, 0.85)'

function plyLabel(ply: number, san: string): string {
  const n = Math.ceil(ply / 2)
  return ply % 2 ? `${n}. ${san}` : `${n}... ${san}`
}

/**
 * Quizzes you on a line: the app plays the other side's moves, and you have
 * to find yours. A wrong move shows the right one, which you then play.
 */
export function LinePractice({ line, onDone, scheduled = true }: Props) {
  // Positions before each move, and each move in UCI.
  const steps = useMemo(() => {
    const c = new Chess()
    return line.moves.map((san) => {
      const before = c.fen()
      const m = c.move(san)
      return { before, after: c.fen(), uci: m.from + m.to + (m.promotion ?? ''), san: m.san }
    })
  }, [line])

  const [ply, setPly] = useState(0) // moves played so far
  const [errors, setErrors] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null) // your wrong move, UCI
  const reported = useRef(false)

  const done = ply >= steps.length
  const fen = ply === 0 ? new Chess().fen() : steps[ply - 1].after
  const quizFrom = line.quizFrom ?? 0
  const setupPhase = ply < quizFrom
  const myTurn = !done && !setupPhase && new Chess(fen).turn() === line.color[0]

  // Play the other side's moves automatically, and every move before the quiz starts.
  useEffect(() => {
    if (done || myTurn) return
    const t = setTimeout(() => setPly((p) => p + 1), setupPhase ? 180 : ply === 0 ? 300 : 550)
    return () => clearTimeout(t)
  }, [done, myTurn, ply, setupPhase])

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true
      onDone(errors === 0)
    }
  }, [done, errors, onDone])

  function onMove(uci: string) {
    const expected = steps[ply]
    // Compare by SAN, so promotions and move order quirks don't matter.
    const san = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
    if (san === expected.san) {
      setWrong(null)
      setPly((p) => p + 1)
    } else {
      if (!wrong) setErrors((e) => e + 1)
      setWrong(uci)
    }
  }

  const arrows = []
  const squareStyles: Record<string, React.CSSProperties> = {}
  if (wrong) {
    arrows.push({ startSquare: wrong.slice(0, 2), endSquare: wrong.slice(2, 4), color: RED })
    arrows.push({ startSquare: steps[ply].uci.slice(0, 2), endSquare: steps[ply].uci.slice(2, 4), color: GREEN })
  } else if (ply > 0) {
    const last = steps[ply - 1].uci
    squareStyles[last.slice(0, 2)] = { background: 'rgba(255, 210, 60, 0.45)' }
    squareStyles[last.slice(2, 4)] = { background: 'rgba(255, 210, 60, 0.45)' }
  }

  const lastNote = ply > 0 ? line.notes[ply - 1] : null
  const expected = steps[ply]

  return (
    <div className="viewer-body">
      <div>
        <PlayBoard
          id="line-board"
          fen={fen}
          orientation={line.color}
          enabled={myTurn}
          onMove={onMove}
          arrows={arrows}
          squareStyles={squareStyles}
        />
      </div>
      <div className="side">
        <div className={`card feedback ${wrong ? 'blunder' : done ? (errors ? 'mistake' : 'best') : ''}`}>
          {done ? (
            <p>
              <strong>{errors === 0 ? 'Line complete, no mistakes!' : `Line complete with ${errors} wrong move${errors > 1 ? 's' : ''}.`}</strong>{' '}
              {scheduled && (errors === 0 ? 'It will come back in a few days.' : 'It will come back soon so you can try again.')}
            </p>
          ) : wrong ? (
            <>
              <p>
                <strong>Not this one.</strong> Your line plays <strong>{plyLabel(ply + 1, expected.san)}</strong> here (green arrow).
                Play it to continue.
              </p>
              {line.notes[ply] && <p className="muted">{line.notes[ply]}</p>}
            </>
          ) : myTurn ? (
            ply === quizFrom && line.prompt ? (
              <p>
                <strong>Your move.</strong> {line.prompt}
              </p>
            ) : (
              <p>
                <strong>Your move.</strong> What does your line play here?
              </p>
            )
          ) : setupPhase ? (
            <p className="muted">Setting up the position…</p>
          ) : (
            <p className="muted">Opponent is moving…</p>
          )}
          {!wrong && !setupPhase && ply > quizFrom && lastNote && (
            <p className="note">
              <strong>{plyLabel(ply, steps[ply - 1].san)}</strong> {lastNote}
            </p>
          )}
        </div>
        {ply > 0 && (
        <ol className="moves">
          {Array.from({ length: Math.ceil(ply / 2) }, (_, i) => (
            <li key={i}>
              {[0, 1].map((side) => {
                const idx = i * 2 + side
                if (idx >= ply) return null
                return (
                  <span key={side} className={`move ${idx === ply - 1 ? 'active' : ''}`}>
                    {steps[idx].san}
                  </span>
                )
              })}
            </li>
          ))}
        </ol>
        )}
      </div>
    </div>
  )
}
