import type { Metadata } from "next";
import { Library } from "@/components/library";
import { getGames } from "@/lib/games-db";
import { mockStats } from "@/lib/games-mock";
import { formatScore } from "@/lib/scores";
import { getBestScore } from "@/lib/scores-db";

export const metadata: Metadata = { title: "Biblioteca · Arcade Vault" };

export default async function GamesPage() {
  const res = await getGames();
  if (!res.ok) return <Library games={null} best={{}} />;

  // Juegos jugables: mejor puntuación real (SPEC 05/06); el resto, mock.
  const entries = await Promise.all(
    res.games.map(async (g): Promise<[string, string]> => {
      if (!g.playable) return [g.id, formatScore(mockStats(g.id).best)];
      const best = await getBestScore(g.id);
      return [g.id, best.ok ? formatScore(best.best) : "—"];
    }),
  );
  return <Library games={res.games} best={Object.fromEntries(entries)} />;
}
