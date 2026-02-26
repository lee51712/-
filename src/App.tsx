/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flag, Bomb, RotateCcw, Timer, Trophy, AlertTriangle, Settings2, ChevronDown } from 'lucide-react';

// --- Types ---

type Difficulty = 'Easy' | 'Medium' | 'Hard';

interface GameConfig {
  rows: number;
  cols: number;
  mines: number;
}

const CONFIGS: Record<Difficulty, GameConfig> = {
  Easy: { rows: 9, cols: 9, mines: 10 },
  Medium: { rows: 16, cols: 16, mines: 40 },
  Hard: { rows: 16, cols: 30, mines: 99 },
};

interface CellData {
  r: number;
  c: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  neighborMines: number;
}

type GameStatus = 'playing' | 'won' | 'lost' | 'ready';

// --- Components ---

const Cell: React.FC<{
  cell: CellData;
  status: GameStatus;
  onClick: (r: number, c: number) => void;
  onContextMenu: (e: React.MouseEvent, r: number, c: number) => void;
}> = ({ cell, status, onClick, onContextMenu }) => {
  const isGameOver = status === 'won' || status === 'lost';

  const getNumberColor = (num: number) => {
    switch (num) {
      case 1: return 'text-blue-400';
      case 2: return 'text-emerald-400';
      case 3: return 'text-rose-400';
      case 4: return 'text-purple-400';
      case 5: return 'text-amber-400';
      case 6: return 'text-cyan-400';
      case 7: return 'text-proart-gold';
      case 8: return 'text-gray-400';
      default: return 'text-white';
    }
  };

  return (
    <motion.div
      id={`cell-${cell.r}-${cell.c}`}
      initial={false}
      animate={{
        backgroundColor: cell.isRevealed 
          ? (cell.isMine ? '#451a1a' : '#1E1E1E') 
          : '#2A2A2A',
        scale: cell.isRevealed ? 1 : 1,
      }}
      whileHover={!cell.isRevealed && !isGameOver ? { backgroundColor: '#3A3A3A', scale: 0.98 } : {}}
      whileTap={!cell.isRevealed && !isGameOver ? { scale: 0.92 } : {}}
      onClick={() => onClick(cell.r, cell.c)}
      onContextMenu={(e) => onContextMenu(e, cell.r, cell.c)}
      className={`
        w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer
        border-[0.5px] border-proart-black/50 select-none text-sm font-bold
        ${cell.isRevealed ? 'shadow-inner' : 'shadow-sm'}
        transition-colors duration-200
      `}
    >
      {cell.isRevealed ? (
        cell.isMine ? (
          <Bomb size={16} className="text-rose-500 fill-rose-500/20" />
        ) : (
          cell.neighborMines > 0 && (
            <span className={getNumberColor(cell.neighborMines)}>
              {cell.neighborMines}
            </span>
          )
        )
      ) : (
        cell.isFlagged && (
          <motion.div
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
          >
            <Flag size={14} className="text-proart-gold fill-proart-gold/20" />
          </motion.div>
        )
      )}
    </motion.div>
  );
};

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Easy');
  const [grid, setGrid] = useState<CellData[][]>([]);
  const [status, setStatus] = useState<GameStatus>('ready');
  const [minesLeft, setMinesLeft] = useState(0);
  const [time, setTime] = useState(0);
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(false);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const initGrid = useCallback((diff: Difficulty) => {
    const { rows, cols, mines } = CONFIGS[diff];
    const newGrid: CellData[][] = [];
    for (let r = 0; r < rows; r++) {
      newGrid[r] = [];
      for (let c = 0; c < cols; c++) {
        newGrid[r][c] = {
          r, c,
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          neighborMines: 0,
        };
      }
    }
    setGrid(newGrid);
    setStatus('ready');
    setMinesLeft(mines);
    setTime(0);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    initGrid(difficulty);
  }, [difficulty, initGrid]);

  useEffect(() => {
    if (status === 'playing') {
      timerRef.current = setInterval(() => {
        setTime((t) => Math.min(t + 1, 999));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status]);

  const placeMines = (firstR: number, firstC: number, currentGrid: CellData[][]) => {
    const { rows, cols, mines } = CONFIGS[difficulty];
    let minesPlaced = 0;
    const newGrid = [...currentGrid.map(row => [...row])];

    while (minesPlaced < mines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);

      // Don't place mine on first click or already placed mine
      if (!newGrid[r][c].isMine && (Math.abs(r - firstR) > 1 || Math.abs(c - firstC) > 1)) {
        newGrid[r][c].isMine = true;
        minesPlaced++;
      }
    }

    // Calculate neighbor mines
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!newGrid[r][c].isMine) {
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && newGrid[nr][nc].isMine) {
                count++;
              }
            }
          }
          newGrid[r][c].neighborMines = count;
        }
      }
    }
    return newGrid;
  };

  const revealCell = (r: number, c: number, currentGrid: CellData[][]) => {
    if (currentGrid[r][c].isRevealed || currentGrid[r][c].isFlagged) return;

    const newGrid = [...currentGrid.map(row => [...row])];
    const { rows, cols } = CONFIGS[difficulty];

    const revealRecursive = (row: number, col: number) => {
      if (row < 0 || row >= rows || col < 0 || col >= cols || newGrid[row][col].isRevealed || newGrid[row][col].isFlagged) return;
      
      newGrid[row][col].isRevealed = true;

      if (newGrid[row][col].neighborMines === 0 && !newGrid[row][col].isMine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            revealRecursive(row + dr, col + dc);
          }
        }
      }
    };

    revealRecursive(r, c);
    return newGrid;
  };

  const checkWin = (currentGrid: CellData[][]) => {
    const { rows, cols, mines } = CONFIGS[difficulty];
    let revealedCount = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (currentGrid[r][c].isRevealed) revealedCount++;
      }
    }
    return revealedCount === (rows * cols - mines);
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'won' || status === 'lost' || grid[r][c].isFlagged) return;

    let currentGrid = grid;
    if (status === 'ready') {
      currentGrid = placeMines(r, c, grid);
      setStatus('playing');
    }

    if (currentGrid[r][c].isMine) {
      // Game Over
      const finalGrid = currentGrid.map(row => row.map(cell => ({
        ...cell,
        isRevealed: cell.isMine ? true : cell.isRevealed
      })));
      setGrid(finalGrid);
      setStatus('lost');
      return;
    }

    const nextGrid = revealCell(r, c, currentGrid);
    if (nextGrid) {
      setGrid(nextGrid);
      if (checkWin(nextGrid)) {
        setStatus('won');
      }
    }
  };

  const handleContextMenu = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (status === 'won' || status === 'lost' || grid[r][c].isRevealed) return;

    const newGrid = [...grid.map(row => [...row])];
    const isFlagged = !newGrid[r][c].isFlagged;
    newGrid[r][c].isFlagged = isFlagged;
    setGrid(newGrid);
    setMinesLeft(prev => isFlagged ? prev - 1 : prev + 1);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-proart-black overflow-auto">
      {/* Header Section */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-fit flex flex-col gap-6"
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 px-2">
          <div className="flex flex-col">
            <h1 className="text-3xl font-light tracking-widest text-proart-gold uppercase">
              ProArt <span className="text-white font-semibold">Mines</span>
            </h1>
            <p className="text-[10px] text-proart-muted tracking-[0.3em] uppercase mt-1">
              Precision Creative Tool
            </p>
          </div>

          <div className="flex items-center gap-4">
            {/* Difficulty Selector */}
            <div className="relative">
              <button 
                onClick={() => setShowDifficultyMenu(!showDifficultyMenu)}
                className="flex items-center gap-2 px-4 py-2 bg-proart-gray border border-proart-gold/30 rounded-sm hover:border-proart-gold transition-colors text-xs tracking-widest uppercase"
              >
                <Settings2 size={14} className="text-proart-gold" />
                {difficulty}
                <ChevronDown size={14} className={`transition-transform duration-300 ${showDifficultyMenu ? 'rotate-180' : ''}`} />
              </button>
              
              <AnimatePresence>
                {showDifficultyMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full left-0 mt-2 w-full bg-proart-gray border border-proart-gold/30 rounded-sm z-50 shadow-2xl overflow-hidden"
                  >
                    {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          setDifficulty(d);
                          setShowDifficultyMenu(false);
                        }}
                        className={`w-full text-left px-4 py-3 text-xs tracking-widest uppercase hover:bg-proart-gold hover:text-proart-black transition-colors ${difficulty === d ? 'text-proart-gold' : 'text-proart-text'}`}
                      >
                        {d}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button 
              onClick={() => initGrid(difficulty)}
              className="p-2 bg-proart-gray border border-proart-gold/30 rounded-sm hover:border-proart-gold transition-colors"
              title="Reset Game"
            >
              <RotateCcw size={18} className="text-proart-gold" />
            </button>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-proart-gray border border-proart-gold/20 p-4 rounded-sm flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] text-proart-muted uppercase tracking-wider">Mines Left</span>
              <span className="text-2xl font-mono text-proart-gold">{String(Math.max(0, minesLeft)).padStart(3, '0')}</span>
            </div>
            <Bomb size={24} className="text-proart-gold/30" />
          </div>
          <div className="bg-proart-gray border border-proart-gold/20 p-4 rounded-sm flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] text-proart-muted uppercase tracking-wider">Time</span>
              <span className="text-2xl font-mono text-proart-gold">{String(time).padStart(3, '0')}</span>
            </div>
            <Timer size={24} className="text-proart-gold/30" />
          </div>
        </div>

        {/* Game Grid */}
        <div className="relative p-1 bg-proart-gold/20 rounded-sm shadow-2xl">
          <div 
            className="grid gap-[1px] bg-proart-black p-[1px]"
            style={{ 
              gridTemplateColumns: `repeat(${CONFIGS[difficulty].cols}, minmax(0, 1fr))`,
              width: 'fit-content'
            }}
          >
            {grid.map((row, r) => 
              row.map((cell, c) => (
                <Cell 
                  key={`${r}-${c}`} 
                  cell={cell} 
                  status={status}
                  onClick={handleCellClick}
                  onContextMenu={handleContextMenu}
                />
              ))
            )}
          </div>

          {/* Overlay for Win/Loss */}
          <AnimatePresence>
            {(status === 'won' || status === 'lost') && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center bg-proart-black/60 backdrop-blur-sm z-10"
              >
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-proart-gray border-2 border-proart-gold p-8 rounded-sm shadow-2xl flex flex-col items-center gap-4"
                >
                  {status === 'won' ? (
                    <>
                      <Trophy size={48} className="text-proart-gold" />
                      <h2 className="text-2xl font-bold tracking-widest uppercase">Masterpiece!</h2>
                      <p className="text-proart-muted text-sm">You cleared the field in {time}s</p>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={48} className="text-rose-500" />
                      <h2 className="text-2xl font-bold tracking-widest uppercase">Critical Error</h2>
                      <p className="text-proart-muted text-sm">A mine has been triggered.</p>
                    </>
                  )}
                  <button
                    onClick={() => initGrid(difficulty)}
                    className="mt-4 px-8 py-2 bg-proart-gold text-proart-black font-bold tracking-widest uppercase hover:bg-proart-gold-light transition-colors rounded-sm"
                  >
                    Restart
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Info */}
        <div className="flex justify-between items-center px-2 text-[10px] text-proart-muted uppercase tracking-[0.2em]">
          <span>© 2026 ASUS ProArt Inspired</span>
          <div className="flex gap-4">
            <span>Left Click: Reveal</span>
            <span>Right Click: Flag</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
