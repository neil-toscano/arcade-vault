import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Leaderboard } from "@/components/leaderboard";
import { getGame, getGameParams } from "@/lib/games-db";
import { mockStats } from "@/lib/games-mock";
import { formatScore, seededScores, type ScoreRow } from "@/lib/scores";
import { getBestScore, getTopScores } from "@/lib/scores-db";

// Toda la página depende del juego del URL: no hay App Shell común que prefetchear.
// Se permite navegación bloqueante (los ids del catálogo ya se prerenderizan vía generateStaticParams).
export const instant = false;

export async function generateStaticParams() {
  return getGameParams();
}

export async function generateMetadata({ params }: PageProps<"/games/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return { title: game ? `${game.title} · Arcade Vault` : "Arcade Vault" };
}

export default async function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  // Juegos jugables: puntuaciones reales de Supabase (SPEC 05/06); el resto sigue con mock.
  const mock = mockStats(game.id);
  let scores: ScoreRow[] | null;
  let best: string;
  if (game.playable) {
    const [top, bestRes] = await Promise.all([getTopScores(game.id, 10), getBestScore(game.id)]);
    scores = top.ok ? top.rows : null;
    best = bestRes.ok ? formatScore(bestRes.best) : "—";
  } else {
    scores = seededScores(id.length * 17 + 3, 10);
    best = formatScore(mock.best);
  }

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{mock.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v text-magenta! [text-shadow:0_0_6px_rgba(255,0,110,0.5)]!">
                {best}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">★ ★ ★ ☆ ☆</div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/games/${game.id}/play`} className="btn xl pulse">
              ▶  JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <Leaderboard rows={scores} />
      </aside>
    </div>
  );
}
