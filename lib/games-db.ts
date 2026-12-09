import { cacheLife, cacheTag } from "next/cache";
import type { Game, GameCategory, GameColor } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";

type DbGame = {
  id: string;
  title: string;
  short_desc: string;
  long_desc: string;
  category: GameCategory;
  cover: string;
  color: GameColor;
  is_playable: boolean;
};

export type GamesResult = { ok: true; games: Game[] } | { ok: false };

export const GAMES_TAG = "games";

function toGame(r: DbGame): Game {
  return {
    id: r.id,
    title: r.title,
    short: r.short_desc,
    long: r.long_desc,
    cat: r.category,
    cover: r.cover,
    color: r.color,
    playable: r.is_playable,
  };
}

// Lanza en caso de error para que el fallo no quede cacheado.
async function fetchGames(): Promise<Game[]> {
  "use cache";
  cacheLife("default");
  cacheTag(GAMES_TAG);
  const { data, error } = await createPublicClient()
    .from("games")
    .select(
      "id, title, short_desc, long_desc, category, cover, color, is_playable",
    )
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .returns<DbGame[]>();
  if (error) throw new Error(`Supabase select games: ${error.message}`);
  return data.map(toGame);
}

/** Juegos activos ordenados por `sort_order`. */
export async function getGames(): Promise<GamesResult> {
  try {
    return { ok: true, games: await fetchGames() };
  } catch (err) {
    console.error("[getGames]", err);
    return { ok: false };
  }
}

/** Juego activo por id; `undefined` si no existe, está inactivo o hubo error. */
export async function getGame(id: string): Promise<Game | undefined> {
  const res = await getGames();
  return res.ok ? res.games.find((g) => g.id === id) : undefined;
}

/** Params para `generateStaticParams`: Cache Components exige al menos uno. */
export async function getGameParams(): Promise<{ id: string }[]> {
  const res = await getGames();
  if (!res.ok || res.games.length === 0) return [{ id: "asteroids" }];
  return res.games.map((g) => ({ id: g.id }));
}
