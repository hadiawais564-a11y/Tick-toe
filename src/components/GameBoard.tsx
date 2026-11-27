import type {CellValue, Player, RuleVariant, WinResult} from '../game/ticTacToe';

interface GameBoardProps {
  board: readonly CellValue[];
  winResult: WinResult | null;
  isDraw: boolean;
  currentTurn: Player;
  disabled: boolean;
  variant: RuleVariant;
  oldestMarkIndex: number | null;
  lastMoveIndex: number | null;
  onCellClick: (index: number) => void;
}

function getLineCoordinates(line: [number, number, number]) {
  const [start, , end] = line;
  const startRow = Math.floor(start / 3);
  const startCol = start % 3;
  const endRow = Math.floor(end / 3);
  const endCol = end % 3;

  return {
    x1: startCol * 100 + 50,
    y1: startRow * 100 + 50,
    x2: endCol * 100 + 50,
    y2: endRow * 100 + 50,
  };
}

export function GameBoard({
  board,
  winResult,
  isDraw,
  currentTurn,
  disabled,
  variant,
  oldestMarkIndex,
  lastMoveIndex,
  onCellClick,
}: GameBoardProps) {
  const winningSet = new Set(winResult?.line ?? []);
  const lineCoords = winResult ? getLineCoordinates(winResult.line) : null;

  return (
    <div className="relative mx-auto w-full max-w-[420px] aspect-square select-none">
      <div
        role="grid"
        aria-label="Tic-Tac-Toe 3 by 3 board"
        className="grid grid-cols-3 grid-rows-3 gap-3 sm:gap-3.5 h-full w-full p-3.5 sm:p-4 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 shadow-sm"
      >
        {board.map((cell, idx) => {
          const isWinningCell = winningSet.has(idx);
          const isExpiring =
            variant === 'infinite' &&
            !winResult &&
            !isDraw &&
            oldestMarkIndex === idx &&
            cell === currentTurn;
          const isLastMove = lastMoveIndex === idx && cell !== null;
          const row = Math.floor(idx / 3) + 1;
          const col = (idx % 3) + 1;

          return (
            <button
              key={idx}
              type="button"
              role="gridcell"
              disabled={disabled || cell !== null}
              onClick={() => onCellClick(idx)}
              aria-label={`Row ${row}, Column ${col}${cell ? `, occupied by ${cell}` : ', empty'}`}
              className={[
                'group relative flex flex-col items-center justify-center rounded-xl min-h-[44px] min-w-[44px]',
                'transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100',
                cell === null && !disabled
                  ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/90 active:scale-[0.97] cursor-pointer shadow-xs border border-slate-200/80 dark:border-slate-700/70'
                  : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 cursor-default',
                isWinningCell
                  ? cell === 'X'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700/70'
                    : 'bg-sky-50 dark:bg-sky-950/50 border-sky-300 dark:border-sky-700/70'
                  : '',
                isExpiring
                  ? 'border-dashed border-amber-400 dark:border-amber-500/80'
                  : '',
                isLastMove && !isWinningCell && !isExpiring
                  ? 'ring-1 ring-slate-300 dark:ring-slate-600'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {cell === 'X' && (
                <svg
                  viewBox="0 0 80 80"
                  aria-hidden="true"
                  className={`w-[54%] h-[54%] text-rose-600 dark:text-rose-400 transition-opacity duration-150 ${
                    isExpiring ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <line
                    x1="18"
                    y1="18"
                    x2="62"
                    y2="62"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    className="animate-draw-stroke"
                  />
                  <line
                    x1="62"
                    y1="18"
                    x2="18"
                    y2="62"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    className="animate-draw-stroke"
                  />
                </svg>
              )}

              {cell === 'O' && (
                <svg
                  viewBox="0 0 80 80"
                  aria-hidden="true"
                  className={`w-[54%] h-[54%] text-sky-600 dark:text-sky-400 transition-opacity duration-150 ${
                    isExpiring ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <circle
                    cx="40"
                    cy="40"
                    r="23"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    className="animate-draw-stroke"
                  />
                </svg>
              )}

              {cell === null && !disabled && (
                <span
                  aria-hidden="true"
                  className={`font-display text-3xl sm:text-4xl font-bold opacity-0 group-hover:opacity-20 transition-opacity duration-150 ${
                    currentTurn === 'X'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  {currentTurn}
                </span>
              )}

              {isExpiring && (
                <span className="absolute bottom-1.5 text-[10px] font-medium tracking-tight text-amber-700 dark:text-amber-300">
                  Next out
                </span>
              )}
            </button>
          );
        })}
      </div>

      {lineCoords && winResult && (
        <svg
          viewBox="0 0 300 300"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full p-3.5 sm:p-4"
        >
          <line
            x1={lineCoords.x1}
            y1={lineCoords.y1}
            x2={lineCoords.x2}
            y2={lineCoords.y2}
            stroke={winResult.winner === 'X' ? '#E11D48' : '#0284C7'}
            strokeWidth="8"
            strokeLinecap="round"
            className="animate-win-line"
          />
        </svg>
      )}
    </div>
  );
}
