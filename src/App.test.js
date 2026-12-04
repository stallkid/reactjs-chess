import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import App from './App';
import Board, {
  getCheckStatus,
  isKingInCheck,
  isLegalMove,
  isSquareAttacked,
  isValidMove
} from './Board/Board';

test('renders the chess board', () => {
  const { container } = render(<App />);
  expect(container.querySelectorAll('.chess-field')).toHaveLength(64);
});

test('highlights legal pawn moves while dragging and clears them afterward', () => {
  const { container } = render(<App />);
  const pawn = container.querySelector('#a2-placeholder');
  const dataTransfer = { setData: jest.fn() };

  fireEvent.dragStart(pawn, { dataTransfer });

  expect(container.querySelector('#a3')).toHaveClass('move-highlight');
  expect(container.querySelector('#a4')).toHaveClass('move-highlight');
  expect(container.querySelector('#b3')).not.toHaveClass('move-highlight');

  fireEvent.dragEnd(pawn);
  expect(container.querySelector('#a3')).not.toHaveClass('move-highlight');
  expect(container.querySelector('#a4')).not.toHaveClass('move-highlight');
});

test('highlights capturable enemy pieces in red while dragging', () => {
  const boardRef = React.createRef();
  const { container } = render(<Board ref={boardRef} />);
  const silverRook = boardRef.current.state.silverPieces.find(piece => piece.position === 'a1');
  const silverKing = boardRef.current.state.silverPieces.find(piece => piece.type === 'king');
  const goldenPawn = boardRef.current.state.goldenPieces.find(piece => piece.position === 'a7');
  const goldenKing = boardRef.current.state.goldenPieces.find(piece => piece.type === 'king');

  boardRef.current.setState({
    silverPieces: [silverRook, silverKing],
    goldenPieces: [{ ...goldenPawn, position: 'a4' }, goldenKing]
  });

  const rook = container.querySelector('#a1-placeholder');
  fireEvent.dragStart(rook, { dataTransfer: { setData: jest.fn() } });

  expect(container.querySelector('#a4-piece')).toHaveClass('chess-piece-capturable');

  fireEvent.dragEnd(rook);
  expect(container.querySelector('#a4-piece')).not.toHaveClass('chess-piece-capturable');
});

test('alternates turns after valid moves and prevents moving twice', () => {
  const { container } = render(<Board />);
  const dataTransfer = {
    setData: jest.fn(),
    getData: jest.fn()
  };
  const silverPawn = container.querySelector('#a2-placeholder');

  dataTransfer.getData.mockReturnValue('a2');
  fireEvent.dragStart(silverPawn, { dataTransfer });
  fireEvent.drop(container.querySelector('#a4'), { dataTransfer });

  expect(container.querySelector('.turn-indicator')).toHaveTextContent('Dourado');
  expect(container.querySelector('#a4-placeholder')).toBeInTheDocument();

  dataTransfer.getData.mockReturnValue('a4');
  const movedSilverPawn = container.querySelector('#a4-placeholder');
  fireEvent.dragStart(movedSilverPawn, { dataTransfer });
  fireEvent.drop(container.querySelector('#a3'), { dataTransfer });

  expect(container.querySelector('#a4-placeholder')).toBeInTheDocument();
  expect(container.querySelector('#a3-placeholder')).toBeNull();
  expect(container.querySelector('.turn-indicator')).toHaveTextContent('Dourado');

  dataTransfer.getData.mockReturnValue('a7');
  const goldenPawn = container.querySelector('#a7-placeholder');
  fireEvent.dragStart(goldenPawn, { dataTransfer });
  fireEvent.drop(container.querySelector('#a6'), { dataTransfer });

  expect(container.querySelector('#a6-placeholder')).toBeInTheDocument();
  expect(container.querySelector('.turn-indicator')).toHaveTextContent('Prata');
});

test('validates movement and blocking for every piece type', () => {
  expect(isValidMove({ type: 'pawn', style: 'chess-piece-silver' }, 'a2', 'a4', [])).toBe(true);
  expect(isValidMove({ type: 'pawn', style: 'chess-piece-silver' }, 'a2', 'a5', [])).toBe(false);
  expect(isValidMove({ type: 'pawn', style: 'chess-piece-gold' }, 'a7', 'a6', [])).toBe(true);
  expect(isValidMove({ type: 'rook', style: 'chess-piece-silver' }, 'a1', 'a4', [])).toBe(true);
  expect(isValidMove({ type: 'bishop', style: 'chess-piece-silver' }, 'c1', 'f4', [])).toBe(true);
  expect(isValidMove({ type: 'knight', style: 'chess-piece-silver' }, 'b1', 'c3', [])).toBe(true);
  expect(isValidMove({ type: 'queen', style: 'chess-piece-silver' }, 'd1', 'h5', [])).toBe(true);
  expect(isValidMove({ type: 'king', style: 'chess-piece-silver' }, 'e1', 'f2', [])).toBe(true);

  const blockingPiece = { position: 'a2', type: 'pawn', style: 'chess-piece-gold' };
  expect(isValidMove({ type: 'rook', style: 'chess-piece-silver' }, 'a1', 'a4', [blockingPiece])).toBe(false);
});

