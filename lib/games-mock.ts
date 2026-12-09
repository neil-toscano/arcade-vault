/**
 * Estadísticas mock por juego (antes vivían en `GAMES`).
 * `best` solo se usa para juegos no jugables; `plays` es mock para todos (SPEC 06).
 */
export const MOCK_STATS: Record<string, { best: number; plays: string }> = {
  "bloque-buster": { best: 28450, plays: "12.4K" },
  caida: { best: 184220, plays: "31.8K" },
  serpentina: { best: 7820, plays: "9.1K" },
  gloton: { best: 96400, plays: "27.2K" },
  invasores: { best: 54190, plays: "18.0K" },
  asteroids: { best: 41200, plays: "15.6K" },
  ranaria: { best: 18900, plays: "6.4K" },
  "duelo-pixel": { best: 24, plays: "4.2K" },
};

const FALLBACK = { best: 0, plays: "0" };

export function mockStats(id: string) {
  return MOCK_STATS[id] ?? FALLBACK;
}
