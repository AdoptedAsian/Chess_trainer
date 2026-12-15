import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { loadBook, type Book } from '../lib/book'
import { LESSONS, parseLine, type Lesson } from '../lib/lessons'
import { addLesson, lessonLines, loadRep, removeLesson } from '../lib/repertoire'
import { LinePractice } from './LinePractice'

export function Learn() {
  const [open, setOpen] = useState<Lesson | null>(null)
  const [rep, setRep] = useState(loadRep)

  if (open) {
    return (
      <LessonView
        lesson={open}
        inRepertoire={rep.lessons.includes(open.id)}
        onToggleRepertoire={() => setRep(rep.lessons.includes(open.id) ? removeLesson(open.id) : addLesson(open.id))}
        onBack={() => setOpen(null)}
      />
    )
  }

  const groups = [...new Set(LESSONS.map((l) => l.against))]
  return (
    <section>
      <h2>Learn openings</h2>
      <p className="muted">
        Step through each opening move by move, with a note on why each move is played. Then quiz yourself, and add the
        opening to your repertoire to drill it with spaced repetition.
      </p>
      {groups.map((g) => (
        <div key={g}>
          <h3 className="group">{g}</h3>
          <div className="lesson-grid">
            {LESSONS.filter((l) => l.against === g).map((l) => (
              <div className="card lesson-card" key={l.id}>
                <h3>{l.title}</h3>
                <p className="muted small">{l.summary}</p>
                <p className="small">{l.lines.length} lines</p>
                <div className="row">
                  <button className="primary" onClick={() => setOpen(l)}>
                    Start lesson
                  </button>
                  {rep.lessons.includes(l.id) ? (
                    <span className="muted small in-rep">✓ In your repertoire</span>
                  ) : (
                    <button onClick={() => setRep(addLesson(l.id))}>Add to repertoire</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

function LessonView({
  lesson,
  inRepertoire,
  onToggleRepertoire,
  onBack,
}: {
  lesson: Lesson
  inRepertoire: boolean
  onToggleRepertoire: () => void
  onBack: () => void
}) {
  const [lineIdx, setLineIdx] = useState(0)
  const [ply, setPly] = useState(0)
  const [quiz, setQuiz] = useState<'off' | 'on' | 'done'>('off')
  const [quizRun, setQuizRun] = useState(0)
  const [book, setBook] = useState<Book | null>(null)
  useEffect(() => {
    void loadBook().then(setBook)
  }, [])

  const line = lesson.lines[lineIdx]
  const repLine = useMemo(() => lessonLines(lesson.id)[lineIdx], [lesson.id, lineIdx])
  const moves = useMemo(() => parseLine(line.text), [line])
  const steps = useMemo(() => {
    const c = new Chess()
    const list = [{ fen: c.fen(), uci: '' }]
    for (const m of moves) {
      const mv = c.move(m.san)
      list.push({ fen: c.fen(), uci: mv.from + mv.to })
    }
    return list
  }, [moves])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (quiz !== 'off') return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length, quiz])

  function selectLine(i: number) {
    setLineIdx(i)
    setPly(0)
    setQuiz('off')
  }

  const current = ply > 0 ? moves[ply - 1] : null
  const openingName = book ? (book.name(steps[ply].fen) ?? null) : null
  const squareStyles: Record<string, React.CSSProperties> = {}
  if (ply > 0) {
    const u = steps[ply].uci
    squareStyles[u.slice(0, 2)] = { background: 'rgba(255, 210, 60, 0.45)' }
    squareStyles[u.slice(2, 4)] = { background: 'rgba(255, 210, 60, 0.45)' }
  }

  return (
    <section className="viewer">
      <header className="viewer-header">
        <div>
          <h2>{lesson.title}</h2>
          <p className="muted">
            You play {lesson.color} · {lesson.against.replace(/^As (White|Black) ?/, '') || 'any first move'}
          </p>
        </div>
        <div className="viewer-actions">
          <button onClick={onToggleRepertoire}>{inRepertoire ? '✓ In your repertoire' : 'Add to repertoire'}</button>
          <button onClick={onBack}>All lessons</button>
        </div>
      </header>

      <div className="chapter-tabs">
        {lesson.lines.map((l, i) => (
          <button key={l.id} className={i === lineIdx ? 'tab active' : 'tab'} onClick={() => selectLine(i)}>
            {i + 1}. {l.name}
          </button>
        ))}
      </div>

      {quiz !== 'off' ? (
        <>
          <LinePractice key={`${line.id}-${quizRun}`} line={repLine} scheduled={false} onDone={() => setQuiz('done')} />
          <div className="row">
            <button onClick={() => setQuiz('off')}>Back to the lesson</button>
            {quiz === 'done' && (
              <button
                onClick={() => {
                  setQuizRun((r) => r + 1)
                  setQuiz('on')
                }}
              >
                Quiz me again
              </button>
            )}
            {quiz === 'done' && lineIdx < lesson.lines.length - 1 && (
              <button className="primary" onClick={() => selectLine(lineIdx + 1)}>
                Next line
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="viewer-body">
          <div>
            <Chessboard
              options={{
                id: 'lesson-board',
                position: steps[ply].fen,
                boardOrientation: lesson.color,
                allowDragging: false,
                squareStyles,
              }}
            />
            <div className="controls">
              <button onClick={() => setPly(0)} aria-label="Start">⏮</button>
              <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Previous move">◀</button>
              <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))} aria-label="Next move">▶</button>
              <button onClick={() => setPly(moves.length)} aria-label="End">⏭</button>
            </div>
          </div>
          <div className="side">
            <div className="card feedback">
              {current ? (
                <>
                  <p>
                    <strong>
                      {Math.ceil(ply / 2)}
                      {ply % 2 ? '. ' : '... '}
                      {current.shown}
                    </strong>
                  </p>
                  {current.note ? (
                    <p>{current.note}</p>
                  ) : (
                    <p className="muted">{ply % 2 ? 'White' : 'Black'} plays {current.shown}.</p>
                  )}
                </>
              ) : (
                <p>Press ▶ or the right arrow key to step through the moves.</p>
              )}
              {openingName && <p className="muted small">Opening: {openingName}</p>}
              {ply === moves.length && (
                <div className="row">
                  <button className="primary" onClick={() => setQuiz('on')}>
                    Quiz me on this line
                  </button>
                </div>
              )}
            </div>

            <div className="card">
              <h3>Key ideas</h3>
              <ul className="ideas">
                {lesson.ideas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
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
                        className={`move ${ply === idx + 1 ? 'active' : ''} ${moves[idx].note ? 'has-note' : ''}`}
                        onClick={() => setPly(idx + 1)}
                      >
                        {moves[idx].shown}
                      </button>
                    )
                  })}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  )
}
