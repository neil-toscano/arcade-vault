import { Home } from "@/components/home/home";
import { getGames } from "@/lib/games-db";

export default async function HomePage() {
  const res = await getGames();
  return <Home games={res.ok ? res.games : []} />;
}
