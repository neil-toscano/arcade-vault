import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games-db";
import type { ScoreRow } from "@/lib/scores";
import { getGlobalTop, getTopScores } from "@/lib/scores-db";

export const metadata: Metadata = { title: "Salón de la Fama · Arcade Vault" };

export default async function HallOfFamePage() {
  const [gamesRes, global] = await Promise.all([getGames(), getGlobalTop(12)]);
  const games = gamesRes.ok ? gamesRes.games : [];

  // Juegos jugables: top 12 real por juego (SPEC 05); el resto, mock en el cliente.
  const real = await Promise.all(
    games
      .filter((g) => g.playable)
      .map(async (g): Promise<[string, ScoreRow[] | null]> => {
        const top = await getTopScores(g.id, 12);
        return [g.id, top.ok ? top.rows : null];
      }),
  );

  return (
    <HallOfFame
      games={games}
      globalRows={global.ok ? global.rows : null}
      realScores={Object.fromEntries(real)}
    />
  );
}
