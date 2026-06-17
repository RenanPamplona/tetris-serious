// Engine puro do Tetris. tick() é função pura: mesmo state + inputs => mesmo resultado.
// Nenhum acesso a Date.now(), Math.random() ou performance.now() aqui dentro.

import { type BagState, newBag, bagNext, peekNext } from "./rng.ts";
import { type ActivePiece, type Cell, type PieceType, SHAPES, isCollision, tryRotate } from "./srs.ts";

export type { Cell, ActivePiece, PieceType };
export type { BagState };

export type InputAction =
  | "left" | "right"
  | "cw" | "ccw" | "180"
  | "soft" | "hard"
  | "hold";

export type Rotation = 0 | 1 | 2 | 3;

export interface GameState {
  grid: Cell[][];
  active: ActivePiece | null;
  hold: PieceType | null;
  holdUsedThisPiece: boolean;
  bag: BagState;
  nextPreview: PieceType[];
  tick: number;
  gravityCounter: number;
  lockTimer: number | null;
  lockResets: number;
  score: number;
  lines: number;
  level: number;
  gameOver: boolean;
  paused: boolean;
  seed: number;
  // Flag de lines limpas no tick atual: dura 1 tick para animação visual.
  // É parte do state determinístico: dado mesmo seed+inputs, sempre iguais.
  recentlyCleared: number[];
}

export const COLS = 10;
export const ROWS = 22;
export const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 2;
export const LOCK_DELAY_TICKS = 30;
export const LOCK_RESET_CAP = 15;

// Tabela de gravidade Tetris Guideline: frames por queda = floor(60 * (0.8 - (level-1)*0.007)^(level-1))
// Clampado em level 20 pra cima. Acima: 1 frame/queda.
function gravityFrames(level: number): number {
  const l = Math.min(level, 20);
  return Math.max(1, Math.floor(60 * Math.pow(0.8 - (l - 1) * 0.007, l - 1)));
}

function emptyGrid(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0) as Cell[]);
}

export function newGame(seed?: number): GameState {
  const s = seed ?? Math.floor(Math.random() * 0xffffffff);
  const bag = newBag(s);
  const preview = peekNext(bag, 5);
  const base: GameState = {
    grid: emptyGrid(),
    active: null,
    hold: null,
    holdUsedThisPiece: false,
    bag,
    nextPreview: preview,
    tick: 0,
    gravityCounter: 0,
    lockTimer: null,
    lockResets: 0,
    score: 0,
    lines: 0,
    level: 1,
    gameOver: false,
    paused: false,
    seed: s,
    recentlyCleared: [],
  };
  return spawnPiece(base);
}

export function spawnPiece(state: GameState): GameState {
  const { bag: newBagState, piece } = bagNext(state.bag);
  const active: ActivePiece = { type: piece, rotation: 0, row: 0, col: 3 };
  const nextPreview = peekNext(newBagState, 5);

  if (isCollision(state.grid, active)) {
    return { ...state, bag: newBagState, nextPreview, active, gameOver: true };
  }

  return {
    ...state,
    bag: newBagState,
    nextPreview,
    active,
    holdUsedThisPiece: false,
    lockTimer: null,
    lockResets: 0,
    gravityCounter: 0,
    recentlyCleared: [],
  };
}

export function isCollisionFn(grid: Cell[][], piece: ActivePiece): boolean {
  return isCollision(grid, piece);
}

export function getGhostRow(state: GameState): number {
  if (!state.active) return 0;
  let ghost = { ...state.active };
  while (true) {
    const next = { ...ghost, row: ghost.row + 1 };
    if (isCollision(state.grid, next)) break;
    ghost = next;
  }
  return ghost.row;
}

export function tryMove(state: GameState, dCol: number): GameState {
  if (!state.active) return state;
  const candidate = { ...state.active, col: state.active.col + dCol };
  if (isCollision(state.grid, candidate)) return state;

  let lockTimer = state.lockTimer;
  let lockResets = state.lockResets;

  // Se tocando o chão e move bem-sucedido: reset lock delay (cap 15)
  if (lockTimer !== null) {
    const stillOnGround = isCollision(state.grid, { ...candidate, row: candidate.row + 1 });
    if (stillOnGround && lockResets < LOCK_RESET_CAP) {
      lockResets++;
      lockTimer = LOCK_DELAY_TICKS;
    } else if (!stillOnGround) {
      lockTimer = null;
    }
  }

  return { ...state, active: candidate, lockTimer, lockResets };
}

export function tryRotateState(state: GameState, dir: "cw" | "ccw" | "180"): GameState {
  if (!state.active) return state;
  const rotated = tryRotate(state.grid, state.active, dir);
  if (!rotated) return state;

  let lockTimer = state.lockTimer;
  let lockResets = state.lockResets;

  if (lockTimer !== null) {
    const stillOnGround = isCollision(state.grid, { ...rotated, row: rotated.row + 1 });
    if (stillOnGround && lockResets < LOCK_RESET_CAP) {
      lockResets++;
      lockTimer = LOCK_DELAY_TICKS;
    } else if (!stillOnGround) {
      lockTimer = null;
    }
  }

  return { ...state, active: rotated, lockTimer, lockResets };
}

