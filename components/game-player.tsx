"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { saveScoreAction } from "@/app/games/[id]/play/actions";
import {
  AsteroidsCanvas,
  type AsteroidsHandle,
} from "@/components/games/asteroids-canvas";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import type { AsteroidsStats } from "@/lib/games/asteroids/engine";
import { formatScore } from "@/lib/scores";
import { saveScore } from "@/lib/storage";

type SaveStatus =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

export function GamePlayer({ game }: { game: Game }) {
  return game.id === "asteroids" ? (
    <AsteroidsPlayer game={game} />
  ) : (
    <SimulatedPlayer game={game} />
  );
}

// ── Piezas compartidas ────────────────────────────────────────────────────────

type ShellProps = {
  game: Game;
  name: string;
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  onTogglePause: () => void;
  onEnd: () => void;
  arena: ReactNode;
  modal: ReactNode;
};

function PlayerShell({
  game,
  name,
  score,
  lives,
  level,
  paused,
  onTogglePause,
  onEnd,
  arena,
  modal,
}: ShellProps) {
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink!">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{formatScore(score)}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">
              {"♥ ".repeat(Math.max(lives, 0)).trim() || "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={onTogglePause}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={onEnd}>
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {arena}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {modal}
    </div>
  );
}

type ModalProps = {
  score: number;
  name: string;
  onNameChange: (v: string) => void;
  status: SaveStatus;
  onSave: () => void;
  onRestart: () => void;
};

