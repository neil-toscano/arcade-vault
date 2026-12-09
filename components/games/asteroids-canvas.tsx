"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  createAsteroidsGame,
  type AsteroidsGame,
  type AsteroidsStats,
} from "@/lib/games/asteroids/engine";

export type AsteroidsHandle = Pick<
  AsteroidsGame,
  "pause" | "resume" | "restart" | "end" | "setInputEnabled"
>;

type Props = {
  ref?: Ref<AsteroidsHandle>;
  onStats: (s: AsteroidsStats) => void;
  onGameOver: (finalScore: number) => void;
};

/** Monta el motor de asteroides en un canvas 800×600 escalado al contenedor (.crt-screen, 4:3). */
export function AsteroidsCanvas({ ref, onStats, onGameOver }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<AsteroidsGame | null>(null);
  // Callbacks en refs: el motor se crea una sola vez y siempre llama a la versión actual.
  const statsRef = useRef(onStats);
  const overRef = useRef(onGameOver);
  useEffect(() => {
    statsRef.current = onStats;
    overRef.current = onGameOver;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = createAsteroidsGame(canvas, {
      onStats: (s) => statsRef.current(s),
      onGameOver: (score) => overRef.current(score),
    });
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      pause: () => gameRef.current?.pause(),
      resume: () => gameRef.current?.resume(),
      restart: () => gameRef.current?.restart(),
      end: () => gameRef.current?.end(),
      setInputEnabled: (enabled: boolean) =>
        gameRef.current?.setInputEnabled(enabled),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      className="absolute inset-0 block h-full w-full"
      aria-label="Juego ASTEROIDS: flechas para rotar y propulsar, Espacio para disparar"
    />
  );
}