export function softDropOneRow(state: GameState): GameState {
  if (!state.active) return state;
  const candidate = { ...state.active, row: state.active.row + 1 };
  if (isCollision(state.grid, candidate)) return state;
  return { ...state, active: candidate, score: state.score + 1, gravityCounter: 0 };
}

export function hardDrop(state: GameState): GameState {
  if (!state.active) return state;
  const ghostRow = getGhostRow(state);
  const dropped = ghostRow - state.active.row;
  const landed = { ...state.active, row: ghostRow };
  const s2 = { ...state, active: landed, score: state.score + dropped * 2 };
  return lockPiece(s2);
}

export function holdSwap(state: GameState): GameState {
  if (!state.active || state.holdUsedThisPiece) return state;

  const currentType = state.active.type;
  if (state.hold === null) {
    // Sem peça em hold: guardar atual e spawnar próxima
    const s2 = { ...state, hold: currentType, active: null, holdUsedThisPiece: true };
    return spawnPiece(s2);
  } else {
    // Trocar com hold
    const held = state.hold;
    const newActive: ActivePiece = { type: held, rotation: 0, row: 0, col: 3 };
    if (isCollision(state.grid, newActive)) return state;
    return {
      ...state,
      hold: currentType,
      active: newActive,
      holdUsedThisPiece: true,
      lockTimer: null,
      lockResets: 0,
      gravityCounter: 0,
    };
  }
}

export function lockPiece(state: GameState): GameState {
  if (!state.active) return state;
  const grid = state.grid.map(r => r.slice()) as Cell[][];
  const { active } = state;
  const shape = SHAPES[active.type][active.rotation];

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (shape[r][c]) {
        const gr = active.row + r;
        const gc = active.col + c;
        if (gr >= 0 && gr < ROWS && gc >= 0 && gc < COLS) {
          grid[gr][gc] = active.type;
        }
      }
    }
  }

  // Detectar e limpar linhas completas
  const cleared: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    if (grid[r].every(c => c !== 0)) cleared.push(r);
  }

  let newGrid = grid;
  if (cleared.length > 0) {
    newGrid = grid.filter((_, r) => !cleared.includes(r));
    const empty: Cell[][] = Array.from({ length: cleared.length }, () => Array(COLS).fill(0) as Cell[]);
    newGrid = [...empty, ...newGrid];
  }

  const lineScores = [0, 100, 300, 500, 800];
  const newLines = state.lines + cleared.length;
  const newLevel = 1 + Math.floor(newLines / 10);
  const newScore = state.score + (lineScores[cleared.length] ?? 0) * state.level;

  const s2: GameState = {
    ...state,
    grid: newGrid,
    active: null,
    lockTimer: null,
    lockResets: 0,
    lines: newLines,
    level: newLevel,
    score: newScore,
    recentlyCleared: cleared,
  };

  return spawnPiece(s2);
}

export function tick(state: GameState, inputs: InputAction[]): GameState {
  if (state.gameOver || state.paused) return state;

  let s: GameState = { ...state, recentlyCleared: [] };

  // 1. Aplicar inputs na ordem
  for (const input of inputs) {
    switch (input) {
      case "left":  s = tryMove(s, -1); break;
      case "right": s = tryMove(s, 1); break;
      case "cw":    s = tryRotateState(s, "cw"); break;
      case "ccw":   s = tryRotateState(s, "ccw"); break;
      case "180":   s = tryRotateState(s, "180"); break;
      case "soft":  s = softDropOneRow(s); break;
      case "hard":  s = hardDrop(s); break;
      case "hold":  s = holdSwap(s); break;
    }
    if (s.gameOver) return { ...s, tick: s.tick + 1 };
  }

  // 2. Gravidade
  if (s.active !== null) {
    const active0 = s.active;
    s = { ...s, gravityCounter: s.gravityCounter + 1 };
    const frames = gravityFrames(s.level);

    if (s.gravityCounter >= frames) {
      s = { ...s, gravityCounter: 0 };
      const active1 = s.active ?? active0;
      const below: ActivePiece = { ...active1, row: active1.row + 1 };
      if (!isCollision(s.grid, below)) {
        s = { ...s, active: below, lockTimer: null };
      } else {
        // Tocando o chão: ativar lock timer se não ativo
        if (s.lockTimer === null) {
          s = { ...s, lockTimer: LOCK_DELAY_TICKS };
        }
      }
    } else {
      // Checar se está no chão mesmo sem mover (para ativar lockTimer)
      const active1 = s.active ?? active0;
      const below: ActivePiece = { ...active1, row: active1.row + 1 };
      if (isCollision(s.grid, below) && s.lockTimer === null) {
        s = { ...s, lockTimer: LOCK_DELAY_TICKS };
      }
    }
  }

  // 3. Lock timer
  if (s.lockTimer !== null && s.active) {
    const newTimer = s.lockTimer - 1;
    if (newTimer <= 0) {
      s = lockPiece({ ...s, lockTimer: null });
    } else {
      s = { ...s, lockTimer: newTimer };
    }
  }

  // 4. Incrementar tick
  s = { ...s, tick: s.tick + 1 };

  return s;
}