test('allows the bishop to move diagonally, but not through pieces', () => {
  const bishop = { type: 'bishop', style: 'chess-piece-silver' };
  const enemyPawn = { position: 'f4', type: 'pawn', style: 'chess-piece-gold' };
  const blockingPawn = { position: 'e3', type: 'pawn', style: 'chess-piece-gold' };

  expect(isValidMove(bishop, 'c1', 'f4', [enemyPawn])).toBe(true);
  expect(isValidMove(bishop, 'c1', 'f4', [blockingPawn])).toBe(false);
  expect(isValidMove(bishop, 'c1', 'c4', [])).toBe(false);
});

test('detects check from a rook and pawn attacks on empty squares', () => {
  const pieces = [
    { position: 'e1', type: 'king', style: 'chess-piece-silver' },
    { position: 'e8', type: 'rook', style: 'chess-piece-gold' },
    { position: 'a8', type: 'king', style: 'chess-piece-gold' },
    { position: 'a2', type: 'pawn', style: 'chess-piece-silver' }
  ];

  expect(isKingInCheck('silver', pieces)).toBe(true);
  expect(isSquareAttacked('b3', 'chess-piece-silver', pieces)).toBe(true);
  expect(isSquareAttacked('a3', 'chess-piece-silver', pieces)).toBe(false);
});

test('does not allow a move that leaves its king in check', () => {
  const pieces = [
    { position: 'e1', type: 'king', style: 'chess-piece-silver' },
    { position: 'e2', type: 'rook', style: 'chess-piece-silver' },
    { position: 'e8', type: 'rook', style: 'chess-piece-gold' },
    { position: 'a8', type: 'king', style: 'chess-piece-gold' }
  ];

  expect(isLegalMove(pieces[1], 'e2', 'f2', pieces)).toBe(false);
  expect(isLegalMove(pieces[0], 'e1', 'd1', pieces)).toBe(true);
  expect(isValidMove(
    { type: 'rook', style: 'chess-piece-silver' },
    'e2',
    'e8',
    [{ position: 'e8', type: 'king', style: 'chess-piece-gold' }]
  )).toBe(false);
});

test('detects checkmate when the king has no legal escape', () => {
  const pieces = [
    { position: 'h8', type: 'king', style: 'chess-piece-gold' },
    { position: 'g7', type: 'queen', style: 'chess-piece-silver' },
    { position: 'f6', type: 'king', style: 'chess-piece-silver' }
  ];

  expect(getCheckStatus('gold', pieces, ['h8', 'g8', 'h7', 'g7'])).toBe('checkmate');

  const withDefender = [
    ...pieces,
    { position: 'g1', type: 'rook', style: 'chess-piece-gold' }
  ];
  expect(getCheckStatus('gold', withDefender,
    ['h8', 'g8', 'h7', 'g7', 'g1'])).toBe('check');
});

test('ends the game and announces the winner after a checkmate move', () => {
  const boardRef = React.createRef();
  const { container } = render(<Board ref={boardRef} />);
  const silverKing = boardRef.current.state.silverPieces.find(piece => piece.type === 'king');
  const silverQueen = boardRef.current.state.silverPieces.find(piece => piece.type === 'queen');
  const goldenKing = boardRef.current.state.goldenPieces.find(piece => piece.type === 'king');

  boardRef.current.setState({
    silverPieces: [
      { ...silverKing, position: 'f6' },
      { ...silverQueen, position: 'g6' }
    ],
    goldenPieces: [{ ...goldenKing, position: 'h8' }],
    currentTurn: 'silver',
    gameStatus: 'playing'
  });

  const dataTransfer = {
    setData: jest.fn(),
    getData: jest.fn(() => 'g6')
  };
  fireEvent.dragStart(container.querySelector('#g6-placeholder'), { dataTransfer });
  fireEvent.drop(container.querySelector('#g7'), { dataTransfer });

  expect(container.querySelector('.turn-indicator')).toHaveTextContent(
    'Xeque-mate! Prata venceu.'
  );
  expect(container.querySelector('#h8-placeholder')).toHaveAttribute('draggable', 'false');
});

test('places king and queen on standard starting squares', () => {
  const board = new Board({});
  expect(board.state.silverPieces.find(piece => piece.type === 'king').position).toBe('e1');
  expect(board.state.silverPieces.find(piece => piece.type === 'queen').position).toBe('d1');
  expect(board.state.goldenPieces.find(piece => piece.type === 'king').position).toBe('e8');
  expect(board.state.goldenPieces.find(piece => piece.type === 'queen').position).toBe('d8');
});
