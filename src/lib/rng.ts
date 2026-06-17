// Pure-function RNG (Opção A do plano): estado carregado no GameState, sem classe mutável.
// Isso garante que clonar o state automaticamente clona o RNG — determinismo trivial.

export type PieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

export interface BagState {
  // seed atual: valor do acumulador `a` do mulberry32 após o último refill.
  // Guardar o acumulador em vez do seed original permite reconstruir o RNG
  // no exato ponto em que parou — sem re-executar chamadas anteriores.
  seed: number;
  queue: PieceType[];
}

// mulberry32 — idêntico ao solitaire.ts. Retorna closure com estado interno `a`.
function makeMulberry32(initialA: number): { rng: () => number; getA: () => number } {
  let a = initialA >>> 0;
  const rng = () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const getA = () => a;
  return { rng, getA };
}

const ALL_PIECES: PieceType[] = ["I", "O", "T", "S", "Z", "J", "L"];

function shufflePieces(pieces: PieceType[], rng: () => number): PieceType[] {
  const a = pieces.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Cria um bag inicial a partir de um seed (u32).
// O campo `seed` da BagState guarda o acumulador `a` após o shuffle,
// pronto para gerar o próximo refill.
export function newBag(initialSeed: number): BagState {
  const { rng, getA } = makeMulberry32(initialSeed);
  const queue = shufflePieces(ALL_PIECES, rng);
  return { seed: getA(), queue };
}

// Consume uma peça do bag. Se vazio, faz refill automático.
// Retorna novo BagState (imutável) + peça.
export function bagNext(bag: BagState): { bag: BagState; piece: PieceType } {
  if (bag.queue.length === 0) {
    const refilled = bagRefill(bag);
    const [piece, ...rest] = refilled.queue;
    return { bag: { ...refilled, queue: rest }, piece };
  }
  const [piece, ...rest] = bag.queue;
  return { bag: { ...bag, queue: rest }, piece };
}

// Retorna as próximas N peças sem avançar o estado do bag (leitura pura).
export function peekNext(bag: BagState, n: number): PieceType[] {
  let q = bag.queue.slice();
  let seed = bag.seed;
  while (q.length < n) {
    const { rng, getA } = makeMulberry32(seed);
    const more = shufflePieces(ALL_PIECES, rng);
    q = q.concat(more);
    seed = getA();
  }
  return q.slice(0, n);
}

function bagRefill(bag: BagState): BagState {
  const { rng, getA } = makeMulberry32(bag.seed);
  const queue = shufflePieces(ALL_PIECES, rng);
  return { seed: getA(), queue };
}
