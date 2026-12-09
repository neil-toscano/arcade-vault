import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGameParams } from "@/lib/games-db";

// Toda la página depende del juego del URL: no hay App Shell común que prefetchear.
// Se permite navegación bloqueante (los ids del catálogo ya se prerenderizan vía generateStaticParams).
export const instant = false;

export async function generateStaticParams() {
  return getGameParams();
}

export async function generateMetadata({ params }: PageProps<"/games/[id]/play">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return { title: game ? `Jugando ${game.title} · Arcade Vault` : "Arcade Vault" };
}

export default async function PlayPage({ params }: PageProps<"/games/[id]/play">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();
  return <GamePlayer game={game} />;
}
