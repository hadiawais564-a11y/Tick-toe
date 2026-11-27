export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type GameMode = 'bot' | 'local';
export type Difficulty = 'casual' | 'tactical' | 'unbeatable';
export type RuleVariant = 'classic' | 'infinite';

export interface WinResult {
  winner: Player;
  line: [number, number, number];
}

export const WINNING_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkWinner(board: readonly CellValue[]): WinResult | null {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    const val = board[a];
    if (val && val === board[b] && val === board[c]) {
      return {winner: val, line};
    }
  }
  return null;
}

export function isBoardFull(board: readonly CellValue[]): boolean {
  return board.every((cell) => cell !== null);
}

export function getAvailableMoves(board: readonly CellValue[]): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

/**
 * Applies a move on the board. In 'infinite' (3-Mark) mode, each player may hold
 * at most 3 marks on the board; placing a 4th automatically removes their oldest mark.
 */
export function applyMove(
  board: readonly CellValue[],
  queues: {X: number[]; O: number[]},
  index: number,
  player: Player,
  variant: RuleVariant,
): {
  nextBoard: CellValue[];
  nextQueues: {X: number[]; O: number[]};
  removedIndex: number | null;
} {
  const nextBoard = [...board];
  const nextQueues = {
    X: [...queues.X],
    O: [...queues.O],
  };
  let removedIndex: number | null = null;

  if (variant === 'infinite' && nextQueues[player].length >= 3) {
    const oldest = nextQueues[player].shift();
    if (oldest !== undefined) {
      nextBoard[oldest] = null;
      removedIndex = oldest;
    }
  }

  nextBoard[index] = player;
  nextQueues[player].push(index);

  return {nextBoard, nextQueues, removedIndex};
}

function findImmediateWinningMove(
  board: readonly CellValue[],
  queues: {X: number[]; O: number[]},
  player: Player,
  variant: RuleVariant,
): number | null {
  for (const idx of getAvailableMoves(board)) {
    const {nextBoard} = applyMove(board, queues, idx, player, variant);
    if (checkWinner(nextBoard)?.winner === player) {
      return idx;
    }
  }
  return null;
}

function minimaxClassic(
  board: CellValue[],
  depth: number,
  isMaximizing: boolean,
  botPlayer: Player,
  humanPlayer: Player,
  alpha: number,
  beta: number,
): number {
  const win = checkWinner(board);
  if (win) {
    return win.winner === botPlayer ? 10 - depth : depth - 10;
  }
  if (isBoardFull(board)) {
    return 0;
  }

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = botPlayer;
        const score = minimaxClassic(
          board,
          depth + 1,
          false,
          botPlayer,
          humanPlayer,
          alpha,
          beta,
        );
        board[i] = null;
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanPlayer;
        const score = minimaxClassic(
          board,
          depth + 1,
          true,
          botPlayer,
          humanPlayer,
          alpha,
          beta,
        );
        board[i] = null;
        best = Math.min(best, score);
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function evaluateInfiniteBoard(
  board: readonly CellValue[],
  botPlayer: Player,
  humanPlayer: Player,
): number {
  let score = 0;
  for (const [a, b, c] of WINNING_LINES) {
    const cells = [board[a], board[b], board[c]];
    const botCount = cells.filter((v) => v === botPlayer).length;
    const humanCount = cells.filter((v) => v === humanPlayer).length;
    if (botCount === 2 && humanCount === 0) score += 3;
    if (humanCount === 2 && botCount === 0) score -= 3;
  }
  if (board[4] === botPlayer) score += 1;
  if (board[4] === humanPlayer) score -= 1;
  return score;
}

function minimaxInfinite(
  board: CellValue[],
  queues: {X: number[]; O: number[]},
  depth: number,
  maxDepth: number,
  isMaximizing: boolean,
  botPlayer: Player,
  humanPlayer: Player,
  alpha: number,
  beta: number,
): number {
  const win = checkWinner(board);
  if (win) {
    return win.winner === botPlayer ? 50 - depth : depth - 50;
  }
  if (depth >= maxDepth) {
    return evaluateInfiniteBoard(board, botPlayer, humanPlayer);
  }

  const moves = getAvailableMoves(board);
  if (isMaximizing) {
    let best = -Infinity;
    for (const idx of moves) {
      const {nextBoard, nextQueues} = applyMove(
        board,
        queues,
        idx,
        botPlayer,
        'infinite',
      );
      const score = minimaxInfinite(
        nextBoard,
        nextQueues,
        depth + 1,
        maxDepth,
        false,
        botPlayer,
        humanPlayer,
        alpha,
        beta,
      );
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const idx of moves) {
      const {nextBoard, nextQueues} = applyMove(
        board,
        queues,
        idx,
        humanPlayer,
        'infinite',
      );
      const score = minimaxInfinite(
        nextBoard,
        nextQueues,
        depth + 1,
        maxDepth,
        true,
        botPlayer,
        humanPlayer,
        alpha,
        beta,
      );
      best = Math.min(best, score);
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBotMove(
  board: readonly CellValue[],
  queues: {X: number[]; O: number[]},
  botPlayer: Player,
  difficulty: Difficulty,
  variant: RuleVariant,
): number | null {
  const available = getAvailableMoves(board);
  if (available.length === 0) return null;

  const humanPlayer: Player = botPlayer === 'X' ? 'O' : 'X';

  if (difficulty === 'casual') {
    // 35% chance to take an obvious win, otherwise random
    if (Math.random() < 0.35) {
      const winMove = findImmediateWinningMove(board, queues, botPlayer, variant);
      if (winMove !== null) return winMove;
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  if (difficulty === 'tactical') {
    const winMove = findImmediateWinningMove(board, queues, botPlayer, variant);
    if (winMove !== null) return winMove;

    const blockMove = findImmediateWinningMove(board, queues, humanPlayer, variant);
    if (blockMove !== null) return blockMove;

    if (board[4] === null && Math.random() < 0.7) return 4;
    const corners = [0, 2, 6, 8].filter((idx) => board[idx] === null);
    if (corners.length > 0 && Math.random() < 0.7) {
      return corners[Math.floor(Math.random() * corners.length)];
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // Unbeatable mode
  if (variant === 'classic') {
    // Fast opening optimization for empty board
    if (available.length === 9) {
      const openings = [0, 2, 4, 6, 8];
      return openings[Math.floor(Math.random() * openings.length)];
    }
    let bestScore = -Infinity;
    let bestMoves: number[] = [];
    const copy = [...board];
    for (const idx of available) {
      copy[idx] = botPlayer;
      const score = minimaxClassic(
        copy,
        0,
        false,
        botPlayer,
        humanPlayer,
        -Infinity,
        Infinity,
      );
      copy[idx] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  } else {
    // Infinite 3-mark variant: depth-limited alpha-beta search (depth 5)
    let bestScore = -Infinity;
    let bestMoves: number[] = [];
    for (const idx of available) {
      const {nextBoard, nextQueues} = applyMove(
        board,
        queues,
        idx,
        botPlayer,
        'infinite',
      );
      const score = minimaxInfinite(
        nextBoard,
        nextQueues,
        1,
        5,
        false,
        botPlayer,
        humanPlayer,
        -Infinity,
        Infinity,
      );
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }
}
