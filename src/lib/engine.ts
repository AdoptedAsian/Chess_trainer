// Thin wrapper around Stockfish running in a Web Worker.
// We ship the "lite, single-threaded" Stockfish 19 build from stockfish.js
// (public/engine/). It is ~1.9 MB, far stronger than any human, and runs on
// any static host because it needs no cross-origin isolation headers.

/** An engine evaluation from the side to move's point of view. */
export interface EngineEval {
  cp: number | null // centipawns, when there is no forced mate
  mate: number | null // moves to mate; negative means the side to move gets mated
  bestMove: string | null // UCI, e.g. "e2e4"
  depth: number
}

export type Evaluator = (fen: string, depth: number) => Promise<EngineEval>

/** Parses the score out of one UCI "info" line. Exported for tests. */
export function parseInfo(line: string): Omit<EngineEval, 'bestMove'> | null {
  if (!line.startsWith('info') || !line.includes(' score ')) return null
  if (/ multipv (?!1 )\d+/.test(line)) return null
  const depth = Number(/ depth (\d+)/.exec(line)?.[1] ?? 0)
  const cp = / score cp (-?\d+)/.exec(line)
  const mate = / score mate (-?\d+)/.exec(line)
  return {
    depth,
    cp: cp ? Number(cp[1]) : null,
    mate: mate ? Number(mate[1]) : null,
  }
}

export class Engine {
  private worker: Worker
  private ready: Promise<void>
  private chain: Promise<unknown> = Promise.resolve()
  private listener: ((line: string) => void) | null = null

  constructor(url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`) {
    this.worker = new Worker(url)
    this.worker.onmessage = (e: MessageEvent<string>) => this.listener?.(String(e.data))
    this.ready = this.command('uci', (l) => l === 'uciok').then(() =>
      this.command('isready', (l) => l === 'readyok'),
    ).then(() => undefined)
  }

  private command(cmd: string, done: (line: string) => boolean, onLine?: (line: string) => void): Promise<string> {
    return new Promise((resolve) => {
      this.listener = (line) => {
        onLine?.(line)
        if (done(line)) {
          this.listener = null
          resolve(line)
        }
      }
      this.worker.postMessage(cmd)
    })
  }

  /** Evaluates one position. Calls are queued, so it is safe to call many at once. */
  evaluate(fen: string, depth = 12): Promise<EngineEval> {
    const run = async (): Promise<EngineEval> => {
      await this.ready
      let last: Omit<EngineEval, 'bestMove'> = { cp: null, mate: null, depth: 0 }
      this.worker.postMessage(`position fen ${fen}`)
      const bestLine = await this.command(`go depth ${depth}`, (l) => l.startsWith('bestmove'), (l) => {
        const info = parseInfo(l)
        if (info) last = info
      })
      const best = bestLine.split(' ')[1]
      return { ...last, bestMove: best && best !== '(none)' ? best : null }
    }
    const result = this.chain.then(run, run)
    this.chain = result
    return result
  }

  newGame() {
    this.worker.postMessage('ucinewgame')
  }

  terminate() {
    this.worker.terminate()
  }
}

let shared: Engine | null = null

/** One engine for the whole app, started on first use. */
export function getEngine(): Engine {
  shared ??= new Engine()
  return shared
}
