// Checks every lesson: all moves legal, and (with --engine) none of the
// learner's moves loses much according to Stockfish.
// Run: node --experimental-strip-types scripts/check-lessons.mts [--engine /path/to/stockfish/package]
import { Chess } from 'chess.js'
import { createRequire } from 'node:module'
import { LESSONS, parseLine } from '../src/lib/lessons.ts'

let failures = 0
for (const lesson of LESSONS) {
  for (const line of lesson.lines) {
    const chess = new Chess()
    for (const [i, m] of parseLine(line.text).entries()) {
      try {
        chess.move(m.san)
      } catch {
        console.log(`ILLEGAL ${line.id} ply ${i + 1}: ${m.san}`)
        failures++
        break
      }
    }
  }
}
console.log(failures ? `${failures} illegal lines` : 'All lesson moves are legal.')

const enginePath = process.argv[process.argv.indexOf('--engine') + 1]
if (process.argv.includes('--engine') && enginePath) {
  const require = createRequire(import.meta.url)
  let listener: ((l: string) => void) | null = null
  const sf = require(enginePath)('lite-single', (l: string) => listener?.(l))
  const send = (cmds: string[], done: (l: string) => boolean, on?: (l: string) => void) =>
    new Promise<string>((res) => {
      listener = (l) => {
        on?.(l)
        if (done(l)) {
          listener = null
          res(l)
        }
      }
      for (const c of cmds) sf.processCommand(c)
    })
  await send(['uci'], (l) => l === 'uciok')
  const evalFen = async (fen: string) => {
    let cp = 0
    await send([`position fen ${fen}`, 'go depth 16'], (l) => l.startsWith('bestmove'), (l) => {
      const m = / score (cp|mate) (-?\d+)/.exec(l)
      if (m) cp = m[1] === 'cp' ? Number(m[2]) : Math.sign(Number(m[2])) * 10000
    })
    return cp // side to move
  }
  const wc = (cp: number) => 2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1
  for (const lesson of LESSONS) {
    for (const line of lesson.lines) {
      const chess = new Chess()
      const report: string[] = []
      for (const m of parseLine(line.text)) {
        const mover = chess.turn() === 'w' ? 'white' : 'black'
        const before = await evalFen(chess.fen())
        chess.move(m.san)
        const after = -(await evalFen(chess.fen()))
        const loss = wc(before) - wc(after)
        if (mover === lesson.color && loss >= 0.08) report.push(`${m.san} loses ${loss.toFixed(2)} (${before} -> ${after})`)
      }
      const final = await evalFen(chess.fen())
      const forLearner = (chess.turn() === lesson.color[0] ? 1 : -1) * final
      console.log(`${line.id}: final ${forLearner > 0 ? '+' : ''}${(forLearner / 100).toFixed(2)} for learner${report.length ? ' | ' + report.join('; ') : ''}`)
    }
  }
  process.exit(0)
}
