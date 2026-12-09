import type { Metadata } from "next";
import { Library } from "@/components/library";
import { formatScore } from "@/lib/scores";
import { getBestScore } from "@/lib/scores-db";

export const metadata: Metadata = { title: "Biblioteca · Arcade Vault" };

export default async function GamesPage() {
  const asteroids = await getBestScore("asteroids");
  return <Library bestOverrides={{ asteroids: asteroids.ok ? formatScore(asteroids.best) : "—" }} />;
}
