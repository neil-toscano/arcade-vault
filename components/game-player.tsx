"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import { formatScore } from "@/lib/scores";
import { saveScore } from "@/lib/storage";

type RunState = { score: number; lives: number; level: number; paused: boolean; over: boolean };
type Action = { type: "tick"; inc: number } | { type: "togglePause" } | { type: "end" } | { type: "restart" };

const INITIAL: RunState = { score: 0, lives: 3, level: 1, paused: false, over: false };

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

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useUser();
  const [run, dispatch] = useReducer(reducer, INITIAL);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = typedName ?? user?.name ?? "INVITADO";

  useEffect(() => {
    if (run.over || run.paused) return;
    const t = setInterval(() => dispatch({ type: "tick", inc: Math.floor(10 + Math.random() * 90) }), 220);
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
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink!">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{formatScore(run.score)}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(run.lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(run.level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={() => dispatch({ type: "togglePause" })}>
            {run.paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => dispatch({ type: "end" })}>
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <div className="game-arena">
            <div className="grid-floor"></div>
            <div className="enemy e1"></div>
            <div className="enemy e2"></div>
            <div className="enemy e3"></div>
            <div className="player-ship"></div>
          </div>
          {run.paused && (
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

      {run.over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{formatScore(run.score)}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) => setTypedName(e.target.value.toUpperCase().slice(0, 10))}
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                <button className="btn yellow" onClick={save}>
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
