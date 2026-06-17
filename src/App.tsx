import { useCallback, useEffect, useRef, useState } from "react";
import Playfield from "./components/Playfield.tsx";
import Sidebar from "./components/Sidebar.tsx";
import { newGame, tick, type GameState, type InputAction } from "./lib/tetris.ts";
import { encodeReplay, decodeReplay, type Replay, type ReplayInput } from "./lib/replay.ts";

function formatTime(ms: number) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function btnClass(variant: "default" | "accent" = "default") {
  if (variant === "accent") {
    return "px-3 py-1.5 rounded-lg text-sm font-medium bg-[color:var(--accent)] text-[color:var(--accent-contrast)] hover:bg-[color:var(--accent-hover)] transition-colors disabled:opacity-40";
  }
  return "px-3 py-1.5 rounded-lg text-sm font-medium border border-[color:var(--border)] bg-[color:var(--surface)] hover:bg-[color:var(--surface-2)] transition-colors disabled:opacity-40";
}

function keyToAction(e: KeyboardEvent): InputAction | "pause" | null {
  switch (e.key) {
    case "ArrowLeft":  return "left";
    case "ArrowRight": return "right";
    case "ArrowDown":  return "soft";
    case "ArrowUp":    return "cw";
    case "x":
    case "X":          return "cw";
    case "z":
    case "Z":          return "ccw";
    case "a":
    case "A":          return "180";
    case "Shift":      return "180";
    case " ":          return "hard";
    case "c":
    case "C":          return "hold";
    case "Escape":
    case "p":
    case "P":          return "pause";
    default:           return null;
  }
}

function parseHashReplay(): Replay | null {
  const hash = window.location.hash;
  if (!hash.startsWith("#r=")) return null;
  const encoded = hash.slice(3);
  return decodeReplay(encoded);
}

