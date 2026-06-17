// Formas, rotações e wall kicks SRS.
// Referência: https://tetris.fandom.com/wiki/SRS

export type PieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Rotation = 0 | 1 | 2 | 3; // 0=spawn, 1=R(cw), 2=180, 3=L(ccw)

function rotCW(m: boolean[][]): boolean[][] {
  const n = m.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => m[n - 1 - c][r])
  );
}

function rotCCW(m: boolean[][]): boolean[][] {
  const n = m.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => m[c][n - 1 - r])
  );
}

// Formas de spawn (estado 0) em grid 4x4.
const SPAWN: Record<PieceType, boolean[][]> = {
  I: [
    [false, false, false, false],
    [true,  true,  true,  true],
    [false, false, false, false],
    [false, false, false, false],
  ],
  O: [
    [false, true,  true,  false],
    [false, true,  true,  false],
    [false, false, false, false],
    [false, false, false, false],
  ],
  T: [
    [false, true,  false, false],
    [true,  true,  true,  false],
    [false, false, false, false],
    [false, false, false, false],
  ],
  S: [
    [false, true,  true,  false],
    [true,  true,  false, false],
    [false, false, false, false],
    [false, false, false, false],
  ],
  Z: [
    [true,  true,  false, false],
    [false, true,  true,  false],
    [false, false, false, false],
    [false, false, false, false],
  ],
  J: [
    [true,  false, false, false],
    [true,  true,  true,  false],
    [false, false, false, false],
    [false, false, false, false],
  ],
  L: [
    [false, false, true,  false],
    [true,  true,  true,  false],
    [false, false, false, false],
    [false, false, false, false],
  ],
};

// Gera as 4 rotações a partir do spawn via rotação de matriz.
// O-piece: todas as 4 formas idênticas (não rotaciona visualmente).
function buildShapes(type: PieceType): boolean[][][] {
  const r0 = SPAWN[type];
  const r1 = rotCW(r0);
  const r2 = rotCW(r1);
  const r3 = rotCW(r2);
  return [r0, r1, r2, r3];
}

export const SHAPES: Record<PieceType, boolean[][][]> = {
  I: buildShapes("I"),
  O: buildShapes("O"),
  T: buildShapes("T"),
  S: buildShapes("S"),
  Z: buildShapes("Z"),
  J: buildShapes("J"),
  L: buildShapes("L"),
};

// Tabelas de wall kick SRS — convenção: dx = colunas, dy = linhas (positivo = cima).
// IMPORTANTE: como o engine indexa linhas com 0 no topo, ao aplicar o kick:
//   newRow = piece.row - dy
//   newCol = piece.col + dx
// (o sinal de dy é invertido porque +dy = up = row menor no grid)
// Fonte: https://tetris.fandom.com/wiki/SRS#Wall_Kicks

type KickTable = Record<string, [number, number][]>;

// JLSTZ wall kicks
export const KICKS_JLSTZ: KickTable = {
  "0->1": [[ 0, 0], [-1, 0], [-1, 1], [ 0,-2], [-1,-2]],
  "1->0": [[ 0, 0], [ 1, 0], [ 1,-1], [ 0, 2], [ 1, 2]],
  "1->2": [[ 0, 0], [ 1, 0], [ 1,-1], [ 0, 2], [ 1, 2]],
  "2->1": [[ 0, 0], [-1, 0], [-1, 1], [ 0,-2], [-1,-2]],
  "2->3": [[ 0, 0], [ 1, 0], [ 1, 1], [ 0,-2], [ 1,-2]],
  "3->2": [[ 0, 0], [-1, 0], [-1,-1], [ 0, 2], [-1, 2]],
  "3->0": [[ 0, 0], [-1, 0], [-1,-1], [ 0, 2], [-1, 2]],
  "0->3": [[ 0, 0], [ 1, 0], [ 1, 1], [ 0,-2], [ 1,-2]],
};

