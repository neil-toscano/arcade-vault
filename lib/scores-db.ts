import { cacheTag } from "next/cache";
import type { ScoreRow } from "@/lib/scores";
import { createPublicClient } from "@/lib/supabase/public";

export type DbScore = {
  id: number;
  game_id: string;
  player_name: string;
  score: number;
  created_at: string;
};

export type ScoresResult = { ok: true; rows: ScoreRow[] } | { ok: false };
export type BestResult = { ok: true; best: number } | { ok: false };

export const scoresTag = (gameId: string) => `scores:${gameId}`;
export const GLOBAL_SCORES_TAG = "scores:global";

/** Fila del ranking global: mejor partida de un jugador y el juego donde la hizo. */
export type GlobalRow = ScoreRow & { gameId: string; gameTitle: string };
export type GlobalResult = { ok: true; rows: GlobalRow[] } | { ok: false };

type DbGlobalRow = {
  player_name: string;
  score: number;
  game_id: string;
  game_title: string;
  created_at: string;
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

// Las funciones cacheadas lanzan en caso de error para que el fallo no quede cacheado.
async function fetchTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheTag(scoresTag(gameId));
  const { data, error } = await createPublicClient()
    .from("scores")
    .select("id, game_id, player_name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit)
    .returns<DbScore[]>();
  if (error) throw new Error(`Supabase select scores: ${error.message}`);
  return data.map((r, i) => ({
    rank: i + 1,
    name: r.player_name,
    score: r.score,
    date: formatDate(r.created_at),
  }));
}

async function fetchBestScore(gameId: string): Promise<number> {
  "use cache";
  cacheTag(scoresTag(gameId));
  const { data, error } = await createPublicClient()
    .from("scores")
    .select("score")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(1)
    .returns<Pick<DbScore, "score">[]>();
  if (error) throw new Error(`Supabase select best: ${error.message}`);
  return data[0]?.score ?? 0;
}

export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoresResult> {
  try {
    return { ok: true, rows: await fetchTopScores(gameId, limit) };
  } catch (err) {
    console.error("[getTopScores]", err);
    return { ok: false };
  }
}

export async function getBestScore(gameId: string): Promise<BestResult> {
  try {
    return { ok: true, best: await fetchBestScore(gameId) };
  } catch (err) {
    console.error("[getBestScore]", err);
    return { ok: false };
  }
}

async function fetchGlobalTop(limit: number): Promise<GlobalRow[]> {
  "use cache";
  cacheTag(GLOBAL_SCORES_TAG);
  const { data, error } = await createPublicClient()
    .from("leaderboard_global")
    .select("player_name, score, game_id, game_title, created_at")
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit)
    .returns<DbGlobalRow[]>();
  if (error) throw new Error(`Supabase select leaderboard_global: ${error.message}`);
  return data.map((r, i) => ({
    rank: i + 1,
    name: r.player_name,
    score: r.score,
    date: formatDate(r.created_at),
    gameId: r.game_id,
    gameTitle: r.game_title,
  }));
}

/** Top global: una fila por jugador (su mejor partida) entre todos los juegos activos. */
export async function getGlobalTop(limit: number): Promise<GlobalResult> {
  try {
    return { ok: true, rows: await fetchGlobalTop(limit) };
  } catch (err) {
    console.error("[getGlobalTop]", err);
    return { ok: false };
  }
}