export default function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [mode, setMode] = useState<"play" | "replay">("play");
  const [replayMeta, setReplayMeta] = useState<Replay | null>(null);
  const [state, setState] = useState<GameState>(() => {
    const replay = parseHashReplay();
    if (replay) {
      return newGame(replay.seed);
    }
    return newGame(Math.floor(Math.random() * 0xffffffff));
  });
  const [inputLog, setInputLog] = useState<ReplayInput[]>([]);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  const [copyLabel, setCopyLabel] = useState("Copiar replay");
  const [showGameOver, setShowGameOver] = useState(false);

  // Inicializar modo replay uma vez no mount
  useEffect(() => {
    const replay = parseHashReplay();
    if (replay) {
      setMode("replay");
      setReplayMeta(replay);
      setState(newGame(replay.seed));
      setInputLog([]);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  // Relógio de UI
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  // Mostrar modal de game over com pequeno delay para última frame renderizar
  useEffect(() => {
    if (state.gameOver) {
      const t = setTimeout(() => setShowGameOver(true), 200);
      return () => clearTimeout(t);
    } else {
      setShowGameOver(false);
    }
  }, [state.gameOver]);

  const pendingInputsRef = useRef<InputAction[]>([]);
  const modeRef = useRef(mode);
  const replayMetaRef = useRef(replayMeta);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { replayMetaRef.current = replayMeta; }, [replayMeta]);

  // Game loop principal
  useEffect(() => {
    if (state.gameOver) return;
    if (state.paused) return;

    let raf = 0;
    let lastTime = performance.now();
    const TICK_MS = 1000 / 60;
    let acc = 0;

    const onKey = (e: KeyboardEvent) => {
      if (modeRef.current === "replay") return;
      e.preventDefault();
      const action = keyToAction(e);
      if (action === "pause") {
        setState(s => ({ ...s, paused: !s.paused }));
        return;
      }
      if (action) pendingInputsRef.current.push(action);
    };
    window.addEventListener("keydown", onKey);

    const loop = (nowMs: number) => {
      acc += nowMs - lastTime;
      lastTime = nowMs;

      while (acc >= TICK_MS) {
        acc -= TICK_MS;

        setState(s => {
          // Lê o tick do state atual dentro do callback — garante leitura correta mesmo com batching.
          // Esta é a solução do plano para evitar stale closure no replay.
          let inputsThisTick: InputAction[];

          if (modeRef.current === "replay") {
            inputsThisTick = (replayMetaRef.current?.inputs ?? [])
              .filter(i => i.t === s.tick)
              .map(i => i.a);

            // Detectar fim do replay: 10s (600 ticks) após o último input sem game over
            const maxT = (replayMetaRef.current?.inputs.length ?? 0) > 0
              ? Math.max(...(replayMetaRef.current?.inputs.map(i => i.t) ?? [0]))
              : 0;
            if (s.tick > maxT + 600 && !s.gameOver) {
              return { ...s, gameOver: true };
            }
          } else {
            inputsThisTick = pendingInputsRef.current.splice(0);
            if (inputsThisTick.length > 0) {
              setInputLog(log => [
                ...log,
                ...inputsThisTick.map(a => ({ t: s.tick, a })),
              ]);
            }
          }

          return tick(s, inputsThisTick);
        });
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [state.gameOver, state.paused]);

  const startNewGame = useCallback(() => {
    window.location.hash = "";
    const s = newGame(Math.floor(Math.random() * 0xffffffff));
    setState(s);
    setInputLog([]);
    setMode("play");
    setReplayMeta(null);
    setCopyLabel("Copiar replay");
    pendingInputsRef.current = [];
  }, []);

  const handlePause = useCallback(() => {
    setState(s => ({ ...s, paused: !s.paused }));
  }, []);

  const handleCopyReplay = useCallback(() => {
    const replay: Replay = {
      v: 1,
      seed: state.seed,
      inputs: inputLog,
      finalScore: state.score,
      finalLines: state.lines,
      finalLevel: state.level,
    };
    const encoded = encodeReplay(replay);
    const url = `${window.location.origin}${window.location.pathname}#r=${encoded}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopyLabel("Link copiado!");
      setTimeout(() => setCopyLabel("Copiar replay"), 2000);
    });
  }, [state.seed, state.score, state.lines, state.level, inputLog]);

  const handlePlayFromReplay = useCallback(() => {
    window.location.hash = "";
    setMode("play");
    setReplayMeta(null);
    const s = newGame(Math.floor(Math.random() * 0xffffffff));
    setState(s);
    setInputLog([]);
    pendingInputsRef.current = [];
  }, []);

  const elapsed = now - startedAt;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Banner de replay */}
      {mode === "replay" && replayMeta && (
        <div className="bg-[color:var(--surface-2)] border-b border-[color:var(--border)] px-4 py-2">
          <div className="max-w-[760px] mx-auto flex items-center justify-between gap-3 text-sm">
            <span className="text-[color:var(--text-muted)]">
              Assistindo replay
              {replayMeta.finalScore !== undefined && (
                <> &middot; {replayMeta.finalScore.toLocaleString("pt-BR")} pts
                &middot; {replayMeta.finalLines} linhas
                &middot; Nivel {replayMeta.finalLevel}</>
              )}
            </span>
            <button onClick={handlePlayFromReplay} className={btnClass("accent")}>
              Jogar voce
            </button>
          </div>
        </div>
      )}

      <header className="px-4 sm:px-6 pt-5 pb-3 max-w-[760px] mx-auto w-full">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Tetris
          </h1>
          <div className="flex items-center gap-1.5 text-sm text-[color:var(--text-muted)] tabular-nums">
            <span>{formatTime(elapsed)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={startNewGame} className={btnClass()}>
            Novo jogo
          </button>
          {mode === "play" && !state.gameOver && (
            <button onClick={handlePause} className={btnClass()}>
              {state.paused ? "Continuar" : "Pausar"}
            </button>
          )}
          <button onClick={() => setDark(d => !d)} className={btnClass()} aria-label="Tema" title="Tema">
            {dark ? "☼" : "☾"}
          </button>
        </div>
      </header>

      <main className="flex-1 py-4">
        <div className="max-w-[760px] mx-auto px-4">
          <div className="flex flex-row gap-4 items-start justify-center flex-wrap">
            <Playfield state={state} />
            <Sidebar state={state} />
          </div>

          {/* Atalhos de teclado */}
          {mode === "play" && !state.gameOver && (
            <div className="mt-4 text-xs text-[color:var(--text-muted)] text-center">
              Setas: mover/girar &middot; Espaco: hard drop &middot; C: hold &middot; Z: anti-horario &middot; A/Shift: 180 &middot; P/Esc: pausar
            </div>
          )}
          {mode === "replay" && (
            <div className="mt-4 text-xs text-[color:var(--text-muted)] text-center">
              Modo replay — aguarde o fim automatico
            </div>
          )}
        </div>
      </main>

      {/* Modal de pause */}
      {state.paused && !state.gameOver && (
        <div className="fixed inset-0 bg-[color:var(--bg)]/70 flex items-center justify-center z-50">
          <div
            className="max-w-md w-full bg-[color:var(--surface)] border border-[color:var(--border)] rounded-2xl px-6 py-5 mx-4"
            style={{ boxShadow: "var(--shadow-lift)" }}
          >
            <div className="font-display text-2xl font-semibold mb-4">Pausado</div>
            <button onClick={handlePause} className={btnClass("accent")}>
              Continuar
            </button>
          </div>
        </div>
      )}

      {/* Modal de game over */}
      {showGameOver && (
        <div className="fixed inset-0 bg-[color:var(--bg)]/70 flex items-center justify-center z-50">
          <div
            className="max-w-md w-full bg-[color:var(--surface)] border border-[color:var(--border)] rounded-2xl px-6 py-5 mx-4"
            style={{ boxShadow: "var(--shadow-lift)" }}
          >
            <div className="font-display text-2xl font-semibold mb-1">
              {mode === "replay" ? "Fim do replay" : "Fim de jogo"}
            </div>
            <div className="text-sm text-[color:var(--text-muted)] mb-4">
              {formatTime(elapsed)} &middot; {state.lines} linhas &middot; Nivel {state.level}
            </div>

            <div className="flex flex-col gap-2 mb-4">
              <div>
                <span className="text-xs text-[color:var(--text-muted)] uppercase tracking-wide">Pontuacao</span>
                <div className="font-display text-3xl font-semibold tabular-nums">
                  {state.score.toLocaleString("pt-BR")}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={startNewGame} className={btnClass("accent")}>
                Jogar de novo
              </button>
              {mode === "play" && (
                <button onClick={handleCopyReplay} className={btnClass()}>
                  {copyLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