// I-piece tem tabela própria (SRS guideline)
export const KICKS_I: KickTable = {
  "0->1": [[ 0, 0], [-2, 0], [ 1, 0], [-2,-1], [ 1, 2]],
  "1->0": [[ 0, 0], [ 2, 0], [-1, 0], [ 2, 1], [-1,-2]],
  "1->2": [[ 0, 0], [-1, 0], [ 2, 0], [-1, 2], [ 2,-1]],
  "2->1": [[ 0, 0], [ 1, 0], [-2, 0], [ 1,-2], [-2, 1]],
  "2->3": [[ 0, 0], [ 2, 0], [-1, 0], [ 2, 1], [-1,-2]],
  "3->2": [[ 0, 0], [-2, 0], [ 1, 0], [-2,-1], [ 1, 2]],
  "3->0": [[ 0, 0], [ 1, 0], [-2, 0], [ 1,-2], [-2, 1]],
  "0->3": [[ 0, 0], [-1, 0], [ 2, 0], [-1, 2], [ 2,-1]],
};

export type Cell = 0 | PieceType;

export interface ActivePiece {
  type: PieceType;
  rotation: Rotation;
  row: number;
  col: number;
}

export function isCollision(grid: Cell[][], piece: ActivePiece): boolean {
  const shape = SHAPES[piece.type][piece.rotation];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!shape[r][c]) continue;
      const gr = piece.row + r;
      const gc = piece.col + c;
      if (gr < 0 || gr >= grid.length || gc < 0 || gc >= 10) return true;
      if (grid[gr][gc] !== 0) return true;
    }
  }
  return false;
}

function nextRot(rot: Rotation, dir: "cw" | "ccw" | "180"): Rotation {
  if (dir === "cw")  return ((rot + 1) % 4) as Rotation;
  if (dir === "ccw") return ((rot + 3) % 4) as Rotation;
  return ((rot + 2) % 4) as Rotation;
}

export function tryRotate(
  grid: Cell[][],
  piece: ActivePiece,
  dir: "cw" | "ccw" | "180"
): ActivePiece | null {
  // O-piece: não rotaciona — retorna null pra sinalizar no-op (não reseta lock delay)
  if (piece.type === "O") return null;

  const newRot = nextRot(piece.rotation, dir);
  const key = `${piece.rotation}->${newRot}`;

  // 180° rotation: apenas tentativa (0,0) — sem kicks. Decisão simplificadora: SRS oficial
  // não define kicks para 180°; implementações variam. Documentado como limitação v1.
  if (dir === "180") {
    const candidate: ActivePiece = { ...piece, rotation: newRot };
    return isCollision(grid, candidate) ? null : candidate;
  }

  const kicks = piece.type === "I" ? KICKS_I[key] : KICKS_JLSTZ[key];
  if (!kicks) return null;

  for (const [dx, dy] of kicks) {
    // Conversão de eixo: +dy = up na tabela SRS, mas rows crescem para baixo no grid.
    // Portanto: newRow = piece.row - dy; newCol = piece.col + dx.
    const candidate: ActivePiece = {
      ...piece,
      rotation: newRot,
      row: piece.row - dy,
      col: piece.col + dx,
    };
    if (!isCollision(grid, candidate)) return candidate;
  }

  return null;
}

// Cores das peças derivadas da paleta via color-mix — NÃO as cores padrão do Tetris.
// Ficam harmoniosas em light e dark mode porque leem as variáveis CSS da paleta.
export const PIECE_COLOR: Record<PieceType, string> = {
  I: "color-mix(in oklab, var(--accent) 75%, var(--accent-2) 25%)",
  O: "var(--accent)",
  T: "color-mix(in oklab, var(--accent-2) 60%, var(--accent) 40%)",
  S: "color-mix(in oklab, var(--accent) 70%, #5b8a3a 30%)",
  Z: "var(--red)",
  J: "var(--accent-2)",
  L: "color-mix(in oklab, var(--accent) 60%, #b87333 40%)",
};

export { rotCW, rotCCW };
