"use server";

import { updateTag } from "next/cache";
import { scoresTag } from "@/lib/scores-db";
import { createPublicClient } from "@/lib/supabase/public";

type SaveScoreInput = { gameId: string; name: string; score: number };
export type SaveScoreResult = { ok: true } | { ok: false; message: string };

/** Juegos reales que pueden guardar en Supabase (SPEC 05: solo ASTEROIDS). */
const REAL_GAMES = new Set(["asteroids"]);
const MAX_SCORE = 1_000_000;
const GENERIC_ERROR = "NO SE PUDO GUARDAR LA PUNTUACIÓN.";

export async function saveScoreAction(
  input: SaveScoreInput,
): Promise<SaveScoreResult> {
  const gameId = typeof input?.gameId === "string" ? input.gameId : "";
  const score = input?.score;
  const rawName =
    typeof input?.name === "string" ? input.name.trim().toUpperCase() : "";
  const name = rawName || "INVITADO";

  if (!REAL_GAMES.has(gameId))
    return { ok: false, message: "JUEGO NO VÁLIDO." };
  if (name.length > 10)
    return { ok: false, message: "NOMBRE DEMASIADO LARGO (MÁX. 10)." };
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  ) {
    return { ok: false, message: "PUNTUACIÓN NO VÁLIDA." };
  }

  try {
    const supabase = createPublicClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score });
    if (error) {
      console.error("[saveScoreAction] Supabase insert:", error);
      return { ok: false, message: GENERIC_ERROR };
    }
  } catch (err) {
    console.error("[saveScoreAction]", err);
    return { ok: false, message: GENERIC_ERROR };
  }

  updateTag(scoresTag(gameId));
  return { ok: true };
}
