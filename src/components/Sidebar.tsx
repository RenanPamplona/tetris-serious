import type { GameState, PieceType } from "../lib/tetris.ts";
import { SHAPES } from "../lib/srs.ts";
import { PIECE_COLOR } from "../lib/srs.ts";

const MINI_CELL = 18;

interface MiniPieceProps {
  type: PieceType;
}

function MiniPiece({ type }: MiniPieceProps) {
  const shape = SHAPES[type][0];
  // Recortar as 2 primeiras linhas do bbox para preview compacto
  const rows = shape.slice(0, 2);
  const color = PIECE_COLOR[type];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(4, ${MINI_CELL}px)`,
        gridTemplateRows: `repeat(2, ${MINI_CELL}px)`,
        gap: "1px",
      }}
    >
      {rows.map((row, r) =>
        row.map((cell, c) => (
          <div
            key={`${r}-${c}`}
            style={{
              width: MINI_CELL,
              height: MINI_CELL,
              background: cell ? color : "transparent",
              boxShadow: cell ? "inset 0 1px 0 rgba(255,255,255,0.2)" : "none",
              borderRadius: 2,
            }}
          />
        ))
      )}
    </div>
  );
}

interface SidebarProps {
  state: GameState;
}

export default function Sidebar({ state }: SidebarProps) {
  return (
    <div
      className="bg-[color:var(--surface)]/30 border border-[color:var(--border)] rounded-2xl p-3 flex flex-col gap-3"
      style={{ minWidth: 140 }}
    >
      {/* Hold */}
      <div>
        <div className="font-display text-sm font-semibold mb-1.5 text-[color:var(--text-muted)]">
          Hold
        </div>
        <div
          className="rounded-xl border border-[color:var(--border)]/70 flex items-center justify-center bg-[color:var(--surface)]/50"
          style={{ height: MINI_CELL * 2 + 10, padding: 4 }}
        >
          {state.hold ? (
            <MiniPiece type={state.hold} />
          ) : (
            <div
              style={{ width: MINI_CELL * 4, height: MINI_CELL * 2 }}
              className="border border-dashed border-[color:var(--border)] rounded"
            />
          )}
        </div>
      </div>

      {/* Next */}
      <div>
        <div className="font-display text-sm font-semibold mb-1.5 text-[color:var(--text-muted)]">
          Proximas
        </div>
        <div className="flex flex-col gap-1.5">
          {state.nextPreview.map((type, i) => (
            <div
              key={i}
              className="rounded-xl border border-[color:var(--border)]/70 flex items-center justify-center bg-[color:var(--surface)]/50"
              style={{ height: MINI_CELL * 2 + 10, padding: 4 }}
            >
              <MiniPiece type={type} />
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-col gap-2 mt-1">
        <div>
          <div className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">Pontos</div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[color:var(--text)]">
            {state.score.toLocaleString("pt-BR")}
          </div>
        </div>
        <div>
          <div className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">Linhas</div>
          <div className="font-display text-xl font-semibold tabular-nums text-[color:var(--text)]">
            {state.lines}
          </div>
        </div>
        <div>
          <div className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">Nivel</div>
          <div className="font-display text-xl font-semibold tabular-nums text-[color:var(--text)]">
            {state.level}
          </div>
        </div>
      </div>
    </div>
  );
}
