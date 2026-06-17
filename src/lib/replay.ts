import LZString from "lz-string";
import type { InputAction } from "./tetris.ts";

export interface ReplayInput {
  t: number;
  a: InputAction;
}

export interface Replay {
  v: 1;
  seed: number;
  inputs: ReplayInput[];
  finalScore?: number;
  finalLines?: number;
  finalLevel?: number;
}

const VALID_ACTIONS = new Set<string>([
  "left", "right", "cw", "ccw", "180", "soft", "hard", "hold",
]);

export function encodeReplay(replay: Replay): string {
  const json = JSON.stringify(replay);
  return LZString.compressToEncodedURIComponent(json);
}

export function decodeReplay(hash: string): Replay | null {
  if (hash.length > 16384) {
    console.warn("[replay] hash muito grande (> 16KB), ignorando");
    return null;
  }

  let json: string | null = null;
  try {
    json = LZString.decompressFromEncodedURIComponent(hash);
  } catch {
    console.warn("[replay] falha ao descomprimir hash");
    return null;
  }

  if (!json) return null;

  if (json.length > 1_000_000) {
    console.warn("[replay] JSON descomprimido muito grande, ignorando");
    return null;
  }

  let obj: unknown;
  try {
    obj = JSON.parse(json);
  } catch {
    console.warn("[replay] JSON inválido no replay");
    return null;
  }

  if (!obj || typeof obj !== "object") return null;
  const r = obj as Record<string, unknown>;

  if (r["v"] !== 1) {
    console.warn("[replay] versão desconhecida:", r["v"]);
    return null;
  }

  if (!Number.isInteger(r["seed"]) || (r["seed"] as number) < 0 || (r["seed"] as number) >= 2 ** 32) {
    console.warn("[replay] seed inválido");
    return null;
  }

  if (!Array.isArray(r["inputs"])) {
    console.warn("[replay] inputs não é array");
    return null;
  }

  let lastT = -1;
  for (const inp of r["inputs"] as unknown[]) {
    if (!inp || typeof inp !== "object") return null;
    const i = inp as Record<string, unknown>;
    if (!Number.isInteger(i["t"]) || (i["t"] as number) < 0) return null;
    if (typeof i["a"] !== "string" || !VALID_ACTIONS.has(i["a"])) return null;
    if ((i["t"] as number) < lastT) {
      console.warn("[replay] inputs fora de ordem");
      return null;
    }
    lastT = i["t"] as number;
  }

  if (lastT > 60 * 60 * 60) {
    console.warn("[replay] replay muito longo (> 60min), aceitando mesmo assim");
  }

  return {
    v: 1,
    seed: r["seed"] as number,
    inputs: r["inputs"] as ReplayInput[],
    finalScore: typeof r["finalScore"] === "number" ? r["finalScore"] : undefined,
    finalLines: typeof r["finalLines"] === "number" ? r["finalLines"] : undefined,
    finalLevel: typeof r["finalLevel"] === "number" ? r["finalLevel"] : undefined,
  };
}
