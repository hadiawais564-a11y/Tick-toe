import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Bot,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {AndroidDownloadsSection} from './components/AndroidDownloadsSection';
import {GameBoard} from './components/GameBoard';
import {
  playDrawSound,
  playMoveSound,
  playResetSound,
  playWinSound,
} from './game/sound';
import {
  applyMove,
  checkWinner,
  chooseBotMove,
  isBoardFull,
  type CellValue,
  type Difficulty,
  type GameMode,
  type Player,
  type RuleVariant,
} from './game/ticTacToe';

interface ScoreState {
  xWins: number;
  oWins: number;
  draws: number;
  streak: number;
}

interface MatchRecord {
  id: string;
  outcome: 'X' | 'O' | 'DRAW';
  mode: GameMode;
  variant: RuleVariant;
  difficulty: Difficulty;
  moves: number;
  timestamp: number;
}

const STORAGE_SCORES_KEY = 'ttt_arena_scores_v1';
const STORAGE_HISTORY_KEY = 'ttt_arena_history_v1';
const STORAGE_PREFS_KEY = 'ttt_arena_prefs_v1';

const EMPTY_BOARD: CellValue[] = Array(9).fill(null);

function loadStoredScores(): ScoreState {
  try {
    const raw = localStorage.getItem(STORAGE_SCORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ScoreState>;
      return {
        xWins: Number(parsed.xWins) || 0,
        oWins: Number(parsed.oWins) || 0,
        draws: Number(parsed.draws) || 0,
        streak: Number(parsed.streak) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {xWins: 0, oWins: 0, draws: 0, streak: 0};
}

function loadStoredHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 20);
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadStoredPrefs(): {
  soundEnabled: boolean;
  darkMode: boolean;
} {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        soundEnabled?: boolean;
        darkMode?: boolean;
      };
      return {
        soundEnabled: parsed.soundEnabled ?? true,
        darkMode: parsed.darkMode ?? false,
      };
    }
  } catch {
    // ignore
  }
  return {soundEnabled: true, darkMode: false};
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function App() {
  const initialPrefs = loadStoredPrefs();

  const [mode, setMode] = useState<GameMode>('bot');
  const [variant, setVariant] = useState<RuleVariant>('classic');
  const [difficulty, setDifficulty] = useState<Difficulty>('unbeatable');
  const [humanSide, setHumanSide] = useState<Player>('X');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    initialPrefs.soundEnabled,
  );
  const [darkMode, setDarkMode] = useState<boolean>(initialPrefs.darkMode);

  const [board, setBoard] = useState<CellValue[]>(EMPTY_BOARD);
  const [queues, setQueues] = useState<{X: number[]; O: number[]}>({
    X: [],
    O: [],
  });
  const [currentTurn, setCurrentTurn] = useState<Player>('X');
  const [moveCount, setMoveCount] = useState<number>(0);
  const [lastMoveIndex, setLastMoveIndex] = useState<number | null>(null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  const [scores, setScores] = useState<ScoreState>(loadStoredScores);
  const [history, setHistory] = useState<MatchRecord[]>(loadStoredHistory);

  const botTimeoutRef = useRef<number | null>(null);
  const roundRecordedRef = useRef<boolean>(false);

  const winResult = checkWinner(board);
  const isDraw =
    !winResult && variant === 'classic' && isBoardFull(board);
  const isRoundOver = Boolean(winResult || isDraw);

  const botSide: Player = humanSide === 'X' ? 'O' : 'X';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(
        STORAGE_PREFS_KEY,
        JSON.stringify({soundEnabled, darkMode}),
      );
    } catch {
      // ignore
    }
  }, [darkMode, soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCORES_KEY, JSON.stringify(scores));
    } catch {
      // ignore
    }
  }, [scores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const clearPendingBot = useCallback(() => {
    if (botTimeoutRef.current !== null) {
      window.clearTimeout(botTimeoutRef.current);
      botTimeoutRef.current = null;
    }
    setIsBotThinking(false);
  }, []);

  const resetRound = useCallback(
    (playAudio = true) => {
      clearPendingBot();
      roundRecordedRef.current = false;
      setBoard(EMPTY_BOARD);
      setQueues({X: [], O: []});
      setCurrentTurn('X');
      setMoveCount(0);
      setLastMoveIndex(null);
      if (playAudio) {
        playResetSound(soundEnabled);
      }
    },
    [clearPendingBot, soundEnabled],
  );

  const finalizeRound = useCallback(
    (outcome: 'X' | 'O' | 'DRAW', totalMoves: number) => {
      if (roundRecordedRef.current) return;
      roundRecordedRef.current = true;

      if (outcome === 'DRAW') {
        playDrawSound(soundEnabled);
      } else {
        playWinSound(soundEnabled);
      }

      setScores((prev) => {
        if (outcome === 'X') {
          return {
            ...prev,
            xWins: prev.xWins + 1,
            streak: mode === 'bot' && humanSide === 'X' ? prev.streak + 1 : 0,
          };
        }
        if (outcome === 'O') {
          return {
            ...prev,
            oWins: prev.oWins + 1,
            streak: mode === 'bot' && humanSide === 'O' ? prev.streak + 1 : 0,
          };
        }
        return {
          ...prev,
          draws: prev.draws + 1,
        };
      });

      const record: MatchRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        outcome,
        mode,
        variant,
        difficulty,
        moves: totalMoves,
        timestamp: Date.now(),
      };
      setHistory((prev) => [record, ...prev].slice(0, 20));
    },
    [difficulty, humanSide, mode, soundEnabled, variant],
  );

  const executeMove = useCallback(
    (index: number, player: Player) => {
      if (board[index] !== null || isRoundOver) return;

      const {nextBoard, nextQueues} = applyMove(
        board,
        queues,
        index,
        player,
        variant,
      );
      const nextMoves = moveCount + 1;

      setBoard(nextBoard);
      setQueues(nextQueues);
      setMoveCount(nextMoves);
      setLastMoveIndex(index);
      playMoveSound(player, soundEnabled);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore
        }
      }

      const nextWin = checkWinner(nextBoard);
      if (nextWin) {
        finalizeRound(nextWin.winner, nextMoves);
        return;
      }

      if (variant === 'classic' && isBoardFull(nextBoard)) {
        finalizeRound('DRAW', nextMoves);
        return;
      }

      setCurrentTurn(player === 'X' ? 'O' : 'X');
    },
    [board, finalizeRound, isRoundOver, moveCount, queues, soundEnabled, variant],
  );

  const handleCellClick = useCallback(
    (index: number) => {
      if (isRoundOver || isBotThinking) return;
      if (mode === 'bot' && currentTurn !== humanSide) return;
      executeMove(index, currentTurn);
    },
    [currentTurn, executeMove, humanSide, isBotThinking, isRoundOver, mode],
  );

  // Bot turn automation
  useEffect(() => {
    if (mode !== 'bot' || isRoundOver || currentTurn !== botSide) {
      return;
    }

    setIsBotThinking(true);
    const delay = moveCount === 0 ? 320 : 420;

    botTimeoutRef.current = window.setTimeout(() => {
      const botMove = chooseBotMove(
        board,
        queues,
        botSide,
        difficulty,
        variant,
      );
      setIsBotThinking(false);
      botTimeoutRef.current = null;
      if (botMove !== null) {
        executeMove(botMove, botSide);
      }
    }, delay);

    return () => {
      if (botTimeoutRef.current !== null) {
        window.clearTimeout(botTimeoutRef.current);
        botTimeoutRef.current = null;
      }
    };
  }, [
    board,
    botSide,
    currentTurn,
    difficulty,
    executeMove,
    isRoundOver,
    mode,
    moveCount,
    queues,
    variant,
  ]);

  // Keyboard shortcuts (1-9 for board cells, R for New Round)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        handleCellClick(Number(e.key) - 1);
      } else if (e.key === 'r' || e.key === 'R') {
        resetRound(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCellClick, resetRound]);

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    clearPendingBot();
    roundRecordedRef.current = false;
    setBoard(EMPTY_BOARD);
    setQueues({X: [], O: []});
    setCurrentTurn('X');
    setMoveCount(0);
    setLastMoveIndex(null);
  };

  const handleVariantChange = (nextVariant: RuleVariant) => {
    if (nextVariant === variant) return;
    setVariant(nextVariant);
    clearPendingBot();
    roundRecordedRef.current = false;
    setBoard(EMPTY_BOARD);
    setQueues({X: [], O: []});
    setCurrentTurn('X');
    setMoveCount(0);
    setLastMoveIndex(null);
  };

  const handleSideChange = (nextSide: Player) => {
    if (nextSide === humanSide) return;
    setHumanSide(nextSide);
    clearPendingBot();
    roundRecordedRef.current = false;
    setBoard(EMPTY_BOARD);
    setQueues({X: [], O: []});
    setCurrentTurn('X');
    setMoveCount(0);
    setLastMoveIndex(null);
  };

  const handleResetScores = () => {
    setScores({xWins: 0, oWins: 0, draws: 0, streak: 0});
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const oldestMarkIndex =
    variant === 'infinite' && queues[currentTurn].length >= 3
      ? queues[currentTurn][0]
      : null;

  const totalMatches = scores.xWins + scores.oWins + scores.draws;

  let statusHeadline = '';
  let statusTone = 'text-slate-900 dark:text-slate-100';
  if (winResult) {
    if (mode === 'bot') {
      statusHeadline =
        winResult.winner === humanSide
          ? `You Win (${winResult.winner})`
          : `Bot Wins (${winResult.winner})`;
    } else {
      statusHeadline = `Player ${winResult.winner} Wins`;
    }
    statusTone =
      winResult.winner === 'X'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-sky-600 dark:text-sky-400';
  } else if (isDraw) {
    statusHeadline = 'Draw Game';
    statusTone = 'text-slate-700 dark:text-slate-200';
  } else if (isBotThinking) {
    statusHeadline = `${botSide} · Bot Thinking...`;
    statusTone =
      botSide === 'X'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-sky-600 dark:text-sky-400';
  } else if (mode === 'bot') {
    statusHeadline = `${currentTurn} · Your Turn`;
    statusTone =
      currentTurn === 'X'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-sky-600 dark:text-sky-400';
  } else {
    statusHeadline = `Player ${currentTurn} Turn`;
    statusTone =
      currentTurn === 'X'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-sky-600 dark:text-sky-400';
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#play"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Tic-Tac-Toe Arena
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#play"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Play
            </a>
            <a
              href="#rules"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Rules
            </a>
            <a
              href="#history"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              History
            </a>
            <a
              href="#android-app"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Android App
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => resetRound(true)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              New Round
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Primary Arena Column */}
          <section
            id="play"
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6"
          >
            {/* Workspace Control Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                {/* Mode Selector */}
                <div
                  role="group"
                  aria-label="Game mode"
                  className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => handleModeChange('bot')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      mode === 'bot'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                    vs Bot
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('local')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      mode === 'local'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    Pass &amp; Play
                  </button>
                </div>

                {/* Variant Selector */}
                <div
                  role="group"
                  aria-label="Board rules variant"
                  className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => handleVariantChange('classic')}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      variant === 'classic'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Classic
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVariantChange('infinite')}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      variant === 'infinite'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Infinite 3-Mark
                  </button>
                </div>
              </div>

              {/* Audio & Theme Toggles */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                  title={soundEnabled ? 'Sound On' : 'Sound Off'}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                  title={darkMode ? 'Light Mode' : 'Dark Mode'}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {darkMode ? (
                    <Sun className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Moon className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Bot Difficulty & Side Row */}
            {mode === 'bot' && (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Difficulty
                  </span>
                  <div
                    role="group"
                    aria-label="Bot difficulty"
                    className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                  >
                    {(['casual', 'tactical', 'unbeatable'] as const).map(
                      (level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => {
                            setDifficulty(level);
                            resetRound(false);
                          }}
                          className={`px-2.5 py-1 min-h-[32px] text-xs font-medium capitalize rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            difficulty === level
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {level}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Play as
                  </span>
                  <div
                    role="group"
                    aria-label="Choose your mark"
                    className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => handleSideChange('X')}
                      className={`px-3 py-1 min-h-[32px] text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        humanSide === 'X'
                          ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      X (1st)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSideChange('O')}
                      className={`px-3 py-1 min-h-[32px] text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        humanSide === 'O'
                          ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      O (2nd)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Turn & Outcome Header */}
            <div className="py-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1
                  aria-live="polite"
                  className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${statusTone}`}
                >
                  {statusHeadline}
                </h1>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>Move {moveCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {variant === 'classic' ? 'Classic 3×3' : 'Infinite 3-Mark'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {mode === 'bot' ? `Bot (${difficulty})` : '2-Player Local'}
                  </span>
                </div>
              </div>

              {isRoundOver && (
                <button
                  type="button"
                  onClick={() => resetRound(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Play Again
                </button>
              )}
            </div>

            {/* 3x3 Board */}
            <GameBoard
              board={board}
              winResult={winResult}
              isDraw={isDraw}
              currentTurn={currentTurn}
              disabled={isRoundOver || isBotThinking}
              variant={variant}
              oldestMarkIndex={oldestMarkIndex}
              lastMoveIndex={lastMoveIndex}
              onCellClick={handleCellClick}
            />

            <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Tap any square or press keys <span className="font-mono">1–9</span>{' '}
              to place your mark · Press <span className="font-mono">R</span> to
              restart
            </p>
          </section>

          {/* Right Insights & Android Builds Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Scoreboard */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Trophy
                    className="w-4 h-4 text-slate-500 dark:text-slate-400"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    Session Scoreboard
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetScores}
                  disabled={totalMatches === 0}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reset Scores
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3.5 text-center">
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    X Wins
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {scores.xWins}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3.5 text-center">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Draws
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {scores.draws}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3.5 text-center">
                  <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                    O Wins
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {scores.oWins}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>Total Rounds: {totalMatches}</span>
                <span>Bot Win Streak: {scores.streak}</span>
              </div>
            </section>

            {/* Android APK & AAB Section */}
            <AndroidDownloadsSection />

            {/* Rules Section */}
            <section
              id="rules"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
            >
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Game Modes &amp; Rules
              </h2>
              <div className="mt-3 space-y-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                <p>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Classic 3×3:
                  </span>{' '}
                  First player to align three marks horizontally, vertically, or
                  diagonally wins. Unbeatable difficulty uses full Minimax search.
                </p>
                <p>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Infinite 3-Mark:
                  </span>{' '}
                  Each player can hold at most three marks on the board at once.
                  Placing a fourth mark automatically clears your oldest mark
                  (labeled &ldquo;Next out&rdquo;), making draws impossible.
                </p>
              </div>
            </section>

            {/* Match History */}
            <section
              id="history"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recent Matches
                </h2>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  disabled={history.length === 0}
                  aria-label="Clear match history"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>

              {history.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  Complete a round to record match outcomes here.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.outcome === 'DRAW'
                            ? 'Draw'
                            : `${item.outcome} Won`}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                          <span>
                            {item.variant === 'classic' ? 'Classic' : '3-Mark'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {item.mode === 'bot'
                              ? `vs Bot (${item.difficulty})`
                              : 'Pass & Play'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        <div>{item.moves} moves</div>
                        <div>{formatTime(item.timestamp)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
