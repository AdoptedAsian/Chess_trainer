// Builds public/openings.json from the Lichess opening list in data/openings/*.tsv.
// Source: https://github.com/lichess-org/chess-openings (CC0, public domain).
// Run with: node --experimental-strip-types scripts/build-openings.mts
import { Chess } from 'chess.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { positionKey } from '../src/lib/bookHash.ts'

const names: string[] = []
const nameIndex = new Map<string, number>()
// position key -> index into names, or -1 for "in book but not named"
const positions: Record<string, number> = {}

for (const file of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(new URL(`../data/openings/${file}.tsv`, import.meta.url), 'utf8').trim().split('\n').slice(1)
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t')
    const chess = new Chess()
    const sans = pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/)
    for (const san of sans) {
      chess.move(san)
      const key = positionKey(chess.fen())
      if (!(key in positions)) positions[key] = -1
    }
    const label = `${eco} ${name}`
    let idx = nameIndex.get(label)
    if (idx === undefined) {
      idx = names.length
      names.push(label)
      nameIndex.set(label, idx)
    }
    positions[positionKey(chess.fen())] = idx
  }
}

writeFileSync(new URL('../public/openings.json', import.meta.url), JSON.stringify({ names, positions }))
console.log(`${names.length} names, ${Object.keys(positions).length} positions`)
