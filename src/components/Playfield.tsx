import type { GameState, Cell as CellValue } from "../lib/tetris.ts";
import { VISIBLE_ROWS, HIDDEN_ROWS, getGhostRow } from "../lib/tetris.ts";
import { SHAPES } from "../lib/srs.ts";
import Cell, { CELL_SIZE } from "./Cell.tsx";

const COLS = 10;

interface PlayfieldProps {
  state: GameState;
}

export default function Playfield({ state }: PlayfieldProps) {
  // Construir grid de display: apenas as 20 linhas visíveis
  const display: Array<Array<{ value: CellValue; ghost: boolean; cleared: boolean }>> =
    state.grid.slice(HIDDEN_ROWS).map((row, _ri) =>
      row.map(cell => ({ value: cell, ghost: false, cleared: false }))
    );

  // Marcar linhas recently cleared
  const clearedOffset = state.recentlyCleared.map(r => r - HIDDEN_ROWS).filter(r => r >= 0);
  for (const r of clearedOffset) {
    if (r < VISIBLE_ROWS) {
      for (let c = 0; c < COLS; c++) {
        display[r][c].cleared = true;
      }
    }
  }

  // Overlay da peça ativa
  if (state.active) {
    const shape = SHAPES[state.active.type][state.active.rotation];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!shape[r][c]) continue;
        const gr = state.active.row + r - HIDDEN_ROWS;
        const gc = state.active.col + c;
        if (gr >= 0 && gr < VISIBLE_ROWS && gc >= 0 && gc < COLS) {
          display[gr][gc] = { value: state.active.type, ghost: false, cleared: false };
        }
      }
    }

    // Ghost
    const ghostRow = getGhostRow(state);
    const ghostShape = SHAPES[state.active.type][state.active.rotation];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!ghostShape[r][c]) continue;
        const gr = ghostRow + r - HIDDEN_ROWS;
        const gc = state.active.col + c;
        if (gr >= 0 && gr < VISIBLE_ROWS && gc >= 0 && gc < COLS) {
          // Só mostrar ghost se não sobrepõe a peça ativa
          if (display[gr][gc].value === 0 || display[gr][gc].ghost) {
            display[gr][gc] = { value: state.active.type, ghost: true, cleared: false };
          }
        }
      }
    }
  }

  return (
    <div className="relative">
      <div
        className="bg-[color:var(--surface)]/30 border border-[color:var(--border)] rounded-2xl p-2"
        style={{ boxShadow: "var(--shadow)" }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, ${CELL_SIZE}px)`,
            gridTemplateRows: `repeat(${VISIBLE_ROWS}, ${CELL_SIZE}px)`,
            gap: "1px",
          }}
        >
          {display.map((row, r) =>
            row.map((cell, c) => (
              <Cell
                key={`${r}-${c}`}
                value={cell.ghost ? cell.value : cell.value}
                ghost={cell.ghost}
                recentlyCleared={cell.cleared}
              />
            ))
          )}
        </div>
      </div>

      {state.gameOver && (
        <div className="absolute inset-0 bg-[color:var(--bg)]/60 rounded-2xl flex items-center justify-center">
          <span className="font-display text-xl font-semibold text-[color:var(--text)]">
            Fim de jogo
          </span>
        </div>
      )}

      {state.paused && !state.gameOver && (
        <div className="absolute inset-0 bg-[color:var(--bg)]/70 rounded-2xl flex items-center justify-center">
          <span className="font-display text-xl font-semibold text-[color:var(--text)]">
            Pausado
          </span>
        </div>
      )}
    </div>
  );
}
