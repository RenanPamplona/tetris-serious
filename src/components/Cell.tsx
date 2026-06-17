import React from "react";
import type { Cell as CellValue } from "../lib/tetris.ts";
import { PIECE_COLOR } from "../lib/srs.ts";

export const CELL_SIZE = 28;

interface CellProps {
  value: CellValue;
  ghost?: boolean;
  recentlyCleared?: boolean;
}

const CellInner = ({ value, ghost, recentlyCleared }: CellProps) => {
  if (value === 0 && !ghost) {
    return (
      <div
        style={{ width: CELL_SIZE, height: CELL_SIZE }}
        className="bg-[color:var(--surface)]/40 border border-[color:var(--border)]/50"
      />
    );
  }

  if (ghost && value !== 0) {
    return (
      <div
        style={{
          width: CELL_SIZE,
          height: CELL_SIZE,
          outline: `2px solid ${PIECE_COLOR[value]}`,
          outlineOffset: "-2px",
          opacity: 0.35,
        }}
        className="rounded-[2px]"
      />
    );
  }

  if (value !== 0) {
    return (
      <div
        style={{
          width: CELL_SIZE,
          height: CELL_SIZE,
          background: PIECE_COLOR[value],
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25), inset 0 -1px 0 rgba(0,0,0,0.15)",
        }}
        className={`rounded-[2px] ${recentlyCleared ? "line-clear-flash" : ""}`}
      />
    );
  }

  return (
    <div
      style={{ width: CELL_SIZE, height: CELL_SIZE }}
      className="bg-[color:var(--surface)]/40 border border-[color:var(--border)]/50"
    />
  );
};

const Cell = React.memo(CellInner);
export default Cell;