function GameOverModal({
  score,
  name,
  onNameChange,
  status,
  onSave,
  onRestart,
}: ModalProps) {
  const pending = status.kind === "pending";
  return (
    <div className="modal-bd">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
      >
        <h2 id="game-over-title">FIN DEL JUEGO</h2>
        <div className="final-label">PUNTUACIÓN FINAL</div>
        <div className="final">{formatScore(score)}</div>
        {status.kind !== "saved" ? (
          <>
            <div className="input-row">
              <input
                value={name}
                onChange={(e) =>
                  onNameChange(e.target.value.toUpperCase().slice(0, 10))
                }
                placeholder="TUS INICIALES"
                aria-label="Tus iniciales"
                disabled={pending}
              />
              <button
                className="btn yellow"
                onClick={onSave}
                disabled={pending}
              >
                {pending
                  ? "GUARDANDO…"
                  : status.kind === "error"
                    ? "REINTENTAR"
                    : "GUARDAR PUNTUACIÓN"}
              </button>
            </div>
            {status.kind === "error" && (
              <div className="toast-error" role="alert">
                [ERR] {status.message}
              </div>
            )}
          </>
        ) : (
          <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
        )}
        <div className="actions">
          <button className="btn" onClick={onRestart} disabled={pending}>
            JUGAR DE NUEVO
          </button>
          <Link href="/games" className="btn magenta">
            VOLVER AL VAULT
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── ASTEROIDS: juego real ─────────────────────────────────────────────────────────

const INITIAL_STATS: AsteroidsStats = { score: 0, lives: 3, level: 1 };

function AsteroidsPlayer({ game }: { game: Game }) {
  const { user } = useUser();
  const gameRef = useRef<AsteroidsHandle>(null);
  const [stats, setStats] = useState<AsteroidsStats>(INITIAL_STATS);
  const [paused, setPaused] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [, startTransition] = useTransition();
  const name = typedName ?? user?.name ?? "INVITADO";
  const over = finalScore !== null;

  const togglePause = useCallback(() => {
    if (over) return;
    if (paused) gameRef.current?.resume();
    else gameRef.current?.pause();
    setPaused(!paused);
  }, [over, paused]);

  // P / Esc pausan; el teclado del juego se desactiva con el modal abierto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (over || e.repeat) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA")
      )
        return;
      if (e.code === "KeyP" || e.code === "Escape") {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [over, togglePause]);

  useEffect(() => {
    gameRef.current?.setInputEnabled(!over);
  }, [over]);

  const onGameOver = useCallback((score: number) => {
    setPaused(false);
    setFinalScore(score);
  }, []);

  const end = () => {
    if (over) return;
    if (paused) gameRef.current?.resume();
    gameRef.current?.end();
  };

  const restart = () => {
    setFinalScore(null);
    setStatus({ kind: "idle" });
    setPaused(false);
    setStats(INITIAL_STATS);
    gameRef.current?.restart();
  };

  const save = () => {
    if (finalScore === null) return;
    setStatus({ kind: "pending" });
    startTransition(async () => {
      try {
        const res = await saveScoreAction({
          gameId: game.id,
          name,
          score: finalScore,
        });
        setStatus(
          res.ok ? { kind: "saved" } : { kind: "error", message: res.message },
        );
      } catch {
        setStatus({
          kind: "error",
          message: "NO SE PUDO CONECTAR CON EL SERVIDOR.",
        });
      }
    });
  };

  return (
    <PlayerShell
      game={game}
      name={name}
      score={over ? finalScore : stats.score}
      lives={stats.lives}
      level={stats.level}
      paused={paused}
      onTogglePause={togglePause}
      onEnd={end}
      arena={
        <AsteroidsCanvas
          ref={gameRef}
          onStats={setStats}
          onGameOver={onGameOver}
        />
      }
      modal={
        over && (
          <GameOverModal
            score={finalScore}
            name={name}
            onNameChange={setTypedName}
            status={status}
            onSave={save}
            onRestart={restart}
          />
        )
      }
    />
  );
}

// ── Resto de juegos: simulación (SPEC 01) ─────────────────────────────────────

type RunState = {
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  over: boolean;
};
type Action =
  | { type: "tick"; inc: number }
  | { type: "togglePause" }
  | { type: "end" }
  | { type: "restart" };

const INITIAL: RunState = {
  score: 0,
  lives: 3,
  level: 1,
  paused: false,
  over: false,
};

function reducer(s: RunState, a: Action): RunState {
  switch (a.type) {
    case "tick": {
      const score = s.score + a.inc;
      // Sube de nivel al cruzar cada múltiplo de 2.500 (misma regla que la referencia).
      const level = score % 2500 < 100 ? s.level + 1 : s.level;
      return { ...s, score, level };
    }
    case "togglePause":
      return { ...s, paused: !s.paused };
    case "end":
      return { ...s, over: true };
    case "restart":
      return INITIAL;
  }
}

function SimulatedPlayer({ game }: { game: Game }) {
  const { user } = useUser();
  const [run, dispatch] = useReducer(reducer, INITIAL);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = typedName ?? user?.name ?? "INVITADO";

  useEffect(() => {
    if (run.over || run.paused) return;
    const t = setInterval(
      () =>
        dispatch({ type: "tick", inc: Math.floor(10 + Math.random() * 90) }),
      220,
    );
    return () => clearInterval(t);
  }, [run.over, run.paused]);

  const restart = () => {
    dispatch({ type: "restart" });
    setSaved(false);
  };

  const save = () => {
    saveScore({ game: game.id, score: run.score, name });
    setSaved(true);
  };

  return (
    <PlayerShell
      game={game}
      name={name}
      score={run.score}
      lives={run.lives}
      level={run.level}
      paused={run.paused}
      onTogglePause={() => dispatch({ type: "togglePause" })}
      onEnd={() => dispatch({ type: "end" })}
      arena={
        <div className="game-arena">
          <div className="grid-floor"></div>
          <div className="enemy e1"></div>
          <div className="enemy e2"></div>
          <div className="enemy e3"></div>
          <div className="player-ship"></div>
        </div>
      }
      modal={
        run.over && (
          <GameOverModal
            score={run.score}
            name={name}
            onNameChange={setTypedName}
            status={saved ? { kind: "saved" } : { kind: "idle" }}
            onSave={save}
            onRestart={restart}
          />
        )
      }
    />
  );
}
