import { Chess, type Square } from 'chess.js'
import { useState } from 'react'
import { Chessboard } from 'react-chessboard'

type Arrow = { startSquare: string; endSquare: string; color: string }

interface Props {
  id: string
  fen: string
  orientation: 'white' | 'black'
  /** Whether you may move right now. */
  enabled: boolean
  /** Called with a legal move in UCI form (always promotes to a queen). */
  onMove: (uci: string) => void
  arrows?: Arrow[]
  squareStyles?: Record<string, React.CSSProperties>
}

/** A board you can play on by dragging or by clicking a piece and then a square. */
export function PlayBoard({ id, fen, orientation, enabled, onMove, arrows = [], squareStyles = {} }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const chess = new Chess(fen)
  const myTurn = chess.turn() === orientation[0]

  function tryMove(from: string, to: string): boolean {
    if (!enabled || !myTurn) return false
    const legal = chess.moves({ square: from as Square, verbose: true }).find((m) => m.to === to)
    if (!legal) return false
    setSelected(null)
    onMove(legal.from + legal.to + (legal.promotion ? 'q' : ''))
    return true
  }

  function onSquareClick(square: string, hasOwnPiece: boolean) {
    if (!enabled || !myTurn) return
    if (selected && tryMove(selected, square)) return
    setSelected(hasOwnPiece ? square : null)
  }

  const styles: Record<string, React.CSSProperties> = { ...squareStyles }
  if (selected) {
    styles[selected] = { ...styles[selected], background: 'rgba(255, 210, 60, 0.55)' }
    for (const m of chess.moves({ square: selected as Square, verbose: true })) {
      styles[m.to] = {
        ...styles[m.to],
        backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.25) 22%, transparent 24%)',
      }
    }
  }

  return (
    <Chessboard
      options={{
        id,
        position: fen,
        boardOrientation: orientation,
        allowDragging: enabled && myTurn,
        canDragPiece: ({ piece }) => piece.pieceType[0] === orientation[0],
        onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? tryMove(sourceSquare, targetSquare) : false),
        onSquareClick: ({ piece, square }) => onSquareClick(square, !!piece && piece.pieceType[0] === orientation[0]),
        arrows,
        squareStyles: styles,
      }}
    />
  )
}
