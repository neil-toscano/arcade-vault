import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getTopScores } from "@/lib/scores-db";

export const metadata: Metadata = { title: "Salón de la Fama · Arcade Vault" };

export default async function HallOfFamePage() {
  const asteroids = await getTopScores("asteroids", 12);
  return <HallOfFame realScores={{ asteroids: asteroids.ok ? asteroids.rows : null }} />;
}
