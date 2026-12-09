"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/games-db";
import { GLOBAL_SCORES_TAG, scoresTag } from "@/lib/scores-db";
import { createPublicClient } from "@/lib/supabase/public";

type SaveScoreInput = { gameId: string; name: string; score: number };
export type SaveScoreResult = { ok: true } | { ok: false; message: string };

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

  // Solo juegos activos y jugables del catálogo (SPEC 06).
  const game = gameId ? await getGame(gameId) : undefined;
  if (!game?.playable) return { ok: false, message: "JUEGO NO VÁLIDO." };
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
  updateTag(GLOBAL_SCORES_TAG);
  return { ok: true };
}
