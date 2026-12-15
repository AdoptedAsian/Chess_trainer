import { useEffect, useMemo, useState } from 'react'
import { loadReview } from '../lib/analysis'
import { loadBook, type Book } from '../lib/book'
import type { Game } from '../lib/chesscom'
import { LESSONS } from '../lib/lessons'
import {
  allLines,
  hideLine,
  isDue,
  loadRep,
  nextDueLabel,
  recordRun,
  removeLesson,
  type RepLine,
} from '../lib/repertoire'
import { LinePractice } from './LinePractice'

interface Props {
  games: Game[]
  onOpenLearn: () => void
}

function preview(line: RepLine): string {
  const parts: string[] = []
  line.moves.forEach((san, i) => {
    if (i % 2 === 0) parts.push(`${i / 2 + 1}.`)
    parts.push(san)
  })
  return parts.join(' ')
}

export function Repertoire({ games, onOpenLearn }: Props) {
  const [rep, setRep] = useState(loadRep)
  const [book, setBook] = useState<Book | null>(null)
  const [practice, setPractice] = useState<{ line: RepLine; queue: boolean; run: number } | null>(null)
  const [finished, setFinished] = useState<boolean | null>(null)

  useEffect(() => {
    void loadBook().then(setBook)
  }, [])

  const lines = useMemo(() => allLines(rep, games, book), [rep, games, book])
  const due = lines.filter((l) => isDue(rep, l.id))
  const fromGames = lines.filter((l) => l.source === 'game')
  const reviewedAny = games.some((g) => loadReview(g.id))

  function start(line: RepLine, queue: boolean) {
    setFinished(null)
    setPractice({ line, queue, run: Date.now() })
  }

  function nextDue(): RepLine | undefined {
    return due.find((l) => l.id !== practice?.line.id)
  }

  if (practice) {
    const next = nextDue()
    return (
      <section className="viewer">
        <header className="viewer-header">
          <div>
            <h2>{practice.line.name}</h2>
            <p className="muted">
              You play {practice.line.color}
              {practice.line.detail ? ` · ${practice.line.detail}` : ''}
              {practice.queue ? ` · ${due.length} due` : ''}
            </p>
          </div>
          <div className="viewer-actions">
            <button onClick={() => setPractice(null)}>Back to repertoire</button>
          </div>
        </header>
        <LinePractice
          key={practice.run}
          line={practice.line}
          onDone={(clean) => {
            setRep(recordRun(practice.line.id, clean))
            setFinished(clean)
          }}
        />
        {finished !== null && (
          <div className="row">
            {!finished && (
              <button onClick={() => start(practice.line, practice.queue)}>Try this line again</button>
            )}
            {practice.queue && next ? (
              <button className="primary" onClick={() => start(next, true)}>
                Next due line
              </button>
            ) : (
              <button className="primary" onClick={() => setPractice(null)}>
                {practice.queue ? 'All due lines done' : 'Back to repertoire'}
              </button>
            )}
          </div>
        )}
      </section>
    )
  }

  const lessonIds = rep.lessons
  return (
    <section>
      <h2>Your repertoire</h2>
      <p className="muted">
        The lines you want to know by heart. The app plays the other side and you find your moves. Lines you get right
        come back after 1, 3, 7, 14 and 30 days. Lines you miss come back right away.
      </p>

      <section className="card review-all">
        {lines.length === 0 ? (
          <p>No lines yet. Add an opening from the Learn tab, or review your games to get lines from your own mistakes.</p>
        ) : due.length > 0 ? (
          <>
            <p>
              <strong>{due.length}</strong> of {lines.length} lines are due.
            </p>
            <button className="primary" onClick={() => start(due[0], true)}>
              Practice due lines
            </button>
          </>
        ) : (
          <p>All {lines.length} lines are done for now. Come back tomorrow.</p>
        )}
      </section>

      <h3 className="group">From your games</h3>
      <p className="muted small">
        Built automatically from reviewed games: your game up to your first opening inaccuracy or worse, then the engine's
        better move.
      </p>
      {!reviewedAny ? (
        <p className="muted">Review your games on the Games tab first.</p>
      ) : fromGames.length === 0 ? (
        <p className="muted">No opening slips found in your reviewed games. Nice!</p>
      ) : (
        <LineTable lines={fromGames} rep={rep} onPractice={(l) => start(l, false)} onRemove={(l) => setRep(hideLine(l.id))} />
      )}

      <h3 className="group">From lessons</h3>
      {lessonIds.length === 0 ? (
        <p className="muted">
          None yet.{' '}
          <button className="link" onClick={onOpenLearn}>
            Pick an opening in Learn
          </button>
          .
        </p>
      ) : (
        lessonIds.map((id) => {
          const lesson = LESSONS.find((l) => l.id === id)
          if (!lesson) return null
          return (
            <div key={id} className="lesson-block">
              <div className="row spread">
                <strong>{lesson.title}</strong>
                <button onClick={() => setRep(removeLesson(id))}>Remove</button>
              </div>
              <LineTable
                lines={lines.filter((l) => l.lessonId === id)}
                rep={rep}
                onPractice={(l) => start(l, false)}
              />
            </div>
          )
        })
      )}
    </section>
  )
}

function LineTable({
  lines,
  rep,
  onPractice,
  onRemove,
}: {
  lines: RepLine[]
  rep: ReturnType<typeof loadRep>
  onPractice: (l: RepLine) => void
  onRemove?: (l: RepLine) => void
}) {
  return (
    <table className="lines">
      <thead>
        <tr>
          <th>Line</th>
          <th>Color</th>
          <th>Next</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id}>
            <td>
              <div>{l.name.replace(/^.*?: /, l.source === 'lesson' ? '' : '$&')}</div>
              <div className="muted small mono">{preview(l)}</div>
            </td>
            <td className="cap">{l.color}</td>
            <td className={isDue(rep, l.id) ? 'due' : 'muted'}>{nextDueLabel(rep, l.id)}</td>
            <td className="actions">
              <button onClick={() => onPractice(l)}>Practice</button>
              {onRemove && (
                <button className="link" onClick={() => onRemove(l)} title="Remove this line">
                  Remove
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
